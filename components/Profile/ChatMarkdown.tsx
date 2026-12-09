import React from "react";
import { Box, Code, ListItem, OrderedList, Stack, Text, UnorderedList } from "@chakra-ui/react";

interface Props {
  content: string;
  inverted?: boolean;
}

/**
 * Lightweight, XSS-safe Markdown renderer for chat messages.
 * Supports headings, unordered/ordered lists, fenced code blocks,
 * inline code, **bold**, *italic*, [markdown](links), and bare URLs.
 */
function renderInline(text: string, inverted?: boolean): React.ReactNode[] {
  const tokenRegex =
    /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|(https?:\/\/[^\s)]+))/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[2] && match[3]) {
      // [label](https://...)
      nodes.push(
        <Box
          as="a"
          key={`lnk-${keyIdx++}`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          color={inverted ? "#FFFFFF" : "#60A5FA"}
          textDecoration="underline"
          textUnderlineOffset="3px"
          fontWeight="500"
        >
          {match[2]}
        </Box>
      );
    } else if (match[4]) {
      // `inline code`
      nodes.push(
        <Code
          key={`code-${keyIdx++}`}
          px={1.5}
          py={0.5}
          rounded="5px"
          fontSize="0.88em"
          fontFamily="mono"
          bg={inverted ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.07)"}
          color={inverted ? "#FFFFFF" : "#E2E8F0"}
        >
          {match[4]}
        </Code>
      );
    } else if (match[5]) {
      // **bold**
      nodes.push(
        <Box as="strong" key={`b-${keyIdx++}`} fontWeight="700">
          {renderInline(match[5], inverted)}
        </Box>
      );
    } else if (match[6]) {
      // *italic*
      nodes.push(
        <Box as="em" key={`i-${keyIdx++}`} fontStyle="italic">
          {renderInline(match[6], inverted)}
        </Box>
      );
    } else if (match[7]) {
      // Bare URL
      nodes.push(
        <Box
          as="a"
          key={`url-${keyIdx++}`}
          href={match[7]}
          target="_blank"
          rel="noopener noreferrer"
          color={inverted ? "#FFFFFF" : "#60A5FA"}
          textDecoration="underline"
          textUnderlineOffset="3px"
          wordBreak="break-all"
        >
          {match[7]}
        </Box>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export default function ChatMarkdown({ content, inverted }: Props) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence
      blocks.push(
        <Box
          key={`pre-${blocks.length}`}
          as="pre"
          p={3}
          rounded="9px"
          bg={inverted ? "rgba(0,0,0,0.22)" : "rgba(8, 11, 16, 0.9)"}
          border="1px solid"
          borderColor={
            inverted ? "rgba(255,255,255,0.16)" : "var(--bt-border)"
          }
          fontFamily="mono"
          fontSize="12px"
          overflowX="auto"
          whiteSpace="pre"
        >
          {codeLines.join("\n")}
        </Box>
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(
        <Text
          key={`h-${blocks.length}`}
          fontFamily="heading"
          fontWeight="700"
          fontSize={level === 1 ? "16px" : level === 2 ? "15px" : "14px"}
          letterSpacing="-0.01em"
          pt={blocks.length > 0 ? 1 : 0}
        >
          {renderInline(headingMatch[2], inverted)}
        </Text>
      );
      i += 1;
      continue;
    }

    // Unordered list (* or - )
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <UnorderedList key={`ul-${blocks.length}`} spacing={1} pl={1} m={0}>
          {items.map((item, idx) => (
            <ListItem key={idx} ml={3.5}>
              {renderInline(item, inverted)}
            </ListItem>
          ))}
        </UnorderedList>
      );
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <OrderedList key={`ol-${blocks.length}`} spacing={1} pl={1} m={0}>
          {items.map((item, idx) => (
            <ListItem key={idx} ml={4}>
              {renderInline(item, inverted)}
            </ListItem>
          ))}
        </OrderedList>
      );
      continue;
    }

    // Paragraph (merge consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <Text key={`p-${blocks.length}`} lineHeight="1.6">
        {renderInline(paraLines.join(" "), inverted)}
      </Text>
    );
  }

  return <Stack spacing={2}>{blocks}</Stack>;
}

"use client";
import BlockContentBoundary from "components/studio/BlockContentBoundary";
import { parseRichText } from "core/lib/blocks/model";
import { useEffect } from "react";
import { Styles } from "types";
import "@blocknote/core/fonts/inter.css";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import { Box, Flex } from "@chakra-ui/react";
import { useAtomValue } from "jotai";
import { roundAtom, lightModeAtom } from "@/core/atoms";


function BlockDocument({ title, content, style }) {
  const editor = useCreateBlockNote({ initialContent: parseRichText(content).document, defaultStyles: {borderRadius : '16px'}});
  const bg = style?.bg ? style?.bg : 'transparent';
  const defaultRound = useAtomValue(roundAtom);
  const lightMode = useAtomValue(lightModeAtom);
  const round = style?.round || defaultRound;
  useEffect(() => {
    const parsed = parseRichText(content);
    if (!parsed.error && JSON.stringify(editor.document) !== JSON.stringify(parsed.document)) editor.replaceBlocks(editor.document, parsed.document);
  }, [content, editor]);
  if (parseRichText(content).error) return <Box role="status">This content is temporarily unavailable.</Box>;
  return (
    <>
      <Box w={'100%'} rounded={round} p={3} bg={bg} key={`block-box-${bg}-${content ? content.length : 'empty'}`}>
        <BlockNoteView
          data-block-view
          editor={editor}
          key={`block-box-${bg}-${content ? content.length : 'empty'}`}
          editable={false}
          theme={lightMode ? "light" : "dark"}
        />
      </Box>
    </>
  );
}

export default function Block(props) {
  return <BlockContentBoundary content={props.content}><BlockDocument {...props} /></BlockContentBoundary>;
}

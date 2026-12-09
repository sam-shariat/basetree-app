import {
  Box,
  IconButton,
  Accordion,
  AccordionItem,
  Tooltip,
  AccordionButton,
  AccordionIcon,
  AccordionPanel,
  Button,
  Flex,
  Input,
  InputRightElement,
  InputGroup,
  Text,
  Stack,
  Link,
} from "@chakra-ui/react";
import { SortableHandle } from "react-sortable-hoc";
import { MdOutlineDragIndicator } from "react-icons/md";
import { RiFileCopy2Line, RiExternalLinkLine, RiDeleteBinLine } from "react-icons/ri";
import React, { useEffect, useState } from "react";
import { EXAMPLE_SOCIAL_URLS, getSocialUrlScheme } from "core/utils/constants";
import { buildSocialProfileUrl } from "core/lib/socials";

const DragHandle = SortableHandle(() => (
  <Box as="span" cursor="grab" color="var(--bt-ink-muted)" display="inline-flex">
    <MdOutlineDragIndicator size="20" />
  </Box>
));

interface Props {
  title: string;
  icon: JSX.Element;
  url: string;
  setUrl: any;
  removeUrl?: any;
  ind: number;
}

export default function ManageSocial({
  title,
  icon,
  url,
  setUrl,
  removeUrl,
  ind,
}: Props) {
  const [txt, setTxt] = useState(url);

  useEffect(() => {
    setTxt(url);
  }, [url]);

  const ensKey = getSocialUrlScheme(title);
  const resolvedPreview = txt.trim()
    ? buildSocialProfileUrl(ensKey || title, txt.trim())
    : "";

  return (
    <Accordion
      allowToggle
      allowMultiple={false}
      borderRadius="12px"
      minWidth="100%"
      bg="var(--bt-bg)"
      border="1px solid var(--bt-border)"
      overflow="hidden"
    >
      <AccordionItem border={0} width="100%">
        <AccordionButton
          h="52px"
          px={3.5}
          _hover={{ bg: "var(--bt-surface-2)" }}
          _expanded={{ bg: "var(--bt-surface-2)" }}
        >
          <Flex gap={3} alignItems="center" textAlign="left" width="100%" minW={0}>
            <DragHandle />
            <Box flexShrink={0} display="inline-flex" alignItems="center">
              {icon}
            </Box>
            <Stack spacing={0} flex={1} minW={0}>
              <Text fontSize="14px" fontWeight="600" color="var(--bt-ink)" isTruncated>
                {title}
              </Text>
              {txt && (
                <Text
                  fontFamily="mono"
                  fontSize="11px"
                  color="var(--bt-ink-muted)"
                  isTruncated
                >
                  {resolvedPreview || txt}
                </Text>
              )}
            </Stack>
            <AccordionIcon color="var(--bt-ink-muted)" />
          </Flex>
        </AccordionButton>

        <AccordionPanel
          pb={4}
          pt={3}
          px={4}
          borderTop="1px solid var(--bt-border)"
          bg="var(--bt-surface)"
        >
          <Stack spacing={3}>
            <InputGroup size="md">
              <Input
                h="42px"
                rounded="10px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                color="var(--bt-ink)"
                fontSize="13.5px"
                value={txt}
                placeholder={
                  EXAMPLE_SOCIAL_URLS[title.toLowerCase().replace(" ", "")] ||
                  `Enter your ${title} handle or URL`
                }
                onChange={(e) => setTxt(e.currentTarget.value)}
                _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
              />
              <InputRightElement h="42px">
                <Tooltip label="Paste" hasArrow>
                  <IconButton
                    aria-label="paste-url"
                    size="xs"
                    variant="ghost"
                    color="var(--bt-ink-muted)"
                    _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                    onClick={() =>
                      navigator.clipboard
                        .readText()
                        .then((text) => setTxt(text))
                        .catch(() => {})
                    }
                    icon={<RiFileCopy2Line size={15} />}
                  />
                </Tooltip>
              </InputRightElement>
            </InputGroup>

            {resolvedPreview && (
              <Flex
                align="center"
                justify="space-between"
                px={3}
                py={2}
                rounded="8px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                gap={2}
              >
                <Text fontSize="11.5px" fontFamily="mono" color="var(--bt-ink-muted)" isTruncated>
                  Resolves to:{" "}
                  <Box as="span" color="#78A6FF">
                    {resolvedPreview}
                  </Box>
                </Text>
                <Link
                  href={resolvedPreview}
                  isExternal
                  color="var(--bt-ink-muted)"
                  _hover={{ color: "var(--bt-ink)" }}
                  flexShrink={0}
                >
                  <RiExternalLinkLine size={14} />
                </Link>
              </Flex>
            )}

            <Flex gap={2} width="100%" justify="space-between">
              <Button
                size="sm"
                h="36px"
                px={4}
                rounded="8px"
                bg="var(--bt-accent)"
                color="#FFFFFF"
                _hover={{ bg: "var(--bt-accent-hover)" }}
                isDisabled={txt === url}
                onClick={() => setUrl(ensKey, txt.trim())}
              >
                Apply
              </Button>
              <Button
                size="sm"
                h="36px"
                px={3}
                rounded="8px"
                variant="ghost"
                color="red.400"
                _hover={{ bg: "rgba(248, 113, 113, 0.12)" }}
                leftIcon={<RiDeleteBinLine size={14} />}
                onClick={() => removeUrl(ind)}
              >
                Remove
              </Button>
            </Flex>
          </Stack>
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  );
}

import { Box, Flex, Stack, Text } from "@chakra-ui/react";
import React, { ReactNode } from "react";
import { useAtom, useAtomValue } from "jotai";
import { linksAtom, useLineIconsAtom } from "core/atoms";
import { LinkIcon } from "components/logos";
import { SortableContainer, SortableElement } from "react-sortable-hoc";
import AddLinkButton from "./AddLinkButton";
import ManageLink from "./ManageLink";
import {
  CustomLink,
  SortableItemProps,
  SortableConProps,
} from "types";
import { IPFS_IMAGE_URI } from "core/utils/constants";
import { applyBlockOperations, importBlocks } from "core/lib/blocks/model";

const SortableCon = SortableContainer<SortableConProps>(
  ({ children }: { children: ReactNode }) => (
    <ul style={{ margin: 0, padding: 0 }}>{children}</ul>
  )
);

// @ts-ignore
const SortableItem = SortableElement<SortableItemProps>(
  ({ children }: { children: ReactNode }) => (
    <li
      style={{
        listStyleType: "none",
        padding: 0,
        margin: "10px 0",
      }}
    >
      {children}
    </li>
  )
);

interface Props {
  json: any;
}

export default function LegacyBlockList({ json }: Props) {
  const useLineIcons = useAtomValue(useLineIconsAtom);
  const [links, setLinks] = useAtom(linksAtom);
  const updateBlock = (id: string, patch: Partial<CustomLink>) => {
    setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "update", id, patch }]));
  };
  const removeLink = (id: string) => {
    setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "remove", id }]));
  };

  const onSortEnd = ({
    oldIndex,
    newIndex,
  }: {
    oldIndex: number;
    newIndex: number;
  }) => {
    if (oldIndex === newIndex || !links[oldIndex] || !links[newIndex]) return;
    const remaining = links.filter((_, index) => index !== oldIndex);
    setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "move", id: links[oldIndex].id!, beforeId: remaining[newIndex]?.id }]));
  };

  return (
    <Box
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
      w="100%"
    >
      <Stack spacing={3}>
        <Flex align="center" justify="space-between">
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Blocks &amp; Links ({links.length})
          </Text>
          <Text fontSize="12px" color="var(--bt-ink-muted)">
            Drag handle to reorder
          </Text>
        </Flex>

        <AddLinkButton />

        {links.length === 0 ? (
          <Box
            py={8}
            px={4}
            textAlign="center"
            rounded="10px"
            bg="var(--bt-bg)"
            border="1px dashed var(--bt-border-strong)"
          >
            <Text fontSize="14px" color="var(--bt-ink-muted)">
              No blocks yet. Add a link, donation button, video, or NFT gallery above.
            </Text>
          </Box>
        ) : (
          <SortableCon onSortEnd={onSortEnd} useDragHandle>
            <>
              {links.map((item, index) => (
                <SortableItem
                  key={item.id}
                  index={index}
                >
                  <ManageLink
                    icon={
                      <LinkIcon
                        type={item.styles?.icon ?? item.type}
                        line={useLineIcons}
                        size={
                          String(item.styles?.icon).includes(IPFS_IMAGE_URI)
                            ? "md"
                            : "24px"
                        }
                      />
                    }
                    title={item.title}
                    image={item.image}
                    url={item.url}
                    type={item.type}
                    content={item.content}
                    styles={item.styles}
                    id={item.id!}
                    onChange={updateBlock}
                    removeUrl={removeLink}
                  />
                </SortableItem>
              ))}
            </>
          </SortableCon>
        )}
      </Stack>
    </Box>
  );
}

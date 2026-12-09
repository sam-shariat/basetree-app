import { Box, Flex, Stack, Text, useToast } from "@chakra-ui/react";
import React, { useEffect, ReactNode } from "react";
import { useAtom, useAtomValue } from "jotai";
import { linksArrayAtom, linksAtom, useLineIconsAtom } from "core/atoms";
import { LinkIcon } from "components/logos";
import { SortableContainer, SortableElement } from "react-sortable-hoc";
import { arrayMoveImmutable } from "array-move";
import AddLinkButton from "./AddLinkButton";
import ManageLink from "./ManageLink";
import { arrayRemove, setOrderInCustomLinks } from "core/utils";
import {
  CustomLink,
  SortableItemProps,
  SortableConProps,
  Styles,
} from "types";
import { IPFS_IMAGE_URI } from "core/utils/constants";
import useUploadJsonFile from "core/lib/hooks/use-upload";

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

export default function ManageLinks({ json }: Props) {
  const useLineIcons = useAtomValue(useLineIconsAtom);
  const [linksArray, setLinksArray] = useAtom(linksArrayAtom);
  const [links, setLinks] = useAtom(linksAtom);
  const toast = useToast();
  const { uploadJsonFile } = useUploadJsonFile();

  const setEditedLinks = async (
    index: number,
    title: string,
    url: string,
    image: string,
    content: string,
    styles: Styles
  ) => {
    let __content = content;
    if (content && content.length > 2000 && !content.startsWith("ipfs://")) {
      toast({
        title: "Uploading block content to IPFS",
        status: "loading",
        duration: null,
        isClosable: false,
      });
      const uploadRes = await uploadJsonFile(
        JSON.stringify(content),
        title.replaceAll(" ", "-")
      );
      toast.closeAll();
      if (uploadRes.error || !uploadRes.uri) {
        toast({
          title: "IPFS upload failed",
          description:
            uploadRes.error || "Could not upload large content to IPFS.",
          status: "error",
          duration: 6000,
          isClosable: true,
        });
        return;
      }
      __content = uploadRes.uri;
    }

    const _newLinksArray = linksArray.map((item, ind) =>
      ind === index
        ? {
            type: item.type,
            title,
            url,
            image,
            content: __content,
            styles,
          }
        : item
    );
    setLinksArray(_newLinksArray);
    setLinks(setOrderInCustomLinks([..._newLinksArray]));
  };

  const removeLink = (index: number) => {
    const _newLinksArray = arrayRemove(linksArray, index);
    const updatedLinksArray = _newLinksArray.map(
      (link: CustomLink, idx: number) => ({
        ...link,
        styles: {
          ...(link.styles || {}),
          order: idx,
        },
      })
    );
    setLinksArray(updatedLinksArray);
    setLinks(updatedLinksArray);
  };

  useEffect(() => {
    if (json?.links && Array.isArray(json.links)) {
      const ordered = setOrderInCustomLinks(
        json.links.map((link: CustomLink) => ({
          type: link.type,
          title: link.title,
          url: link.url,
          image: link.image,
          content: link.content,
          styles: link.styles,
        }))
      );
      setLinksArray(ordered);
      setLinks(ordered);
    } else {
      setLinksArray([]);
      setLinks([]);
    }
  }, [json?.links]);

  const onSortEnd = ({
    oldIndex,
    newIndex,
  }: {
    oldIndex: number;
    newIndex: number;
  }) => {
    const newLinksArray = arrayMoveImmutable(links, oldIndex, newIndex);
    const updatedLinksArray = newLinksArray.map((link, index) => ({
      ...link,
      styles: {
        ...(link.styles || {}),
        order: index,
      },
    }));
    setLinksArray(updatedLinksArray);
    setLinks(updatedLinksArray);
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
                  key={`item-${item.type}-${index}`}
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
                    ind={index}
                    setUrl={setEditedLinks}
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

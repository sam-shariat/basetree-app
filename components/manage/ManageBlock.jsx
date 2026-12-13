"use client";
import BlockContentBoundary from "components/studio/BlockContentBoundary";
import { useEffect } from "react";
import { parseRichText } from "core/lib/blocks/model";
import { Box, Text, useToast } from "@chakra-ui/react";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import { MAX_FILE_UPLOAD } from "@/core/utils/constants";
import useUploadJsonFile from "@/core/lib/hooks/use-upload";
import SelectColor from "./SelectColor";
import { useAtomValue } from "jotai";
import { roundAtom } from "@/core/atoms";

function ManageBlockEditor({
  type,
  title,
  content,
  styles,
  setStyles,
  setContent,
}) {
  const toast = useToast();
  const rounded = useAtomValue(roundAtom);
  const { uploadBinaryFile } = useUploadJsonFile();

  const editor = useCreateBlockNote({
    initialContent: parseRichText(content).document,
    uploadFile: async (file) => {
      if (file.size > MAX_FILE_UPLOAD) {
        toast({
          status: "warning",
          title: "File is too big",
          description:
            "Maximum upload file size is 5 MB. Please select a smaller file.",
          isClosable: true,
        });
        return undefined;
      }
      const { uri, error } = await uploadBinaryFile(file, file.name);
      if (error || !uri) {
        toast({
          status: "error",
          title: "Upload failed",
          description: error || "Could not upload image to IPFS.",
          isClosable: true,
        });
        return undefined;
      }
      const hash = uri.startsWith("ipfs://") ? uri.slice(7) : uri;
      return `/api/ipfs/${hash}`;
    },
  });

  useEffect(() => {
    const parsed = parseRichText(content);
    if (!parsed.error && JSON.stringify(editor.document) !== JSON.stringify(parsed.document)) {
      editor.replaceBlocks(editor.document, parsed.document);
    }
  }, [content, editor]);
  if (parseRichText(content).error) return <Text role="alert">{parseRichText(content).error}</Text>;

  return (
    <>
      <SelectColor
        value={String(styles?.bg)}
        setValue={(e) => setStyles({ ...styles, bg: e })}
        title={`BG Color`}
        defaultMode="solid"
        top
        bottom
        options={{ gradient: false }}
      />

      <Box w={"100%"} rounded={rounded} p={3} bg={styles?.bg}>
        <BlockNoteView
          editor={editor}
          onChange={() => {
            setContent(JSON.stringify(editor.document));
          }}
        />
      </Box>
    </>
  );
}

export default function ManageBlock(props) {
  return <BlockContentBoundary content={props.content}><ManageBlockEditor {...props} /></BlockContentBoundary>;
}

import { useRef } from "react";
import { Box, Button, Flex, HStack, Stack, Text } from "@chakra-ui/react";
import { Avatar } from "components/Profile";
import {
  avatarAtom,
  avatarShapeAtom,
  editingAvatarAtom,
  editingAvatarFileAtom,
} from "core/atoms";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import AddNFTAvatar from "./AddNFTAvatar";

interface Props {
  onClick?: () => void;
  saveButton?: boolean;
}

export default function EditAvatar({ onClick, saveButton = false }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarShape = useAtomValue(avatarShapeAtom);
  const [avatar, setAvatar] = useAtom(avatarAtom);
  const setEditingAvatar = useSetAtom(editingAvatarAtom);
  const setEditingAvatarFile = useSetAtom(editingAvatarFileAtom);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditingAvatar(URL.createObjectURL(file));
    setEditingAvatarFile(file);
    e.target.value = "";
  };

  return (
    <Box
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
      w="100%"
      className="avatar"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      <Stack spacing={4}>
        <Text
          fontFamily="mono"
          fontSize="11px"
          textTransform="uppercase"
          letterSpacing="0.08em"
          color="var(--bt-ink-muted)"
        >
          Avatar
        </Text>

        <Flex
          direction={["column", "row"]}
          align={["flex-start", "center"]}
          justify="space-between"
          gap={4}
        >
          <HStack spacing={4}>
            <Box w="72px" h="72px" flexShrink={0} key={avatar}>
              <Avatar
                maxH="72px"
                my={0}
                url={avatar}
                shape={avatarShape}
                nodrag
                noanimate
              />
            </Box>
            <Stack spacing={0.5}>
              <Text fontSize="14px" fontWeight="600" color="var(--bt-ink)">
                Profile image
              </Text>
              <Text fontSize="13px" color="var(--bt-ink-muted)">
                PNG, JPG, GIF, or SVG up to 5 MB. Stored on IPFS.
              </Text>
            </Stack>
          </HStack>

          <HStack spacing={2} flexWrap="wrap">
            <Button
              h="38px"
              px={4}
              rounded="9px"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              fontSize="13.5px"
              fontWeight="600"
              _hover={{ bg: "var(--bt-accent-hover)" }}
              onClick={() => fileInputRef.current?.click()}
            >
              Upload Image
            </Button>
            <AddNFTAvatar defaultType="avatar" />
            {avatar && (
              <Button
                h="38px"
                px={3}
                rounded="9px"
                bg="var(--bt-bg)"
                color="var(--bt-ink-muted)"
                border="1px solid var(--bt-border)"
                fontSize="13px"
                _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                onClick={() => setAvatar("")}
              >
                Clear
              </Button>
            )}
            {saveButton && onClick && (
              <Button
                onClick={onClick}
                h="38px"
                px={4}
                rounded="9px"
                bg="var(--bt-surface-2)"
                color="var(--bt-ink)"
                isDisabled={!avatar}
                fontSize="13px"
              >
                Save Avatar
              </Button>
            )}
          </HStack>
        </Flex>
      </Stack>
    </Box>
  );
}

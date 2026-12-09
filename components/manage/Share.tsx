import { openWindow } from "@/core/utils";
import {
  Button,
  HStack,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Text,
} from "@chakra-ui/react";
import { LinkIcon } from "components/logos";
import { SITE_URL } from "core/utils/constants";

export default function ShareButton({
  name,
  url,
  isDisabled = false,
}: {
  name: string;
  url: string;
  isDisabled?: boolean;
}) {
  const shareProfile = (social: "x" | "farcaster") => {
    const shareUrl = url || `${SITE_URL}${name.replace(".bst", "")}`;
    const text = encodeURIComponent(
      `Check out my on-chain BaseTree profile (${name.replace(".bst", "")}):`
    );

    const href =
      social === "x"
        ? `https://x.com/intent/tweet?text=${text}&url=${encodeURIComponent(shareUrl)}`
        : `https://farcaster.xyz/~/compose?text=${text}&embeds[]=${encodeURIComponent(shareUrl)}`;

    openWindow(href, null);
  };

  return (
    <Menu>
      <MenuButton
        className="share"
        as={Button}
        isDisabled={isDisabled}
        size="sm"
        h="36px"
        px={3.5}
        rounded="9px"
        bg="var(--bt-bg)"
        color="var(--bt-ink)"
        border="1px solid var(--bt-border)"
        fontSize="13px"
        fontWeight="600"
        _hover={{ bg: "var(--bt-surface-2)" }}
      >
        <HStack spacing={1.5}>
          <LinkIcon type="RiShareLine" size={15} />
          <Text>Share</Text>
        </HStack>
      </MenuButton>

      <MenuList
        py={1.5}
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
        rounded="12px"
      >
        <MenuItem
          h="40px"
          bg="transparent"
          color="var(--bt-ink)"
          fontSize="14px"
          gap={2.5}
          _hover={{ bg: "var(--bt-surface-2)" }}
          onClick={() => shareProfile("farcaster")}
        >
          <LinkIcon type="farcaster" size="18px" /> Share on Farcaster
        </MenuItem>
        <MenuItem
          h="40px"
          bg="transparent"
          color="var(--bt-ink)"
          fontSize="14px"
          gap={2.5}
          _hover={{ bg: "var(--bt-surface-2)" }}
          onClick={() => shareProfile("x")}
        >
          <LinkIcon type="x" size="18px" /> Share on X
        </MenuItem>
      </MenuList>
    </Menu>
  );
}

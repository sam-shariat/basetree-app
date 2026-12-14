import { Box, Button, Heading, Stack, Text } from "@chakra-ui/react";
import { useAtom, useSetAtom } from "jotai";
import { linksAtom, selectedBlockIdAtom } from "core/atoms";
import { createBlock, configuredPaymentRecipient } from "core/lib/blocks/builder";
import type { DraftProfile } from "core/lib/studio/draft";

export default function StarterContent({
  profile,
  onOpenWizard,
}: {
  profile: DraftProfile;
  onOpenWizard?: () => void;
}) {
  const [links, setLinks] = useAtom(linksAtom);
  const select = useSetAtom(selectedBlockIdAtom);
  if (links.length) return null;
  return (
    <Box mb={5} p={4} border="1px solid var(--bt-border)" borderRadius="12px">
      <Heading size="sm">A useful page starts with a few things</Heading>
      <Text mt={2} mb={4} fontSize="14px" color="var(--bt-ink-muted)">
        Choose a starting set, or use guided setup to fill your page step by step.
      </Text>
      <Stack direction={["column", "row"]} spacing={2} flexWrap="wrap">
        {[
          ["Personal page", ["text paragraph", "simple link"]],
          ["Portfolio", ["heading", "simple link", "pdf document"]],
          ["Receive payments", ["text paragraph", "payment button"]],
        ].map(([label, types]) => (
          <Button
            key={String(label)}
            h="44px"
            variant="outline"
            onClick={() => {
              const blocks = (types as string[]).map((type) =>
                createBlock(type, configuredPaymentRecipient(profile))
              );
              if (blocks[0].type === "text paragraph") {
                blocks[0].title = "About me";
                blocks[0].content = profile.bio || "";
              }
              setLinks(blocks);
              select(blocks[0].id);
            }}
          >
            {label as string}
          </Button>
        ))}
        {onOpenWizard && (
          <Button
            h="44px"
            bg="var(--bt-accent)"
            color="#FFFFFF"
            _hover={{ bg: "var(--bt-accent-hover)" }}
            onClick={onOpenWizard}
          >
            Guided setup
          </Button>
        )}
      </Stack>
    </Box>
  );
}

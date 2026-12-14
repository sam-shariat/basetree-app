import { trackStudioEvent } from "core/lib/studio/metrics";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Text,
  Tooltip,
  VisuallyHidden,
} from "@chakra-ui/react";
import {
  RiArrowGoBackLine,
  RiArrowGoForwardLine,
  RiCompass3Line,
  RiDownload2Line,
} from "react-icons/ri";
import {
  createHistory,
  decodeDraft,
  draftStorageKey,
  encodeDraft,
  profileKey,
  recordDraft,
  travelDraft,
  typingKey,
  draftIdentityKey,
} from "core/lib/studio/draft";
import type { DraftProfile, StoredDraft } from "core/lib/studio/draft";

interface Props {
  scope: string;
  draft: DraftProfile;
  published: DraftProfile;
  restore: (profile: DraftProfile) => void;
  onOpenWizard?: () => void;
}

export default function StudioDraftControls({
  scope,
  draft,
  published,
  restore,
  onOpenWizard,
}: Props) {
  const history = useRef(createHistory(draft));
  const pendingRestore = useRef<string | null>(null);
  const lastChange = useRef(0);
  const lastTyping = useRef<string | null>(null);
  const [, render] = useState(0);
  const [recovery, setRecovery] = useState<StoredDraft | null>(null);
  const [status, setStatus] = useState("Draft not yet saved on this device");
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [ready, setReady] = useState(false);
  const savedProfile = useRef(published);
  savedProfile.current = published;
  const draftKey = draftIdentityKey(draft);
  const publishedKey = profileKey(published);

  useEffect(() => {
    try {
      const stored = decodeDraft(
        localStorage.getItem(draftStorageKey(scope)),
        scope,
        draft.name
      );
      if (
        stored &&
        profileKey(stored.profile) !== profileKey(draft) &&
        profileKey(stored.profile) !== publishedKey
      ) {
        setRecovery(stored);
      }
    } catch {
      setStorageBlocked(true);
      setStatus(
        "Saved draft could not be read. Export your current draft before clearing storage."
      );
    }
    setReady(true);
    // Keyed by chain/domain/account. Never read another scope's recovery.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (pendingRestore.current === draftKey) {
      pendingRestore.current = null;
      render((value) => value + 1);
    } else if (pendingRestore.current) {
      return;
    } else {
      const now = Date.now();
      const textKey = typingKey(history.current.present, draft);
      const next = recordDraft(
        history.current,
        draft,
        !!textKey &&
          textKey === lastTyping.current &&
          now - lastChange.current < 600
      );
      if (next !== history.current) {
        lastChange.current = now;
        lastTyping.current = textKey;
      }
      history.current = next;
      render((value) => value + 1);
    }
    if (!ready || recovery || storageBlocked) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          draftStorageKey(scope),
          encodeDraft(scope, savedProfile.current, draft)
        );
        setStatus("Draft saved on this device");
      } catch {
        setStatus(
          "Draft could not be saved on this device. Export a copy to keep your work."
        );
      }
    }, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, publishedKey, ready, recovery, scope, storageBlocked]);

  const travel = useCallback(
    (direction: "undo" | "redo") => {
      const next = travelDraft(history.current, direction);
      if (next === history.current) return;
      history.current = next;
      pendingRestore.current = draftIdentityKey(next.present);
      lastChange.current = 0;
      restore(next.present);
      if (direction === "undo") trackStudioEvent("draft_undone");
      render((value) => value + 1);
    },
    [restore]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable)
      ) {
        return;
      }
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        travel("undo");
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        travel("redo");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [travel]);

  const exportDraft = () => {
    const url = URL.createObjectURL(
      new Blob([encodeDraft(scope, published, draft)], {
        type: "application/json",
      })
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${draft.name}-draft.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const shortLabel = storageBlocked
    ? "Storage blocked"
    : status.startsWith("Draft saved")
    ? "Saved locally"
    : "Draft active";

  return (
    <Box borderBottom="1px solid var(--bt-border)" px={[3, 4]} py={2}>
      <Flex align="center" justify="space-between" gap={2} minH="36px">
        <HStack spacing={1.5}>
          <Tooltip label="Undo (⌘Z)" hasArrow>
            <Button
              h="36px"
              w="36px"
              minW="36px"
              p={0}
              rounded="8px"
              size="sm"
              variant="outline"
              borderColor="var(--bt-border-strong)"
              aria-label="Undo"
              onClick={() => travel("undo")}
              isDisabled={!history.current.past.length || !!pendingRestore.current}
            >
              <RiArrowGoBackLine size={15} />
              <VisuallyHidden>Undo</VisuallyHidden>
            </Button>
          </Tooltip>
          <Tooltip label="Redo (⇧⌘Z)" hasArrow>
            <Button
              h="36px"
              w="36px"
              minW="36px"
              p={0}
              rounded="8px"
              size="sm"
              variant="outline"
              borderColor="var(--bt-border-strong)"
              aria-label="Redo"
              onClick={() => travel("redo")}
              isDisabled={
                !history.current.future.length || !!pendingRestore.current
              }
            >
              <RiArrowGoForwardLine size={15} />
              <VisuallyHidden>Redo</VisuallyHidden>
            </Button>
          </Tooltip>
          <Tooltip label={`${status}. Publish separately to update your public page.`} hasArrow>
            <Badge
              role="status"
              px={2}
              py={1}
              rounded="full"
              bg={storageBlocked ? "rgba(248, 113, 113, 0.14)" : "var(--bt-surface)"}
              color={storageBlocked ? "#FCA5A5" : "var(--bt-ink-muted)"}
              border="1px solid var(--bt-border)"
              fontFamily="mono"
              fontSize="10.5px"
              fontWeight="500"
              textTransform="none"
            >
              {shortLabel}
            </Badge>
          </Tooltip>
        </HStack>

        <HStack spacing={1}>
          {onOpenWizard && (
            <Tooltip label="Open guided setup wizard" hasArrow>
              <Button
                h="36px"
                px={2.5}
                rounded="8px"
                size="sm"
                variant="ghost"
                color="var(--bt-ink-muted)"
                _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface)" }}
                leftIcon={<RiCompass3Line size={15} />}
                fontSize="12px"
                onClick={onOpenWizard}
              >
                Setup wizard
              </Button>
            </Tooltip>
          )}
          <Tooltip label="Export draft JSON" hasArrow>
            <Button
              h="36px"
              px={2.5}
              rounded="8px"
              size="sm"
              variant="ghost"
              color="var(--bt-ink-muted)"
              _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface)" }}
              leftIcon={<RiDownload2Line size={15} />}
              fontSize="12px"
              onClick={exportDraft}
            >
              Export draft
            </Button>
          </Tooltip>
        </HStack>
      </Flex>

      {recovery && (
        <Flex
          mt={2}
          px={3}
          py={2}
          rounded="9px"
          bg="rgba(0, 82, 255, 0.1)"
          border="1px solid rgba(0, 82, 255, 0.35)"
          justify="space-between"
          align="center"
          gap={2}
          flexWrap="wrap"
          role="status"
        >
          <HStack spacing={2} minW={0}>
            <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)">
              Saved draft available
            </Text>
            {recovery.baseline !== publishedKey && (
              <Badge
                px={1.5}
                py={0.5}
                rounded="md"
                bg="rgba(250, 204, 21, 0.16)"
                color="#FDE047"
                fontFamily="mono"
                fontSize="10px"
                textTransform="none"
              >
                Page changed
              </Badge>
            )}
          </HStack>
          <HStack spacing={1.5}>
            <Button
              h="36px"
              px={3}
              rounded="8px"
              size="sm"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              _hover={{ bg: "var(--bt-accent-hover)" }}
              fontSize="12px"
              onClick={() => {
                restore(recovery.profile);
                setRecovery(null);
                trackStudioEvent("draft_recovered");
              }}
            >
              Recover draft
            </Button>
            <Button
              h="36px"
              px={3}
              rounded="8px"
              size="sm"
              variant="ghost"
              fontSize="12px"
              onClick={() => setRecovery(null)}
            >
              Keep current page
            </Button>
          </HStack>
        </Flex>
      )}
    </Box>
  );
}

import { useEffect, useRef, useState } from "react";
import { Box, Button, Flex, Text } from "@chakra-ui/react";
import { createHistory, decodeDraft, draftStorageKey, encodeDraft, profileKey, recordDraft, travelDraft, typingKey, draftIdentityKey } from "core/lib/studio/draft";
import type { DraftProfile, StoredDraft } from "core/lib/studio/draft";

interface Props {
  scope: string;
  draft: DraftProfile;
  published: DraftProfile;
  restore: (profile: DraftProfile) => void;
}

export default function StudioDraftControls({ scope, draft, published, restore }: Props) {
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
      const stored = decodeDraft(localStorage.getItem(draftStorageKey(scope)), scope, draft.name);
      if (stored && profileKey(stored.profile) !== profileKey(draft) && profileKey(stored.profile) !== publishedKey) setRecovery(stored);
    } catch {
      setStorageBlocked(true);
      setStatus("Saved draft could not be read. Export your current draft before clearing storage.");
    }
    setReady(true);
    // This component is keyed by chain/domain/account. Never read another scope's recovery.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (pendingRestore.current === draftKey) {
      pendingRestore.current = null;
      render(value => value + 1);
    } else if (pendingRestore.current) {
      return;
    } else {
      const now = Date.now();
      const textKey = typingKey(history.current.present, draft);
      const next = recordDraft(history.current, draft, !!textKey && textKey === lastTyping.current && now - lastChange.current < 600);
      if (next !== history.current) {
        lastChange.current = now;
        lastTyping.current = textKey;
      }
      history.current = next;
      render(value => value + 1);
    }
    if (!ready || recovery || storageBlocked) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(draftStorageKey(scope), encodeDraft(scope, savedProfile.current, draft));
        setStatus("Draft saved on this device");
      } catch {
        setStatus("Draft could not be saved on this device. Export a copy to keep your work.");
      }
    }, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, publishedKey, ready, recovery, scope, storageBlocked]);

  const travel = (direction: "undo" | "redo") => {
    const next = travelDraft(history.current, direction);
    if (next === history.current) return;
    history.current = next;
    pendingRestore.current = draftIdentityKey(next.present);
    lastChange.current = 0;
    restore(next.present);
    render(value => value + 1);
  };
  const exportDraft = () => {
    const url = URL.createObjectURL(new Blob([encodeDraft(scope, published, draft)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${draft.name}-draft.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <Box borderBottom="1px solid var(--bt-border)" p={3}>
    <Flex gap={2} wrap="wrap" align="center">
      <Button h="44px" size="sm" onClick={() => travel("undo")} isDisabled={!history.current.past.length || !!pendingRestore.current}>Undo</Button>
      <Button h="44px" size="sm" onClick={() => travel("redo")} isDisabled={!history.current.future.length || !!pendingRestore.current}>Redo</Button>
      <Button h="44px" size="sm" variant="ghost" onClick={exportDraft}>Export draft</Button>
      <Text fontSize="12px" color="var(--bt-ink-muted)" role="status">{status}. Publish separately to update your public page.</Text>
    </Flex>
    {recovery && <Box mt={3} role="status">
      <Text fontSize="14px">A saved draft is available{recovery.baseline !== publishedKey ? ". The published page has changed; review carefully before publishing" : ""}.</Text>
      <Flex gap={2} mt={2}>
        <Button h="44px" size="sm" onClick={() => { restore(recovery.profile); setRecovery(null); }}>Recover draft</Button>
        <Button h="44px" size="sm" variant="ghost" onClick={() => setRecovery(null)}>Keep current page</Button>
      </Flex>
    </Box>}
  </Box>;
}

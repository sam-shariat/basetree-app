import { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Collapse,
  Flex,
  Heading,
  HStack,
  Input,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { RiArrowDownSLine, RiArrowUpSLine } from "react-icons/ri";
import { useAtom } from "jotai";
import { aiConfigAtom } from "core/atoms";
import ManageAiAgent from "components/manage/ManageAiAgent";
import ManageCustomSkills from "components/manage/ManageCustomSkills";
import ManageDealDesk from "components/manage/ManageDealDesk";
import StudioAiCopilot from "components/manage/StudioAiCopilot";
import type { DraftProfile } from "core/lib/studio/draft";

export default function AssistantSetup({
  draft,
  restore,
  inboxOpenKey = 0,
}: {
  draft: DraftProfile;
  restore: (profile: DraftProfile) => void;
  inboxOpenKey?: number;
}) {
  const [config, setConfig] = useAtom(aiConfigAtom);
  const [starterOpen, setStarterOpen] = useState(true);
  const [advanced, setAdvanced] = useState(false);

  const change = (patch: any) =>
    setConfig((previous) => ({ ...previous, ...patch }));
  const capability = (key: string, value: boolean) =>
    setConfig((previous) => ({
      ...previous,
      enabledTools: { ...previous.enabledTools, [key]: value },
    }));

  const starterCount = (config.starterPrompts || []).filter((p) =>
    String(p || "").trim()
  ).length;

  return (
    <Stack spacing={6}>
      {/* Category 1: Core Assistant */}
      <Stack spacing={4}>
        <Stack spacing={1}>
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Core Assistant
          </Text>
          <Heading size="md">An assistant for your visitors</Heading>
          <Text fontSize="14px" color="var(--bt-ink-muted)">
            Help people understand your work, find useful content, and take the next step.
          </Text>
        </Stack>

        <Stack
          spacing={4}
          p={4}
          rounded="14px"
          bg="var(--bt-surface)"
          border="1px solid var(--bt-border)"
        >
          <Stack spacing={2}>
            <Text as="label" htmlFor="assistant-purpose" fontWeight="600" fontSize="13px">
              What should it help with?
            </Text>
            <Select
              id="assistant-purpose"
              h="44px"
              defaultValue=""
              onChange={(event) => {
                const purpose = event.target.value;
                setConfig((previous) => ({
                  ...previous,
                  enabledTools: {
                    ...previous.enabledTools,
                    show_profile_blocks: true,
                    read_profile_link: true,
                    prepare_payment: purpose === "payments",
                    query_wallet_transactions: purpose === "activity",
                  },
                }));
              }}
            >
              <option value="" disabled>
                Choose a starting point
              </option>
              <option value="profile">My profile and work</option>
              <option value="activity">My projects and public activity</option>
              <option value="payments">Payments</option>
            </Select>
            <Text fontSize="12px" color="var(--bt-ink-muted)">
              A starting point changes capabilities. Your existing writing stays intact.
            </Text>
          </Stack>

          <Stack spacing={2}>
            <Text as="label" htmlFor="assistant-name" fontSize="13px" fontWeight="600">
              Assistant name
            </Text>
            <Input
              id="assistant-name"
              h="44px"
              value={config.agentName || ""}
              onChange={(event) => change({ agentName: event.target.value })}
              placeholder="My assistant"
            />
          </Stack>

          <Stack spacing={2}>
            <Text as="label" htmlFor="assistant-greeting" fontSize="13px" fontWeight="600">
              Welcome message
            </Text>
            <Textarea
              id="assistant-greeting"
              value={config.greeting || ""}
              onChange={(event) => change({ greeting: event.target.value })}
              placeholder="Ask me about my work, projects, or how to get in touch."
            />
          </Stack>

          <Stack spacing={2}>
            <Heading size="sm">What visitors can do</Heading>
            {[
              ["show_profile_blocks", "Ask about my page content"],
              ["web_search", "Look up public information on the web"],
              ["prepare_payment", "Open payment options"],
              ["query_wallet_transactions", "Explore public on-chain activity"],
            ].map(([key, label]) => (
              <Flex
                as="label"
                key={key}
                minH="44px"
                align="center"
                justify="space-between"
                gap={3}
                fontSize="14px"
              >
                {label}
                <Switch
                  aria-label={label}
                  isChecked={!!(config.enabledTools as any)[key]}
                  onChange={(event) => capability(key, event.target.checked)}
                />
              </Flex>
            ))}
            <Text fontSize="12px" color="var(--bt-ink-muted)">
              Content marked &ldquo;Use in assistant answers&rdquo; is available after you publish. PDF files are links only; automatic PDF reading is unavailable.
            </Text>
          </Stack>
        </Stack>

        {/* Collapsible Starter Questions — default OPEN */}
        <Box p={4} rounded="14px" bg="var(--bt-surface)" border="1px solid var(--bt-border)">
          <Flex
            as="button"
            type="button"
            w="100%"
            minH="44px"
            align="center"
            justify="space-between"
            gap={2}
            textAlign="left"
            aria-expanded={starterOpen}
            onClick={() => setStarterOpen((v) => !v)}
          >
            <Stack spacing={0.5} minW={0}>
              <HStack spacing={2}>
                <Text fontSize="14px" fontWeight="600" color="var(--bt-ink)">
                  Starter questions
                </Text>
                <Badge
                  px={2}
                  py={0.5}
                  rounded="full"
                  bg="var(--bt-surface-2)"
                  color="var(--bt-ink-muted)"
                  fontFamily="mono"
                  fontSize="10.5px"
                >
                  {starterCount}/3
                </Badge>
              </HStack>
              <Text fontSize="12px" color="var(--bt-ink-muted)" noOfLines={1}>
                One-tap conversation starters shown above the visitor chat input
              </Text>
            </Stack>
            <Box color="var(--bt-ink-muted)" flexShrink={0} px={1}>
              {starterOpen ? <RiArrowUpSLine size={20} /> : <RiArrowDownSLine size={20} />}
            </Box>
          </Flex>

          <Collapse in={starterOpen} animateOpacity>
            <Stack spacing={2} pt={3} mt={3} borderTop="1px solid var(--bt-border)">
              {[0, 1, 2].map((index) => (
                <Input
                  key={index}
                  aria-label={`Starter question ${index + 1}`}
                  h="44px"
                  placeholder={
                    [
                      "What are you working on?",
                      "Where can I see your work?",
                      "How can I get in touch?",
                    ][index]
                  }
                  value={config.starterPrompts?.[index] || ""}
                  onChange={(event) => {
                    const prompts = [...(config.starterPrompts || [])];
                    prompts[index] = event.target.value;
                    change({ starterPrompts: prompts });
                  }}
                />
              ))}
            </Stack>
          </Collapse>
        </Box>
      </Stack>

      {/* Category 2: Inquiries & Requests Inbox (Default Feature ON, UI Collapsed) */}
      <Stack spacing={2.5}>
        <Text
          fontFamily="mono"
          fontSize="11px"
          textTransform="uppercase"
          letterSpacing="0.08em"
          color="var(--bt-ink-muted)"
        >
          Direct Requests &amp; Notifications
        </Text>
        <ManageDealDesk domainName={draft.name} forceOpenKey={inboxOpenKey} />
      </Stack>

      {/* Category 3: Monetization & Custom Skills (UI Collapsed) */}
      <Stack spacing={2.5}>
        <Text
          fontFamily="mono"
          fontSize="11px"
          textTransform="uppercase"
          letterSpacing="0.08em"
          color="var(--bt-ink-muted)"
        >
          Monetization &amp; Custom Skills
        </Text>
        <ManageCustomSkills />
      </Stack>

      {/* Category 4: Testing & Integrations */}
      <Stack spacing={3}>
        <Text
          fontFamily="mono"
          fontSize="11px"
          textTransform="uppercase"
          letterSpacing="0.08em"
          color="var(--bt-ink-muted)"
        >
          Preview &amp; Integrations
        </Text>
        <Box p={4} border="1px solid var(--bt-border)" borderRadius="14px" bg="var(--bt-surface)">
          <Heading size="sm">Try it before publishing</Heading>
          <Text my={3} fontSize="13px" color="var(--bt-ink-muted)">
            Test your current draft with owner verification. This uses a Studio assistant request and does not change your page.
          </Text>
          <StudioAiCopilot
            domainName={draft.name}
            draftProfile={draft}
            onApplyDraft={restore}
            mode="test"
          />
        </Box>
        <Button
          h="44px"
          variant="outline"
          onClick={() => setAdvanced((value) => !value)}
          aria-expanded={advanced}
        >
          {advanced ? "Close advanced settings" : "Advanced settings, skills and integrations"}
        </Button>
        {advanced && <ManageAiAgent hideDealDesk hideCustomSkills />}
      </Stack>
    </Stack>
  );
}

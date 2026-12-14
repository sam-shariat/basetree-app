import React, { useEffect, useState } from "react";
import { Box, Flex, SimpleGrid, Spinner, Stack, Text } from "@chakra-ui/react";
import type { BasenameBillingStatus } from "core/lib/billing/usage";

interface Props {
  domainName: string;
}

export default function AgentInsightsCard({ domainName }: Props) {
  const [status, setStatus] = useState<BasenameBillingStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!domainName) return;
      setLoading(true);
      try {
        const res = await fetch(
          `/api/billing/status?name=${encodeURIComponent(domainName)}`
        );
        if (res.ok && !cancelled) {
          setStatus((await res.json()) as BasenameBillingStatus);
        }
      } catch {
        // non-fatal
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [domainName]);

  const chatUsed = status?.chatUsed ?? 0;
  const chatLimit = status?.chatLimit ?? 30;
  const bonusCredits = status?.bonusCredits ?? 0;
  const copilotUsed = status?.copilotUsed ?? 0;
  const copilotLimit = status?.copilotLimit ?? 3;
  const leads = status?.insights?.dealDeskLeads ?? 0;
  const unlocks = status?.insights?.x402Unlocks ?? 0;

  const stats = [
    {
      label: "Visitor Chats",
      value: `${chatUsed} / ${chatLimit}`,
      sub: bonusCredits > 0 ? `+${bonusCredits} bonus` : undefined,
    },
    { label: "Copilot Runs", value: `${copilotUsed} / ${copilotLimit}` },
    { label: "Inbox Requests", value: String(leads) },
    { label: "x402 Unlocks", value: String(unlocks) },
  ];

  return (
    <Box
      p={4}
      rounded="12px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
    >
      <Stack spacing={3}>
        <Flex align="center" justify="space-between" gap={2}>
          <Stack spacing={0.5}>
            <Text fontSize="14px" fontWeight="600" color="var(--bt-ink)">
              Monthly Agent Insights
            </Text>
            <Text fontSize="12px" color="var(--bt-ink-muted)">
              Aggregate privacy-safe activity counters for {status?.monthKey || "this month"}
            </Text>
          </Stack>
          {loading && <Spinner size="xs" color="var(--bt-accent)" />}
        </Flex>

        <SimpleGrid columns={[2, 4]} spacing={2.5}>
          {stats.map((item) => (
            <Box
              key={item.label}
              p={3}
              rounded="10px"
              bg="var(--bt-bg)"
              border="1px solid var(--bt-border)"
            >
              <Text fontSize="11px" color="var(--bt-ink-muted)" mb={1}>
                {item.label}
              </Text>
              <Text
                fontFamily="mono"
                fontSize="16px"
                fontWeight="700"
                color="var(--bt-ink)"
              >
                {item.value}
              </Text>
              {item.sub && (
                <Text fontFamily="mono" fontSize="10.5px" color="#4ADE80" mt={0.5}>
                  {item.sub}
                </Text>
              )}
            </Box>
          ))}
        </SimpleGrid>

        {chatUsed >= chatLimit * 0.8 && status && !status.isPro && (
          <Text fontSize="12px" color="#78A6FF">
            Approaching monthly Free limit ({chatUsed}/{chatLimit}). Upgrade to BaseTree Pro below for {2000} monthly visitor chats.
          </Text>
        )}
      </Stack>
    </Box>
  );
}

import React from "react";
import {
  Accordion,
  AccordionButton,
  AccordionIcon,
  AccordionItem,
  AccordionPanel,
  Box,
  Link,
  Text,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { BASENAMES_URL } from "@/core/utils/constants";

const FAQ_ITEMS = [
  {
    q: "What is BaseTree?",
    a: (
      <Text color="var(--bt-ink-muted)" fontSize="15px" lineHeight="1.6">
        BaseTree is an on-chain profile builder for Base domains (Basenames).
        It reads and writes standard ENS text records on Base Mainnet so you can
        publish links, social handles, crypto tips, and custom styling without a
        centralized database.
      </Text>
    ),
  },
  {
    q: "What are Basenames?",
    a: (
      <Text color="var(--bt-ink-muted)" fontSize="15px" lineHeight="1.6">
        <Link
          color="var(--bt-accent-hover)"
          href={BASENAMES_URL}
          isExternal
          textDecoration="underline"
        >
          Basenames
        </Link>{" "}
        are human-readable `.base.eth` domain names on the Base blockchain.
        BaseTree turns any Basename you own or manage into a shareable Web3
        profile page.
      </Text>
    ),
  },
  {
    q: "How do I view my BaseTree profile?",
    a: (
      <Text color="var(--bt-ink-muted)" fontSize="15px" lineHeight="1.6">
        Append your Basename to the site URL. For example,{" "}
        <Link
          as={NextLink}
          href="/basetree.base.eth"
          color="var(--bt-accent-hover)"
          fontFamily="mono"
          fontSize="14px"
          textDecoration="underline"
        >
          /basetree.base.eth
        </Link>{" "}
        loads directly from its Base Mainnet PublicResolver records.
      </Text>
    ),
  },
  {
    q: "Do I need to pay to use BaseTree?",
    a: (
      <Text color="var(--bt-ink-muted)" fontSize="15px" lineHeight="1.6">
        No. BaseTree charges zero platform fees. You only pay the standard Base
        network gas fee (typically around $0.01–$0.02) when saving changes on-chain.
      </Text>
    ),
  },
  {
    q: "Can I use BaseTree without a Basename?",
    a: (
      <Text color="var(--bt-ink-muted)" fontSize="15px" lineHeight="1.6">
        BaseTree currently connects directly to `.base.eth` Basenames. You can
        check name availability and claim one anytime from the{" "}
        <Link
          as={NextLink}
          href="/app"
          color="var(--bt-accent-hover)"
          textDecoration="underline"
        >
          Claim page
        </Link>
        .
      </Text>
    ),
  },
];

export const FAQ = () => {
  return (
    <Box w="100%">
      <Accordion
        allowToggle
        w="100%"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border)"
        rounded="14px"
        overflow="hidden"
      >
        {FAQ_ITEMS.map((item, idx) => (
          <AccordionItem
            key={item.q}
            borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
            borderBottom="none"
          >
            <AccordionButton
              px={5}
              py={4}
              justifyContent="space-between"
              textAlign="left"
              _hover={{ bg: "var(--bt-surface-2)" }}
            >
              <Text
                fontFamily="heading"
                fontWeight="600"
                fontSize="16px"
                color="var(--bt-ink)"
                pr={4}
              >
                {item.q}
              </Text>
              <AccordionIcon color="var(--bt-ink-muted)" />
            </AccordionButton>
            <AccordionPanel px={5} pb={5} pt={1}>
              {item.a}
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </Box>
  );
};

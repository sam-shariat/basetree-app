import type { NextPage } from "next";
import Head from "next/head";
import { Box, Container, Heading, Stack, Text } from "@chakra-ui/react";
import { Seo } from "components/Layout/Seo";

const SECTIONS = [
  {
    title: "1. Acceptance of Terms",
    body: "By accessing or using BaseTree, you agree to be bound by these Terms of Use. If you do not agree, do not use the application.",
  },
  {
    title: "2. Service Description",
    body: "BaseTree is a non-custodial web interface for viewing and managing on-chain ENS/Basename resolver records on the Base network. BaseTree does not hold your keys, custody funds, or control blockchain state.",
  },
  {
    title: "3. User Responsibilities",
    body: "You are solely responsible for the transactions you sign, the wallet keys you control, and the links, text, and media you publish to your Basename resolver or IPFS.",
  },
  {
    title: "4. Intellectual Property",
    body: "BaseTree retains all rights to its trademarks, logos, and application interface. You retain ownership of all content you publish to your on-chain records.",
  },
  {
    title: "5. Limitation of Liability",
    body: "BaseTree is provided on an \"as is\" and \"as available\" basis without warranties of any kind. BaseTree is not liable for losses arising from network congestion, third-party RPC/IPFS downtime, smart contract changes, or user-signed transactions.",
  },
];

const Terms: NextPage = () => {
  const title = "Terms of Use";
  const description = "BaseTree Terms of Use";

  return (
    <>
      <Seo title={title} description={description} />
      <Head>
        <link rel="icon" type="image/png" href="/logos/logo.png" />
      </Head>

      <Box as="main" w="100%" bg="var(--bt-bg)" py={[12, 16]}>
        <Container maxW="780px" px={[4, 6, 8]}>
          <Stack spacing={8}>
            <Stack spacing={2} pb={4} borderBottom="1px solid var(--bt-border)">
              <Text
                fontFamily="mono"
                fontSize="12px"
                textTransform="uppercase"
                letterSpacing="0.08em"
                color="var(--bt-accent-hover)"
              >
                Legal
              </Text>
              <Heading
                as="h1"
                fontFamily="heading"
                fontSize={["30px", "38px"]}
                fontWeight="700"
                letterSpacing="-0.03em"
                color="var(--bt-ink)"
              >
                Terms of Use
              </Heading>
              <Text fontSize="14px" color="var(--bt-ink-muted)">
                Last updated: December 2026
              </Text>
            </Stack>

            <Stack spacing={6}>
              {SECTIONS.map((section) => (
                <Stack key={section.title} spacing={2}>
                  <Heading
                    as="h2"
                    fontFamily="heading"
                    fontSize="18px"
                    fontWeight="600"
                    color="var(--bt-ink)"
                  >
                    {section.title}
                  </Heading>
                  <Text
                    fontSize="15.5px"
                    lineHeight="1.7"
                    color="var(--bt-ink-muted)"
                  >
                    {section.body}
                  </Text>
                </Stack>
              ))}
            </Stack>
          </Stack>
        </Container>
      </Box>
    </>
  );
};

export default Terms;

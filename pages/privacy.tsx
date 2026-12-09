import type { NextPage } from "next";
import Head from "next/head";
import { Box, Container, Heading, Stack, Text } from "@chakra-ui/react";
import { Seo } from "components/Layout/Seo";

const SECTIONS = [
  {
    title: "1. Information Collection",
    body: "BaseTree does not require accounts, passwords, or email registration. Profile data you choose to save is written directly by your wallet to public Base resolver records and/or public IPFS storage.",
  },
  {
    title: "2. Public On-Chain Visibility",
    body: "Any name, avatar, bio, link, or wallet address you save to your Basename resolver or IPFS is permanently public and accessible to anyone querying the Base blockchain or IPFS network.",
  },
  {
    title: "3. Local Storage & Cookies",
    body: "BaseTree stores lightweight UI preferences (such as theme or wallet session state) locally in your browser. We do not sell or share personal information.",
  },
  {
    title: "4. Third-Party Infrastructure",
    body: "Loading profiles and assets relies on blockchain RPC providers (such as Alchemy), IPFS gateways, and embedded third-party links. Those services operate under their own privacy policies.",
  },
  {
    title: "5. External Links",
    body: "User-created BaseTree profiles may link to external websites and dApps. BaseTree is not responsible for the content or privacy practices of external sites.",
  },
];

const Privacy: NextPage = () => {
  const title = "Privacy Policy";
  const description = "BaseTree Privacy Policy";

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
                Privacy Policy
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

export default Privacy;

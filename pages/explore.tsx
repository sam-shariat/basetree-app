import React, { useState } from "react";
import type { GetServerSideProps, NextPage } from "next";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Container,
  Flex,
  Heading,
  HStack,
  Input,
  SimpleGrid,
  Stack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { RiArrowRightLine, RiExternalLinkLine } from "react-icons/ri";
import { loadProfileSnapshot } from "core/lib/ai/profileSnapshot";
import {
  FEATURED_BASENAMES,
  snapshotToExploreCard,
  type ExploreAgentCard,
} from "core/lib/explore/featured";
import { ipfsCheckedUrl } from "core/utils";
import { SITE_URL } from "core/utils/constants";

interface ExplorePageProps {
  profiles: ExploreAgentCard[];
}

export const getServerSideProps: GetServerSideProps<ExplorePageProps> = async ({
  res,
}) => {
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=120, stale-while-revalidate=300"
  );

  const settled = await Promise.allSettled(
    FEATURED_BASENAMES.map((spec) => loadProfileSnapshot(spec.domainName))
  );

  const profiles = FEATURED_BASENAMES.map((spec, idx) => {
    const result = settled[idx];
    const snapshot = result.status === "fulfilled" ? result.value : null;
    return snapshotToExploreCard(spec, snapshot);
  });

  return {
    props: {
      profiles,
    },
  };
};

const ExplorePage: NextPage<ExplorePageProps> = ({ profiles }) => {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleOpenName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim().toLowerCase();
    if (!cleaned) return;
    const normalized = cleaned.includes(".") ? cleaned : `${cleaned}.base.eth`;
    router.push(`/${encodeURIComponent(normalized)}`);
  };

  const ogImage = `${SITE_URL}api/og?title=${encodeURIComponent(
    "Explore BaseTree Agents"
  )}&subtitle=${encodeURIComponent(
    "Browse live .base.eth profiles, AI agents, and MCP endpoints on Base"
  )}`;

  return (
    <>
      <Head>
        <title>Explore Basename Agents | BaseTree</title>
        <meta
          name="description"
          content="Browse live .base.eth profiles, on-chain AI agents, A2A agent cards, and MCP endpoints on Base Mainnet."
        />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={ogImage} />
        <meta property="og:image" content={ogImage} />
      </Head>

      <Box w="100%" minH="calc(100vh - 180px)" bg="var(--bt-bg)" py={[10, 14, 16]}>
        <Container maxW="1200px" px={[4, 6, 8]}>
          <Stack spacing={10}>
            {/* Header & Jump Bar */}
            <Flex
              direction={["column", "column", "row"]}
              justify="space-between"
              align={["flex-start", "flex-start", "flex-end"]}
              gap={6}
            >
              <Stack spacing={3} maxW="620px">
                <Text
                  fontFamily="mono"
                  fontSize="12px"
                  textTransform="uppercase"
                  letterSpacing="0.09em"
                  color="#60A5FA"
                >
                  Base Mainnet Directory
                </Text>
                <Heading
                  as="h1"
                  fontFamily="heading"
                  fontSize={["30px", "38px", "44px"]}
                  fontWeight="700"
                  letterSpacing="-0.03em"
                  lineHeight="1.08"
                  color="var(--bt-ink)"
                >
                  Explore live Basename agents.
                </Heading>
                <Text fontSize="15.5px" color="var(--bt-ink-muted)" lineHeight="1.6">
                  Every BaseTree profile resolves directly from Base Mainnet L2
                  records and exposes an AI agent, A2A card, and read-only MCP
                  server.
                </Text>
              </Stack>

              <Box as="form" onSubmit={handleOpenName} w={["100%", "100%", "380px"]}>
                <HStack spacing={2}>
                  <Input
                    aria-label="Open any Basename"
                    placeholder="Enter any .base.eth name…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    h="44px"
                    rounded="10px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border-strong)"
                    fontFamily="mono"
                    fontSize="13px"
                    color="var(--bt-ink)"
                  />
                  <Button
                    type="submit"
                    h="44px"
                    px={5}
                    rounded="10px"
                    bg="var(--bt-accent)"
                    color="#FFFFFF"
                    fontWeight="600"
                    flexShrink={0}
                    _hover={{ bg: "var(--bt-accent-hover)" }}
                  >
                    Open
                  </Button>
                </HStack>
              </Box>
            </Flex>

            {/* Directory Grid */}
            <SimpleGrid columns={[1, 1, 2, 3]} spacing={5}>
              {profiles.map((item) => {
                const avatarSrc = item.avatar
                  ? item.avatar.startsWith("/")
                    ? item.avatar
                    : ipfsCheckedUrl(item.avatar)
                  : "/logos/logo.png";

                return (
                  <Stack
                    key={item.domainName}
                    p={5}
                    spacing={4}
                    rounded="14px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border)"
                    justify="space-between"
                    transition="border-color 0.16s ease, transform 0.16s ease"
                    _hover={{
                      borderColor: "var(--bt-border-strong)",
                      transform: "translateY(-2px)",
                    }}
                  >
                    <Stack spacing={3.5}>
                      <Flex align="center" justify="space-between" gap={3}>
                        <HStack spacing={3} minW={0}>
                          <Avatar
                            size="md"
                            name={item.displayName}
                            src={avatarSrc}
                            bg="rgba(0, 82, 255, 0.16)"
                            color="var(--bt-ink)"
                          />
                          <Stack spacing={0} minW={0}>
                            <Text
                              fontFamily="heading"
                              fontSize="16px"
                              fontWeight="600"
                              color="var(--bt-ink)"
                              noOfLines={1}
                            >
                              {item.displayName}
                            </Text>
                            <Text
                              fontFamily="mono"
                              fontSize="12px"
                              color="#60A5FA"
                              noOfLines={1}
                            >
                              {item.domainName}
                            </Text>
                          </Stack>
                        </HStack>
                      </Flex>

                      <Text
                        fontSize="13.5px"
                        color="var(--bt-ink-muted)"
                        lineHeight="1.55"
                        noOfLines={2}
                      >
                        {item.bio}
                      </Text>

                      <Wrap spacing={1.5}>
                        <WrapItem>
                          <Badge
                            px={2}
                            py={0.5}
                            rounded="full"
                            bg="rgba(0, 82, 255, 0.14)"
                            color="#78A6FF"
                            fontFamily="mono"
                            fontSize="10px"
                          >
                            {item.category}
                          </Badge>
                        </WrapItem>
                        {item.skills.map((sk) => (
                          <WrapItem key={sk}>
                            <Badge
                              px={2}
                              py={0.5}
                              rounded="full"
                              bg="var(--bt-bg)"
                              border="1px solid var(--bt-border)"
                              color="var(--bt-ink-muted)"
                              fontSize="10.5px"
                              fontWeight="500"
                            >
                              {sk}
                            </Badge>
                          </WrapItem>
                        ))}
                        {item.paidSkillsCount > 0 && (
                          <WrapItem>
                            <Badge
                              px={2}
                              py={0.5}
                              rounded="full"
                              bg="rgba(34, 197, 94, 0.14)"
                              color="#4ADE80"
                              fontFamily="mono"
                              fontSize="10px"
                            >
                              x402 · {item.paidSkillsCount}
                            </Badge>
                          </WrapItem>
                        )}
                      </Wrap>
                    </Stack>

                    <HStack spacing={2} pt={1}>
                      <Button
                        as={NextLink}
                        href={`/${encodeURIComponent(item.domainName)}`}
                        flex={1}
                        h="42px"
                        rounded="10px"
                        bg="var(--bt-accent)"
                        color="#FFFFFF"
                        fontSize="13px"
                        fontWeight="600"
                        rightIcon={<RiArrowRightLine size={15} />}
                        _hover={{ bg: "var(--bt-accent-hover)" }}
                      >
                        Open &amp; Chat
                      </Button>
                      <Button
                        as="a"
                        href={`/api/agent/${encodeURIComponent(item.domainName)}/agent.json`}
                        target="_blank"
                        rel="noopener noreferrer"
                        h="42px"
                        px={3}
                        rounded="10px"
                        bg="var(--bt-bg)"
                        color="var(--bt-ink-muted)"
                        border="1px solid var(--bt-border)"
                        fontFamily="mono"
                        fontSize="11px"
                        rightIcon={<RiExternalLinkLine size={12} />}
                        _hover={{ color: "var(--bt-ink)", borderColor: "var(--bt-accent)" }}
                      >
                        agent.json
                      </Button>
                    </HStack>
                  </Stack>
                );
              })}
            </SimpleGrid>
          </Stack>
        </Container>
      </Box>
    </>
  );
};

export default ExplorePage;

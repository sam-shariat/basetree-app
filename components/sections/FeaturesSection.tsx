import {
  Box,
  Button,
  Container,
  Flex,
  Heading,
  HStack,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { LinkIcon } from "components/logos";
import { ChainLogo, TokenLogo } from "components/TokenLogo";
import { FAQ } from "../ui/FAQ";

const CAPABILITIES = [
  {
    eyebrow: "xyz.basetree.links",
    title: "Modular link & media blocks",
    description:
      "Add website links, rich text notes, videos, NFT galleries, and embeds. Small link lists stay directly on-chain; larger blocks overflow automatically to IPFS.",
    preview: (
      <Stack spacing={2} mt={2}>
        {[
          { label: "Official Docs", meta: "simple link" },
          { label: "Watch Demo Video", meta: "youtube" },
          { label: "NFT Showcase", meta: "gallery" },
        ].map((item) => (
          <Flex
            key={item.label}
            align="center"
            justify="space-between"
            px={3}
            py={2.5}
            rounded="8px"
            bg="var(--bt-bg)"
            border="1px solid var(--bt-border)"
          >
            <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
              {item.label}
            </Text>
            <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
              {item.meta}
            </Text>
          </Flex>
        ))}
      </Stack>
    ),
  },
  {
    eyebrow: "xyz.basetree.wallets · ALL TOKENS",
    title: "Multichain payments in any token",
    description:
      "Accept direct payments and tips in USDC, USDT, ETH, or any ERC-20 token across Base, Ethereum, Arbitrum, Optimism, and Polygon — plus Solana SPL and Bitcoin via wallet or QR.",
    preview: (
      <Stack spacing={2} mt={2}>
        <Flex
          align="center"
          justify="space-between"
          px={3}
          py={2.5}
          rounded="8px"
          bg="rgba(0, 82, 255, 0.12)"
          border="1px solid rgba(0, 82, 255, 0.35)"
        >
          <HStack spacing={1.5}>
            <TokenLogo sym="USDC" size={18} />
            <TokenLogo sym="USDT" size={18} />
            <TokenLogo sym="ETH" size={18} />
            <TokenLogo sym="SOL" size={18} />
            <TokenLogo sym="BTC" size={18} />
            <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)" pl={1}>
              Any token
            </Text>
          </HStack>
          <Text fontFamily="mono" fontSize="10.5px" color="#78A6FF">
            7 chains
          </Text>
        </Flex>
        <Flex
          align="center"
          justify="space-between"
          px={3}
          py={2}
          rounded="8px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
        >
          <HStack spacing={1.5}>
            <ChainLogo chain="base" size={15} />
            <ChainLogo chain="ethereum" size={15} />
            <ChainLogo chain="arbitrum" size={15} />
            <ChainLogo chain="optimism" size={15} />
            <ChainLogo chain="polygon" size={15} />
            <ChainLogo chain="solana" size={15} />
          </HStack>
          <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
            Wallet + QR
          </Text>
        </Flex>
      </Stack>
    ),
  },
  {
    eyebrow: "xyz.basetree.styles",
    title: "Portable themes, owned by you",
    description:
      "Customize backgrounds, button geometry, typography, and layout toggles. Every preference lives in your Basename resolver — never locked in a SaaS database.",
    preview: (
      <Stack spacing={2.5} mt={2}>
        <HStack spacing={2}>
          {["#080B10", "#0052FF", "#10B981", "#F4F6FA"].map((hex) => (
            <Box
              key={hex}
              flex="1"
              h="32px"
              rounded="8px"
              bg={hex}
              border="1px solid var(--bt-border-strong)"
            />
          ))}
        </HStack>
        <Box
          px={3}
          py={2}
          rounded="8px"
          bg="var(--bt-bg)"
          border="1px solid var(--bt-border)"
          fontFamily="mono"
          fontSize="11px"
          color="var(--bt-ink-muted)"
          noOfLines={2}
        >
          {`{"font":"Space Grotesk","round":"md","variant":"solid"}`}
        </Box>
      </Stack>
    ),
  },
];

const STEPS = [
  {
    step: "01",
    title: "Connect with OnchainKit",
    body: "Sign in with Coinbase Smart Wallet, MetaMask, Rabby, or any injected wallet. BaseTree detects the Basenames your wallet owns or manages.",
  },
  {
    step: "02",
    title: "Build with AI Copilot",
    body: "Draft your bio, socials, receiving wallets, any-token payment blocks, AI agent skills, and theme presets with an instant side-by-side preview.",
  },
  {
    step: "03",
    title: "Save in one Base tx",
    body: "BaseTree diffs your changes and batches only modified text records into a single PublicResolver multicall transaction.",
  },
];

export default function FeaturesSection() {
  return (
    <Box id="features" w="100%" bg="var(--bt-bg)">
      {/* Section 2: Capabilities */}
      <Box
        as="section"
        py={[16, 20, 24]}
        borderBottom="1px solid var(--bt-border)"
      >
        <Container maxW="1200px" px={[4, 6, 8]}>
          <Stack spacing={10}>
            <Stack spacing={3} maxW="640px">
              <Text
                fontFamily="mono"
                fontSize="12px"
                textTransform="uppercase"
                letterSpacing="0.08em"
                color="var(--bt-accent-hover)"
              >
                On-Chain Architecture
              </Text>
              <Heading
                as="h2"
                fontFamily="heading"
                fontSize={["28px", "34px", "40px"]}
                fontWeight="700"
                letterSpacing="-0.03em"
                color="var(--bt-ink)"
              >
                Everything stored on your Basename resolver.
              </Heading>
              <Text fontSize="16px" color="var(--bt-ink-muted)" lineHeight="1.6">
                No custodial account or monthly subscription. Your profile is
                readable by any ENS-compatible app on Base.
              </Text>
            </Stack>

            <SimpleGrid columns={[1, 1, 3]} spacing={6}>
              {CAPABILITIES.map((card) => (
                <Stack
                  key={card.title}
                  p={6}
                  spacing={4}
                  rounded="14px"
                  bg="var(--bt-surface)"
                  border="1px solid var(--bt-border)"
                  justify="space-between"
                  transition="transform 0.18s ease, border-color 0.18s ease"
                  _hover={{
                    transform: "translateY(-2px)",
                    borderColor: "var(--bt-border-strong)",
                  }}
                >
                  <Stack spacing={2.5}>
                    <Text
                      fontFamily="mono"
                      fontSize="11px"
                      color="var(--bt-ink-muted)"
                    >
                      {card.eyebrow}
                    </Text>
                    <Heading
                      as="h3"
                      fontFamily="heading"
                      fontSize="20px"
                      fontWeight="600"
                      color="var(--bt-ink)"
                    >
                      {card.title}
                    </Heading>
                    <Text
                      fontSize="14.5px"
                      color="var(--bt-ink-muted)"
                      lineHeight="1.55"
                    >
                      {card.description}
                    </Text>
                  </Stack>
                  {card.preview}
                </Stack>
              ))}
            </SimpleGrid>
          </Stack>
        </Container>
      </Box>

      {/* Section 3: How it works */}
      <Box
        as="section"
        py={[16, 20, 24]}
        bg="var(--bt-surface)"
        borderBottom="1px solid var(--bt-border)"
      >
        <Container maxW="1200px" px={[4, 6, 8]}>
          <Stack spacing={10}>
            <Flex
              direction={["column", "column", "row"]}
              justify="space-between"
              align={["flex-start", "flex-start", "flex-end"]}
              gap={4}
            >
              <Stack spacing={2.5} maxW="560px">
                <Text
                  fontFamily="mono"
                  fontSize="12px"
                  textTransform="uppercase"
                  letterSpacing="0.08em"
                  color="var(--bt-accent-hover)"
                >
                  Workflow
                </Text>
                <Heading
                  as="h2"
                  fontFamily="heading"
                  fontSize={["28px", "34px", "40px"]}
                  fontWeight="700"
                  letterSpacing="-0.03em"
                  color="var(--bt-ink)"
                >
                  Three steps, one Base transaction.
                </Heading>
              </Stack>
              <HStack spacing={4} color="var(--bt-ink-muted)" fontSize="13px" fontFamily="mono">
                <HStack spacing={2}>
                  <LinkIcon type="basenames" size="24px" />
                  <Text>Basenames</Text>
                </HStack>
                <HStack spacing={2}>
                  <LinkIcon type="base" size="22px" />
                  <Text>Base Mainnet</Text>
                </HStack>
              </HStack>
            </Flex>

            <SimpleGrid columns={[1, 1, 3]} spacing={6}>
              {STEPS.map((item) => (
                <Stack
                  key={item.step}
                  p={6}
                  spacing={3}
                  rounded="14px"
                  bg="var(--bt-bg)"
                  border="1px solid var(--bt-border)"
                >
                  <Text
                    fontFamily="mono"
                    fontSize="13px"
                    fontWeight="700"
                    color="var(--bt-accent-hover)"
                  >
                    {item.step}
                  </Text>
                  <Heading
                    as="h3"
                    fontFamily="heading"
                    fontSize="20px"
                    fontWeight="600"
                    color="var(--bt-ink)"
                  >
                    {item.title}
                  </Heading>
                  <Text
                    fontSize="14.5px"
                    color="var(--bt-ink-muted)"
                    lineHeight="1.6"
                  >
                    {item.body}
                  </Text>
                </Stack>
              ))}
            </SimpleGrid>
          </Stack>
        </Container>
      </Box>

      {/* Section 4: FAQ + Clean Close */}
      <Box as="section" id="faq" py={[16, 20, 24]} bg="var(--bt-bg)">
        <Container maxW="1200px" px={[4, 6, 8]}>
          <SimpleGrid columns={[1, 1, 12]} spacing={[10, 12]} alignItems="start">
            <Stack spacing={4} gridColumn={["auto", "auto", "span 5"]}>
              <Text
                fontFamily="mono"
                fontSize="12px"
                textTransform="uppercase"
                letterSpacing="0.08em"
                color="var(--bt-accent-hover)"
              >
                FAQ
              </Text>
              <Heading
                as="h2"
                fontFamily="heading"
                fontSize={["28px", "34px", "38px"]}
                fontWeight="700"
                letterSpacing="-0.03em"
                color="var(--bt-ink)"
              >
                Common questions about BaseTree.
              </Heading>
              <Text fontSize="15px" color="var(--bt-ink-muted)" lineHeight="1.6">
                Own a `.base.eth` domain? Connect your wallet and publish your
                page in under two minutes.
              </Text>
              <Flex gap={3} pt={2} flexWrap="wrap">
                <Button
                  as={NextLink}
                  href="/names"
                  h="44px"
                  px={5}
                  rounded="10px"
                  bg="var(--bt-accent)"
                  color="#FFFFFF"
                  fontWeight="600"
                  fontSize="14px"
                  _hover={{ bg: "var(--bt-accent-hover)" }}
                >
                  Open My Basenames
                </Button>
                <Button
                  as={NextLink}
                  href="/app"
                  h="44px"
                  px={5}
                  rounded="10px"
                  bg="var(--bt-surface)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border-strong)"
                  fontWeight="600"
                  fontSize="14px"
                  _hover={{ bg: "var(--bt-surface-2)" }}
                >
                  Check Availability
                </Button>
              </Flex>
            </Stack>

            <Box gridColumn={["auto", "auto", "span 7"]}>
              <FAQ />
            </Box>
          </SimpleGrid>
        </Container>
      </Box>
    </Box>
  );
}

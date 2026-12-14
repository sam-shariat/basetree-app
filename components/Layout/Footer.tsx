import {
  Box,
  Container,
  Flex,
  HStack,
  Link,
  SimpleGrid,
  Stack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { Logo, LinkIcon } from "components/logos";
import {
  FARCASTER_URL,
  GITHUB_URL,
  SOCIAL_TWITTER,
  TWITTER_URL,
  YOUTUBE_URL,
} from "core/utils/constants";

interface FooterProps {
  compact?: boolean;
}

const SOCIAL_ITEMS = [
  { label: "X (Twitter)", href: `${TWITTER_URL}${SOCIAL_TWITTER}`, icon: "twitter" },
  { label: "Farcaster", href: FARCASTER_URL, icon: "farcaster" },
  { label: "GitHub", href: GITHUB_URL, icon: "github" },
  { label: "YouTube", href: YOUTUBE_URL, icon: "youtube" },
];

const NAV_LINKS = [
  { label: "Explore", href: "/explore" },
  { label: "Claim", href: "/app" },
  { label: "Pricing", href: "/#pricing" },
  { label: "My Basenames", href: "/names" },
  { label: "Terms of Use", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
];

export default function Footer({ compact = false }: FooterProps) {
  if (compact) {
    return (
      <Flex
        w="100%"
        direction={["column", "row"]}
        justify="space-between"
        align={["flex-start", "center"]}
        gap={2.5}
      >
        <Text fontSize="xs" color="var(--bt-ink-muted)">
          BaseTree on Base
        </Text>
        <HStack spacing={3}>
          {SOCIAL_ITEMS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              isExternal
              aria-label={item.label}
              color="var(--bt-ink-muted)"
              _hover={{ color: "var(--bt-ink)" }}
            >
              <LinkIcon type={item.icon} size="18px" color="currentColor" />
            </Link>
          ))}
        </HStack>
      </Flex>
    );
  }

  return (
    <Box
      as="footer"
      w="100%"
      bg="var(--bt-bg)"
      borderTop="1px solid var(--bt-border)"
      py={[8, 10, 12]}
    >
      <Container maxW="1200px" px={[4, 6, 8]}>
        <Flex
          direction={["column", "column", "row"]}
          justify="space-between"
          align={["stretch", "stretch", "center"]}
          gap={[7, 8]}
        >
          {/* Brand */}
          <Stack spacing={2}>
            <Flex align="center" gap={2.5}>
              <Logo w="24px" h="24px" />
              <Text
                fontFamily="heading"
                fontWeight="700"
                fontSize="lg"
                letterSpacing="-0.03em"
                color="var(--bt-ink)"
              >
                BaseTree
              </Text>
            </Flex>
            <Text fontSize="sm" color="var(--bt-ink-muted)" maxW={["100%", "360px"]} lineHeight="1.55">
              On-chain AI profile studio for Base domains. Free to use — pay only Base network gas.
            </Text>
          </Stack>

          {/* Navigation + Socials (2-column grid on mobile, inline row on md+) */}
          <Flex
            direction={["column", "column", "row"]}
            align={["stretch", "stretch", "center"]}
            gap={[6, 6, 8]}
            pt={[5, 5, 0]}
            borderTop={["1px solid var(--bt-border)", "1px solid var(--bt-border)", "none"]}
          >
            <SimpleGrid
              columns={[2, 4, 4]}
              spacingX={[4, 6]}
              spacingY={3}
              display={["grid", "grid", "flex"]}
              alignItems="center"
              fontSize="sm"
              color="var(--bt-ink-muted)"
            >
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  as={NextLink}
                  href={item.href}
                  py={[1, 0]}
                  whiteSpace="nowrap"
                  _hover={{ color: "var(--bt-ink)" }}
                >
                  {item.label}
                </Link>
              ))}
            </SimpleGrid>

            <Wrap spacing={2.5} align="center">
              {SOCIAL_ITEMS.map((item) => (
                <WrapItem key={item.label}>
                  <Link
                    href={item.href}
                    isExternal
                    aria-label={item.label}
                    display="inline-flex"
                    alignItems="center"
                    justifyContent="center"
                    w={["40px", "36px"]}
                    h={["40px", "36px"]}
                    rounded="10px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border)"
                    color="var(--bt-ink-muted)"
                    transition="all 0.15s ease"
                    _hover={{
                      color: "var(--bt-ink)",
                      bg: "var(--bt-surface-2)",
                      transform: "translateY(-1px)",
                    }}
                  >
                    <LinkIcon type={item.icon} size="16px" color="currentColor" />
                  </Link>
                </WrapItem>
              ))}
            </Wrap>
          </Flex>
        </Flex>
      </Container>
    </Box>
  );
}

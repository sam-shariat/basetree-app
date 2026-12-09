import { useEffect, useState } from "react";
import {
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
import NextLink from "next/link";
import { motion } from "framer-motion";
import { RiArrowRightLine, RiExternalLinkLine } from "react-icons/ri";
import { main_addresses } from "core/utils/contractAddresses";
import { ipfsCheckedUrl } from "core/utils";
import { getBasenameText } from "core/lib/ens";
import AiAssistant from "components/Profile/AiAssistant";

interface LiveProfileSnapshot {
  name: string;
  display: string;
  avatar: string;
}

const PRESET_NAMES = ["basetree.base.eth", "jesse.base.eth", "0xsamy.base.eth"];

export default function HeroSection() {
  const [activeName, setActiveName] = useState("basetree.base.eth");
  const [searchInput, setSearchInput] = useState("");
  const [snapshot, setSnapshot] = useState<LiveProfileSnapshot>({
    name: "basetree.base.eth",
    display: "Basetree",
    avatar: "/logos/logo.png",
  });

  useEffect(() => {
    let cancelled = false;
    async function loadPreview(domain: string) {
      const resolver = main_addresses.PublicResolver as `0x${string}`;
      const [display, avatar] = await Promise.all([
        getBasenameText(domain, "display", resolver),
        getBasenameText(domain, "avatar", resolver),
      ]);
      if (cancelled) return;
      setSnapshot({
        name: domain,
        display: display || domain.replace(/\.base\.eth$/i, ""),
        avatar: avatar ? ipfsCheckedUrl(avatar) : "/logos/logo.png",
      });
    }
    loadPreview(activeName);
    return () => {
      cancelled = true;
    };
  }, [activeName]);

  const handleLoadCustomName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim().toLowerCase();
    if (!cleaned) return;
    const normalized = cleaned.includes(".") ? cleaned : `${cleaned}.base.eth`;
    setActiveName(normalized);
    setSearchInput("");
  };

  return (
    <Box
      as="section"
      w="100%"
      bg="var(--bt-bg)"
      borderBottom="1px solid var(--bt-border)"
      pt={[10, 12, 16]}
      pb={[12, 16, 20]}
      position="relative"
      overflow="hidden"
    >
      {/* Subtle top-right Base Blue radial illumination */}
      <Box
        pointerEvents="none"
        position="absolute"
        top="-160px"
        right="-120px"
        w="520px"
        h="520px"
        rounded="full"
        bg="radial-gradient(circle, rgba(0, 82, 255, 0.14) 0%, rgba(8, 11, 16, 0) 70%)"
      />

      <Container maxW="1200px" px={[4, 6, 8]} position="relative">
        <SimpleGrid
          columns={[1, 1, 1, 12]}
          spacing={[10, 10, 12, 10]}
          alignItems="center"
        >
          {/* Left Editorial Column */}
          <Stack
            gridColumn={["span 1", "span 1", "span 1", "span 6"]}
            spacing={6}
            as={motion.div}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 } as any}
          >
            <Text
              fontFamily="mono"
              fontSize="12px"
              fontWeight="600"
              letterSpacing="0.09em"
              textTransform="uppercase"
              color="#60A5FA"
            >
              On-Chain AI Agents for Basenames
            </Text>

            <Heading
              as="h1"
              fontFamily="heading"
              fontSize={["38px", "48px", "56px"]}
              fontWeight="700"
              lineHeight="1.05"
              letterSpacing="-0.035em"
              color="var(--bt-ink)"
            >
              Your .base.eth name, now a live AI agent.
            </Heading>

            <Text
              fontSize={["16px", "17.5px"]}
              lineHeight="1.6"
              color="var(--bt-ink-muted)"
              maxW="520px"
            >
              Every Basename on BaseTree comes with an interactive agent
              grounded in Base L2Resolver records, live transactions, multichain
              balances, web search, custom{" "}
              <Box as="span" fontFamily="mono" color="var(--bt-ink)">
                /skills
              </Box>
              , and inline USDC checkout.
            </Text>

            {/* Primary Actions */}
            <HStack spacing={3} flexWrap="wrap" pt={1}>
              <Button
                as={NextLink}
                href="/names"
                h="46px"
                px={6}
                rounded="11px"
                bg="var(--bt-accent)"
                color="#FFFFFF"
                fontWeight="600"
                fontSize="15px"
                rightIcon={<RiArrowRightLine size={18} />}
                _hover={{
                  bg: "var(--bt-accent-hover)",
                  transform: "translateY(-1px)",
                }}
              >
                Configure My Agent
              </Button>
              <Button
                as={NextLink}
                href="/app"
                h="46px"
                px={5}
                rounded="11px"
                bg="var(--bt-surface)"
                color="var(--bt-ink)"
                border="1px solid var(--bt-border-strong)"
                fontWeight="600"
                fontSize="15px"
                _hover={{ bg: "var(--bt-surface-2)" }}
              >
                Claim .base.eth
              </Button>
            </HStack>

            {/* Try Any Basename Switcher */}
            <Stack spacing={2.5} pt={2}>
              <Text
                fontFamily="mono"
                fontSize="11px"
                textTransform="uppercase"
                letterSpacing="0.08em"
                color="var(--bt-ink-muted)"
              >
                Inspect &amp; chat with any live Basename
              </Text>

              <Wrap spacing={2}>
                {PRESET_NAMES.map((preset) => {
                  const active = preset === activeName;
                  return (
                    <WrapItem key={preset}>
                      <Button
                        size="sm"
                        h="34px"
                        px={3}
                        rounded="9px"
                        fontFamily="mono"
                        fontSize="12.5px"
                        fontWeight={active ? "600" : "500"}
                        bg={
                          active
                            ? "rgba(0, 82, 255, 0.16)"
                            : "var(--bt-surface)"
                        }
                        color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                        border="1px solid"
                        borderColor={
                          active
                            ? "var(--bt-accent)"
                            : "var(--bt-border-strong)"
                        }
                        _hover={{ color: "var(--bt-ink)", borderColor: "var(--bt-accent)" }}
                        onClick={() => setActiveName(preset)}
                      >
                        {preset}
                      </Button>
                    </WrapItem>
                  );
                })}
              </Wrap>

              <Box as="form" onSubmit={handleLoadCustomName} maxW="420px">
                <HStack spacing={2}>
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.currentTarget.value)}
                    placeholder="Try any .base.eth name…"
                    h="40px"
                    rounded="10px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border-strong)"
                    fontFamily="mono"
                    fontSize="13px"
                    color="var(--bt-ink)"
                    _placeholder={{ color: "var(--bt-ink-muted)" }}
                    _focus={{
                      borderColor: "var(--bt-accent)",
                      boxShadow: "none",
                    }}
                  />
                  <Button
                    type="submit"
                    h="40px"
                    px={4}
                    rounded="10px"
                    bg="var(--bt-surface-2)"
                    color="var(--bt-ink)"
                    border="1px solid var(--bt-border-strong)"
                    fontSize="13px"
                    fontWeight="600"
                    _hover={{ borderColor: "var(--bt-accent)" }}
                  >
                    Load
                  </Button>
                </HStack>
              </Box>
            </Stack>
          </Stack>

          {/* Right Live Interactive Agent Console */}
          <Stack
            gridColumn={["span 1", "span 1", "span 1", "span 6"]}
            spacing={2.5}
            as={motion.div}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 } as any}
          >
            <Flex justify="space-between" align="center" px={1}>
              <HStack spacing={2}>
                <Box w="7px" h="7px" rounded="full" bg="#22C55E" />
                <Text
                  fontFamily="mono"
                  fontSize="11.5px"
                  color="var(--bt-ink-muted)"
                >
                  Live Base Mainnet Agent
                </Text>
              </HStack>
              <Button
                as={NextLink}
                href={`/${activeName}`}
                size="xs"
                variant="link"
                color="#60A5FA"
                fontFamily="mono"
                fontSize="11.5px"
                rightIcon={<RiExternalLinkLine size={12} />}
              >
                Open /{activeName}
              </Button>
            </Flex>

            <AiAssistant
              embedded
              overrideName={activeName}
              overrideDisplay={snapshot.display}
              overrideAvatar={snapshot.avatar}
              starterPromptsOverride={[
                `What has ${snapshot.display || activeName} been doing?`,
                `Swap ETH → pay 10 USDC on Base`,
                `Check if myname.base.eth is available`,
              ]}
            />
          </Stack>
        </SimpleGrid>
      </Container>
    </Box>
  );
}

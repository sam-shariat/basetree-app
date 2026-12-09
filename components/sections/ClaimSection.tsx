import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Container,
  Flex,
  Heading,
  HStack,
  Input,
  InputGroup,
  InputRightAddon,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { LinkIcon } from "components/logos";
import { mainViemClient } from "components/walletConnect";
import { main_addresses } from "core/utils/contractAddresses";
import { MAIN_TLD, MIN_NAME_LENGTH } from "core/utils/constants";
import { invalidUsernameMessage, isValidUsername } from "core/utils";

const AVAILABLE_ABI = [
  {
    name: "available",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "name", type: "string" }],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

export default function ClaimSection() {
  const [query, setQuery] = useState("");
  const [checkedName, setCheckedName] = useState("");
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [validationError, setValidationError] = useState("");

  const cleanLabel = query
    .trim()
    .toLowerCase()
    .replace(/\.base\.eth$/, "")
    .replace(/\.bst$/, "");

  const checkAvailability = async (label: string) => {
    if (!label) {
      setCheckedName("");
      setIsAvailable(null);
      setValidationError("");
      return;
    }

    if (!isValidUsername(label)) {
      setValidationError(invalidUsernameMessage(label));
      setCheckedName("");
      setIsAvailable(null);
      return;
    }

    setValidationError("");
    setIsChecking(true);
    try {
      const available = await mainViemClient.readContract({
        address: main_addresses.ETHRegistrarController as `0x${string}`,
        abi: AVAILABLE_ABI,
        functionName: "available",
        args: [label],
      });
      setCheckedName(label);
      setIsAvailable(Boolean(available));
    } catch {
      setValidationError("Could not verify availability right now. Try again.");
      setCheckedName("");
      setIsAvailable(null);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    if (!cleanLabel) {
      setCheckedName("");
      setIsAvailable(null);
      setValidationError("");
      return;
    }
    if (cleanLabel.length <= MIN_NAME_LENGTH) {
      setCheckedName("");
      setIsAvailable(null);
      setValidationError("");
      return;
    }
    const timer = setTimeout(() => {
      checkAvailability(cleanLabel);
    }, 550);
    return () => clearTimeout(timer);
  }, [cleanLabel]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    checkAvailability(cleanLabel);
  };

  return (
    <Box id="claim" w="100%" bg="var(--bt-bg)" py={[12, 16, 20]}>
      <Container maxW="760px" px={[4, 6, 8]}>
        <Stack spacing={8}>
          <Stack spacing={3}>
            <Box
              display="inline-flex"
              alignItems="center"
              gap={2}
              w="fit-content"
              px={3}
              py={1}
              rounded="full"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border-strong)"
              fontFamily="mono"
              fontSize="12px"
              color="var(--bt-ink-muted)"
            >
              <Box w="7px" h="7px" rounded="full" bg="var(--bt-accent)" />
              BASE MAINNET · .BASE.ETH
            </Box>
            <Heading
              as="h1"
              fontFamily="heading"
              fontSize={["32px", "42px"]}
              fontWeight="700"
              letterSpacing="-0.03em"
              color="var(--bt-ink)"
            >
              Check &amp; claim a Basename.
            </Heading>
            <Text fontSize="16px" color="var(--bt-ink-muted)" lineHeight="1.6">
              Search live availability on Base Mainnet. Already own a Basename?
              Open{" "}
              <Box
                as={NextLink}
                href="/names"
                color="var(--bt-accent-hover)"
                textDecoration="underline"
              >
                My Basenames
              </Box>{" "}
              to customize your BaseTree profile.
            </Text>
          </Stack>

          {/* Search box */}
          <Box
            as="form"
            onSubmit={handleSubmit}
            p={3}
            rounded="16px"
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border-strong)"
          >
            <Flex direction={["column", "row"]} gap={2.5}>
              <InputGroup size="lg" flex="1">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="yourname"
                  h="52px"
                  bg="var(--bt-bg)"
                  border="1px solid var(--bt-border)"
                  roundedLeft="10px"
                  fontFamily="mono"
                  fontSize="16px"
                  color="var(--bt-ink)"
                  _placeholder={{ color: "var(--bt-ink-muted)" }}
                  _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
                />
                <InputRightAddon
                  h="52px"
                  bg="var(--bt-surface-2)"
                  border="1px solid var(--bt-border)"
                  borderLeft="none"
                  roundedRight="10px"
                  fontFamily="mono"
                  fontSize="14px"
                  color="var(--bt-ink-muted)"
                >
                  .{MAIN_TLD}
                </InputRightAddon>
              </InputGroup>
              <Button
                type="submit"
                h="52px"
                px={7}
                rounded="10px"
                bg="var(--bt-accent)"
                color="#FFFFFF"
                fontWeight="600"
                fontSize="15px"
                isLoading={isChecking}
                _hover={{ bg: "var(--bt-accent-hover)" }}
              >
                Check
              </Button>
            </Flex>
            {validationError && (
              <Text fontSize="13px" color="var(--bt-err)" mt={2.5} px={1}>
                {validationError}
              </Text>
            )}
          </Box>

          {/* Live result */}
          {isChecking && (
            <Flex
              p={5}
              rounded="14px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              align="center"
              gap={3}
            >
              <Spinner size="sm" color="var(--bt-accent)" />
              <Text fontSize="15px" color="var(--bt-ink-muted)">
                Checking <Box as="span" fontFamily="mono" color="var(--bt-ink)">{cleanLabel}.{MAIN_TLD}</Box> on Base Mainnet…
              </Text>
            </Flex>
          )}

          {!isChecking && checkedName && isAvailable !== null && (
            <Flex
              p={5}
              rounded="14px"
              bg="var(--bt-surface)"
              border="1px solid"
              borderColor={
                isAvailable
                  ? "rgba(22, 163, 74, 0.45)"
                  : "var(--bt-border-strong)"
              }
              direction={["column", "row"]}
              align={["flex-start", "center"]}
              justify="space-between"
              gap={4}
            >
              <Stack spacing={1}>
                <HStack spacing={2.5}>
                  <Box
                    w="10px"
                    h="10px"
                    rounded="full"
                    bg={isAvailable ? "var(--bt-ok)" : "var(--bt-err)"}
                  />
                  <Text
                    fontFamily="mono"
                    fontSize="18px"
                    fontWeight="700"
                    color="var(--bt-ink)"
                  >
                    {checkedName}.{MAIN_TLD}
                  </Text>
                </HStack>
                <Text
                  fontSize="14px"
                  color={isAvailable ? "#4ADE80" : "var(--bt-ink-muted)"}
                >
                  {isAvailable
                    ? "Available to register on Base.org"
                    : "Already registered on Base Mainnet"}
                </Text>
              </Stack>

              {isAvailable ? (
                <Button
                  as="a"
                  href={`https://www.base.org/names?claim=${encodeURIComponent(
                    checkedName
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  h="44px"
                  px={5}
                  rounded="10px"
                  bg="var(--bt-accent)"
                  color="#FFFFFF"
                  fontWeight="600"
                  fontSize="14px"
                  rightIcon={<LinkIcon type="RiExternalLinkLine" size={16} />}
                  _hover={{ bg: "var(--bt-accent-hover)" }}
                >
                  Claim on Base.org
                </Button>
              ) : (
                <HStack spacing={2.5}>
                  <Button
                    as={NextLink}
                    href={`/${checkedName}.${MAIN_TLD}`}
                    h="42px"
                    px={4}
                    rounded="10px"
                    bg="var(--bt-surface-2)"
                    color="var(--bt-ink)"
                    border="1px solid var(--bt-border-strong)"
                    fontSize="14px"
                    fontWeight="600"
                    _hover={{ bg: "var(--bt-bg)" }}
                  >
                    View Profile
                  </Button>
                  <Button
                    as={NextLink}
                    href={`/name/${checkedName}.${MAIN_TLD}`}
                    h="42px"
                    px={4}
                    rounded="10px"
                    bg="var(--bt-accent)"
                    color="#FFFFFF"
                    fontSize="14px"
                    fontWeight="600"
                    _hover={{ bg: "var(--bt-accent-hover)" }}
                  >
                    Manage
                  </Button>
                </HStack>
              )}
            </Flex>
          )}

          {/* Compact guidance cards */}
          <SimpleGrid columns={[1, 3]} spacing={4} pt={2}>
            {[
              {
                title: "1. Register on Base",
                body: "Claim your .base.eth NFT directly through Coinbase's official Basenames registrar.",
              },
              {
                title: "2. Connect to BaseTree",
                body: "Open My Basenames to detect all domains your connected wallet owns or manages.",
              },
              {
                title: "3. Save on-chain",
                body: "Customize links, socials, and themes and commit them in one low-cost Base tx.",
              },
            ].map((item) => (
              <Stack
                key={item.title}
                p={4}
                spacing={1.5}
                rounded="12px"
                bg="var(--bt-surface)"
                border="1px solid var(--bt-border)"
              >
                <Text
                  fontFamily="heading"
                  fontWeight="600"
                  fontSize="15px"
                  color="var(--bt-ink)"
                >
                  {item.title}
                </Text>
                <Text fontSize="13.5px" color="var(--bt-ink-muted)" lineHeight="1.5">
                  {item.body}
                </Text>
              </Stack>
            ))}
          </SimpleGrid>
        </Stack>
      </Container>
    </Box>
  );
}

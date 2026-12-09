import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Container,
  Flex,
  Heading,
  Input,
  InputGroup,
  InputRightAddon,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import NextLink from "next/link";
import RegisterBasenameCard from "components/claiming/RegisterBasenameCard";
import {
  MIN_BASENAME_LENGTH,
  normalizeBasenameLabel,
  type BasenameAvailabilityResult,
} from "core/lib/basenames/registrar";
import { MAIN_TLD } from "core/utils/constants";

export default function ClaimSection() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [checkedResult, setCheckedResult] =
    useState<BasenameAvailabilityResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [validationError, setValidationError] = useState("");

  // Support deep links like /app?claim=myname
  useEffect(() => {
    const param = router.query.claim;
    if (typeof param === "string" && param.trim() && !query) {
      setQuery(param.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.query.claim]);

  const normalized = normalizeBasenameLabel(query);
  const cleanLabel = normalized.label;

  const checkAvailability = async (rawInput: string) => {
    const norm = normalizeBasenameLabel(rawInput);
    if (!rawInput.trim()) {
      setCheckedResult(null);
      setValidationError("");
      return;
    }
    if (!norm.ok) {
      setValidationError(norm.error || "Invalid Basename label.");
      setCheckedResult(null);
      return;
    }

    setValidationError("");
    setIsChecking(true);
    try {
      const res = await fetch(
        `/api/basenames/check?name=${encodeURIComponent(norm.label)}&years=1`
      );
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setValidationError(
          data?.error || "Could not verify availability right now. Try again."
        );
        setCheckedResult(null);
      } else {
        setCheckedResult(data as BasenameAvailabilityResult);
      }
    } catch {
      setValidationError("Could not verify availability right now. Try again.");
      setCheckedResult(null);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    if (!query.trim()) {
      setCheckedResult(null);
      setValidationError("");
      return;
    }
    if (!normalized.ok || cleanLabel.length < MIN_BASENAME_LENGTH) {
      setCheckedResult(null);
      if (cleanLabel.length >= MIN_BASENAME_LENGTH && normalized.error) {
        setValidationError(normalized.error);
      } else {
        setValidationError("");
      }
      return;
    }
    const timer = setTimeout(() => {
      checkAvailability(cleanLabel);
    }, 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    checkAvailability(query);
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
              BASE MAINNET · .BASE.ETH · 0% FEE
            </Box>
            <Heading
              as="h1"
              fontFamily="heading"
              fontSize={["32px", "42px"]}
              fontWeight="700"
              letterSpacing="-0.03em"
              color="var(--bt-ink)"
            >
              Claim your Basename &amp; AI agent.
            </Heading>
            <Text fontSize="16px" color="var(--bt-ink-muted)" lineHeight="1.6">
              Register directly on Base Mainnet through the official Basenames
              registrar at exact protocol cost (0% BaseTree markup). Already own
              one? Open{" "}
              <Box
                as={NextLink}
                href="/names"
                color="var(--bt-accent-hover)"
                textDecoration="underline"
              >
                My Basenames
              </Box>{" "}
              to customize your Studio.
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

          {/* Live checking indicator */}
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
                Checking availability &amp; live ETH price for{" "}
                <Box as="span" fontFamily="mono" color="var(--bt-ink)">
                  {cleanLabel}.{MAIN_TLD}
                </Box>
                …
              </Text>
            </Flex>
          )}

          {/* Native In-App Registration Card */}
          {!isChecking && checkedResult && (
            <RegisterBasenameCard
              key={checkedResult.label}
              label={checkedResult.label}
              initialData={checkedResult}
            />
          )}

          {/* Compact guidance cards */}
          <SimpleGrid columns={[1, 3]} spacing={4} pt={2}>
            {[
              {
                title: "1. Mint natively on Base",
                body: "Calls Coinbase's official UpgradeableRegistrarController directly from your wallet at exact Base protocol cost (0% fee).",
              },
              {
                title: "2. Instant AI Agent",
                body: "Every newly minted Basename immediately gets an interactive BaseTree agent, A2A card, MCP endpoint, and llms.txt.",
              },
              {
                title: "3. Customize in Studio",
                body: "Land directly in BaseTree Studio after confirmation to add links, socials, receiving wallets, and custom /skills.",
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
                <Text
                  fontSize="13.5px"
                  color="var(--bt-ink-muted)"
                  lineHeight="1.5"
                >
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

import React, { useMemo } from "react";
import {
  Box,
  Flex,
  HStack,
  IconButton,
  Input,
  InputGroup,
  InputRightElement,
  Stack,
  Text,
  Tooltip,
  useToast,
} from "@chakra-ui/react";
import { RiCloseLine, RiFileCopyLine } from "react-icons/ri";
import { useAtom } from "jotai";
import { walletsArrayAtom } from "core/atoms";
import {
  isValidBitcoinAddress,
  isValidEvmAddress,
  isValidSolanaAddress,
  walletsObjectToReceivingMap,
} from "core/lib/wallets";
import { ChainLogo, TokenLogo } from "components/TokenLogo";
import { ObjectItem } from "types";

interface Props {
  defaultEvmAddress?: string;
}

export default function ManageReceivingWallets({ defaultEvmAddress }: Props) {
  const toast = useToast();
  const [walletsArray, setWalletsArray] = useAtom(walletsArrayAtom);

  const map = useMemo(
    () => walletsObjectToReceivingMap(walletsArray),
    [walletsArray]
  );

  const updateWallet = (key: "evm" | "solana" | "bitcoin", nextVal: string) => {
    const trimmed = nextVal.trim();
    const aliases: Record<string, string[]> = {
      evm: ["evm", "eth", "ethereum", "base"],
      solana: ["solana", "sol"],
      bitcoin: ["bitcoin", "btc"],
    };
    const removeSet = new Set(aliases[key]);
    const filtered = walletsArray.filter(
      (item) => !removeSet.has(String(item.key || "").toLowerCase())
    );
    const updated: ObjectItem[] = trimmed
      ? [...filtered, { key, value: trimmed }]
      : filtered;
    setWalletsArray(updated);
  };

  const copyAddr = (val: string, label: string) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).catch(() => {});
    toast({ status: "success", title: `Copied ${label}`, duration: 1800 });
  };

  const evmVal = map.evm || "";
  const solVal = map.solana || "";
  const btcVal = map.bitcoin || "";

  const evmInvalid = Boolean(evmVal && !isValidEvmAddress(evmVal));
  const solInvalid = Boolean(solVal && !isValidSolanaAddress(solVal));
  const btcInvalid = Boolean(btcVal && !isValidBitcoinAddress(btcVal));

  const rows: Array<{
    key: "evm" | "solana" | "bitcoin";
    title: string;
    subtitle: string;
    placeholder: string;
    value: string;
    invalid: boolean;
    invalidLabel: string;
    validLabel: string;
    fallbackHint?: string;
    logo: React.ReactNode;
  }> = [
    {
      key: "evm",
      title: "Base & EVM",
      subtitle: "USDC, USDT, ETH & any ERC-20 across Base, Eth, Arb, OP, Polygon",
      placeholder: defaultEvmAddress || "0x...",
      value: evmVal,
      invalid: evmInvalid,
      invalidLabel: "Invalid 0x address",
      validLabel: "Valid EVM",
      fallbackHint: !evmVal && defaultEvmAddress ? "Defaults to Basename owner" : undefined,
      logo: (
        <HStack spacing={-1.5}>
          <Box rounded="full" p="1px" bg="var(--bt-surface)" zIndex={2}>
            <ChainLogo chain="base" size={22} />
          </Box>
          <Box rounded="full" p="1px" bg="var(--bt-surface)" zIndex={1}>
            <ChainLogo chain="ethereum" size={20} />
          </Box>
        </HStack>
      ),
    },
    {
      key: "solana",
      title: "Solana",
      subtitle: "SOL, USDC, USDT & any SPL token via Solana Pay",
      placeholder: "e.g. 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
      value: solVal,
      invalid: solInvalid,
      invalidLabel: "Invalid Base58 address",
      validLabel: "Valid Solana",
      logo: <ChainLogo chain="solana" size={22} />,
    },
    {
      key: "bitcoin",
      title: "Bitcoin",
      subtitle: "Native BTC via BIP-21 QR checkout",
      placeholder: "bc1q... or 1... or 3...",
      value: btcVal,
      invalid: btcInvalid,
      invalidLabel: "Invalid BTC address",
      validLabel: "Valid Bitcoin",
      logo: <TokenLogo sym="BTC" size={22} />,
    },
  ];

  return (
    <Box
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
      w="100%"
    >
      <Stack spacing={4}>
        <Flex align="center" justify="space-between" flexWrap="wrap" gap={2}>
          <Stack spacing={0.5}>
            <Text
              fontFamily="mono"
              fontSize="11px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              Multichain Receiving Wallets
            </Text>
            <Text fontSize="12.5px" color="var(--bt-ink-muted)">
              Used by Pay/Donate blocks and AI Checkout for EVM, Solana SPL, and Bitcoin payments.
            </Text>
          </Stack>
          <Box
            px={2.5}
            py={0.5}
            rounded="full"
            bg="rgba(0, 82, 255, 0.14)"
            border="1px solid rgba(0, 82, 255, 0.35)"
            fontFamily="mono"
            fontSize="11px"
            color="#78A6FF"
          >
            xyz.basetree.wallets
          </Box>
        </Flex>

        <Stack spacing={3}>
          {rows.map((row) => (
            <Box
              key={row.key}
              p={3.5}
              rounded="12px"
              bg="var(--bt-bg)"
              border="1px solid"
              borderColor={row.invalid ? "red.400" : "var(--bt-border)"}
            >
              <Stack spacing={2.5}>
                <Flex justify="space-between" align="center" gap={2}>
                  <HStack spacing={2.5} minW={0}>
                    <Box flexShrink={0}>{row.logo}</Box>
                    <Stack spacing={0} minW={0}>
                      <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
                        {row.title}
                      </Text>
                      <Text fontSize="11.5px" color="var(--bt-ink-muted)" noOfLines={1}>
                        {row.subtitle}
                      </Text>
                    </Stack>
                  </HStack>

                  {row.invalid ? (
                    <Text fontFamily="mono" fontSize="11px" color="red.400" flexShrink={0}>
                      {row.invalidLabel}
                    </Text>
                  ) : row.value ? (
                    <Text fontFamily="mono" fontSize="11px" color="#4ADE80" flexShrink={0}>
                      {row.validLabel}
                    </Text>
                  ) : row.fallbackHint ? (
                    <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)" flexShrink={0}>
                      {row.fallbackHint}
                    </Text>
                  ) : null}
                </Flex>

                <InputGroup size="md">
                  <Input
                    value={row.value}
                    onChange={(e) => updateWallet(row.key, e.target.value)}
                    placeholder={row.placeholder}
                    h="40px"
                    pr={row.value ? "68px" : "12px"}
                    rounded="9px"
                    bg="var(--bt-surface)"
                    border="1px solid var(--bt-border)"
                    color="var(--bt-ink)"
                    fontFamily="mono"
                    fontSize="12.5px"
                    _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
                  />
                  {row.value && (
                    <InputRightElement width="64px" h="40px" pr={1}>
                      <HStack spacing={0.5}>
                        <Tooltip label="Copy" hasArrow>
                          <IconButton
                            aria-label={`Copy ${row.title} address`}
                            size="xs"
                            variant="ghost"
                            color="var(--bt-ink-muted)"
                            _hover={{ color: "var(--bt-ink)" }}
                            icon={<RiFileCopyLine size={14} />}
                            onClick={() => copyAddr(row.value, `${row.title} address`)}
                          />
                        </Tooltip>
                        <Tooltip label="Clear" hasArrow>
                          <IconButton
                            aria-label={`Clear ${row.title} address`}
                            size="xs"
                            variant="ghost"
                            color="var(--bt-ink-muted)"
                            _hover={{ color: "red.400" }}
                            icon={<RiCloseLine size={15} />}
                            onClick={() => updateWallet(row.key, "")}
                          />
                        </Tooltip>
                      </HStack>
                    </InputRightElement>
                  )}
                </InputGroup>
              </Stack>
            </Box>
          ))}
        </Stack>
      </Stack>
    </Box>
  );
}

import { friendlyActivityDate } from "core/lib/ai/activityPolicy";
import React, { useState } from "react";
import NextLink from "next/link";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Image,
  SimpleGrid,
  Stack,
  Text,
  Wrap,
  WrapItem,
  useToast,
} from "@chakra-ui/react";
import {
  RiArrowDownLine,
  RiArrowUpLine,
  RiExternalLinkLine,
  RiFileCopyLine,
} from "react-icons/ri";
import type { ToolCardPayload } from "core/lib/ai/tools/types";
import { truncAddress } from "core/utils";
import { LinkIcon } from "components/logos";
import { ChainLogo, TokenLogo } from "components/TokenLogo";
import RegisterBasenameCard from "components/claiming/RegisterBasenameCard";
import PaymentModalContent from "./PaymentModalContent";
import SwapToPayPanel from "./SwapToPayPanel";
import X402UnlockCard, { type X402UnlockCardData } from "./X402UnlockCard";
import DealBriefCard from "./DealBriefCard";

interface Props {
  card: ToolCardPayload;
  onX402Unlock?: (txHash: string, card: X402UnlockCardData) => void;
}

function formatShortDate(ts: number) { return friendlyActivityDate(ts); }

function formatUsd(val: number): string {
  const abs = Math.abs(val);
  const formatted =
    abs >= 1_000_000_000
      ? `$${(abs / 1_000_000_000).toFixed(2)}B`
      : abs >= 1_000_000
      ? `$${(abs / 1_000_000).toFixed(2)}M`
      : abs.toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
          minimumFractionDigits: abs < 1 && abs > 0 ? 4 : 2,
          maximumFractionDigits: abs < 1 && abs > 0 ? 4 : 2,
        });
  return val < 0 ? `-${formatted}` : formatted;
}

function safeHost(url?: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export default function ChatBlockCard({ card, onX402Unlock }: Props) {
  const toast = useToast();
  const [activityTab, setActivityTab] = useState<"onchain" | "social" | "github" | null>(
    null
  );

  if (card.kind === "payment") {
    const badgeLabel = card.token
      ? `${card.token}${card.chainKey ? ` · ${card.chainKey.toUpperCase()}` : ""}`
      : "USDC Default";
    return (
      <Box
        w="100%"
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
      >
        <Flex justify="space-between" align="center" mb={3}>
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Multichain Checkout
          </Text>
          <Badge
            px={2}
            py={0.5}
            rounded="full"
            bg="rgba(0, 82, 255, 0.16)"
            color="#78A6FF"
            fontFamily="mono"
            fontSize="10.5px"
            textTransform="none"
          >
            {badgeLabel}
          </Badge>
        </Flex>
        <PaymentModalContent
          mode="pay"
          recipient={card.recipient}
          recipientSolana={card.recipientSolana}
          recipientBitcoin={card.recipientBitcoin}
          recipientLabel={card.recipientLabel}
          successMessage={card.memo}
          style={{
            eth: card.recipient,
            solana: card.recipientSolana,
            btc: card.recipientBitcoin,
            defaultChainId: card.chainId,
            defaultChainKey: card.chainKey,
            defaultToken: card.token,
            defaultTokenAddress: card.tokenAddress,
            defaultTokenDecimals: card.tokenDecimals,
            defaultTokenIsNative: card.tokenIsNative,
            defaultAmount: card.amount,
          }}
        />
      </Box>
    );
  }

  if (card.kind === "swap_payment") {
    return (
      <Box
        w="100%"
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
      >
        <Flex justify="space-between" align="center" mb={3} gap={2}>
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.08em"
            color="var(--bt-ink-muted)"
          >
            Swap &amp; Pay · LI.FI
          </Text>
          <Badge
            px={2}
            py={0.5}
            rounded="full"
            bg="rgba(0, 82, 255, 0.16)"
            color="#78A6FF"
            fontFamily="mono"
            fontSize="10.5px"
            textTransform="none"
          >
            {card.fromToken} → {card.toToken}
          </Badge>
        </Flex>
        <SwapToPayPanel
          compact
          recipient={card.recipient}
          recipientLabel={card.recipientLabel}
          initialFromChain={card.fromChain}
          initialFromToken={{
            symbol: card.fromToken,
            name: card.fromToken,
            address: card.fromTokenAddress,
            decimals: card.fromTokenDecimals,
            isNative: card.fromTokenIsNative,
          }}
          initialToChain={card.toChain}
          initialToToken={{
            symbol: card.toToken,
            name: card.toToken,
            address: card.toTokenAddress,
            decimals: card.toTokenDecimals,
            isNative: card.toTokenIsNative,
          }}
          initialAmount={card.amount}
          amountMode={card.amountMode}
          memo={card.memo}
        />
      </Box>
    );
  }

  if (card.kind === "x402_unlock") {
    return <X402UnlockCard card={card} onUnlocked={onX402Unlock} />;
  }

  if (card.kind === "deal_brief") {
    return <DealBriefCard card={card} />;
  }

  if (card.kind === "basename_availability") {
    return (
      <Box w="100%">
        <RegisterBasenameCard
          compact
          label={card.label}
          initialData={{
            ok: true,
            label: card.label,
            fullName: card.fullName,
            available: card.available,
            years: card.years,
            durationSeconds: card.durationSeconds,
            priceWei: card.priceWei,
            priceEth: card.priceEth,
            priceUsd: card.priceUsd,
            ethUsdPrice: card.ethUsdPrice,
            feeMarkupBps: 0,
          }}
        />
      </Box>
    );
  }

  if (card.kind === "portfolio") {
    return (
      <Box
        w="100%"
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
        overflow="hidden"
      >
        {/* Top net-worth header */}
        <Flex
          px={4}
          py={3}
          justify="space-between"
          align="center"
          gap={3}
          borderBottom="1px solid var(--bt-border)"
        >
          <Stack spacing={0}>
            <Text
              fontFamily="mono"
              fontSize="10.5px"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="var(--bt-ink-muted)"
            >
              DeBank Portfolio · {card.chainsActive} chain
              {card.chainsActive === 1 ? "" : "s"}
            </Text>
            <Text
              fontFamily="heading"
              fontSize="22px"
              fontWeight="700"
              letterSpacing="-0.02em"
              color="var(--bt-ink)"
            >
              {formatUsd(card.totalNetUsd)}
            </Text>
          </Stack>

          <Stack spacing={1} align="flex-end">
            <Button
              as="a"
              href={`https://debank.com/profile/${card.address}`}
              target="_blank"
              rel="noopener noreferrer"
              size="xs"
              variant="link"
              color="#60A5FA"
              fontFamily="mono"
              fontSize="11px"
              rightIcon={<RiExternalLinkLine size={11} />}
            >
              DeBank
            </Button>
            <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
              Wallet {formatUsd(card.walletUsd)} · DeFi {formatUsd(card.defiUsd)}
            </Text>
          </Stack>
        </Flex>

        {/* Top Wallet Tokens */}
        {card.tokens.length > 0 && (
          <Box>
            <Text
              px={4}
              pt={2.5}
              pb={1}
              fontFamily="mono"
              fontSize="10.5px"
              textTransform="uppercase"
              letterSpacing="0.07em"
              color="var(--bt-ink-muted)"
            >
              Wallet Tokens
            </Text>
            <Stack spacing={0}>
              {card.tokens.slice(0, 6).map((tok, idx) => (
                <Flex
                  key={`${tok.symbol}-${tok.chainName}-${idx}`}
                  px={4}
                  py={2}
                  align="center"
                  justify="space-between"
                  borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
                >
                  <HStack spacing={2.5} minW={0}>
                    <TokenLogo
                      sym={tok.symbol}
                      size={24}
                      src={tok.logoUrl}
                      chainId={tok.chainName.toLowerCase()}
                      showChainBadge
                    />
                    <Stack spacing={0} minW={0}>
                      <Text
                        fontSize="13px"
                        fontWeight="600"
                        color="var(--bt-ink)"
                        noOfLines={1}
                      >
                        {tok.symbol}
                      </Text>
                      <Text
                        fontFamily="mono"
                        fontSize="11px"
                        color="var(--bt-ink-muted)"
                        noOfLines={1}
                      >
                        {tok.amount} · {tok.chainName}
                      </Text>
                    </Stack>
                  </HStack>
                  <Text
                    fontFamily="mono"
                    fontSize="13px"
                    fontWeight="600"
                    color="var(--bt-ink)"
                    flexShrink={0}
                  >
                    {formatUsd(tok.valueUsd)}
                  </Text>
                </Flex>
              ))}
            </Stack>
          </Box>
        )}

        {/* DeFi Protocols */}
        {card.defi.length > 0 && (
          <Box borderTop="1px solid var(--bt-border)">
            <Text
              px={4}
              pt={2.5}
              pb={1}
              fontFamily="mono"
              fontSize="10.5px"
              textTransform="uppercase"
              letterSpacing="0.07em"
              color="var(--bt-ink-muted)"
            >
              DeFi Protocols
            </Text>
            <Stack spacing={0}>
              {card.defi.slice(0, 5).map((pos, idx) => (
                <Flex
                  key={`${pos.protocol}-${pos.chainName}-${idx}`}
                  px={4}
                  py={2}
                  align="center"
                  justify="space-between"
                  borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
                >
                  <HStack spacing={2.5} minW={0}>
                    <ChainLogo chain={pos.chainName.toLowerCase()} size={20} />
                    <Stack spacing={0} minW={0}>
                      <Text
                        fontSize="13px"
                        fontWeight="600"
                        color="var(--bt-ink)"
                        noOfLines={1}
                      >
                        {pos.protocol}
                      </Text>
                      <Text
                        fontFamily="mono"
                        fontSize="11px"
                        color="var(--bt-ink-muted)"
                        noOfLines={1}
                      >
                        {pos.positionType} · {pos.tokensLabel} · {pos.chainName}
                      </Text>
                    </Stack>
                  </HStack>
                  <Text
                    fontFamily="mono"
                    fontSize="13px"
                    fontWeight="600"
                    color={pos.valueUsd < 0 ? "#F87171" : "var(--bt-ink)"}
                    flexShrink={0}
                  >
                    {formatUsd(pos.valueUsd)}
                  </Text>
                </Flex>
              ))}
            </Stack>
          </Box>
        )}

        {card.tokens.length === 0 && card.defi.length === 0 && (
          <Box px={4} py={3.5}>
            <Text fontSize="13px" color="var(--bt-ink-muted)">
              No wallet tokens or DeFi positions above $0.05 detected on DeBank
              for {truncAddress(card.address)}.
            </Text>
          </Box>
        )}
      </Box>
    );
  }

  if (card.kind === "token_price") {
    const positive = (card.change24h ?? 0) >= 0;
    return (
      <Box
        w="100%"
        p={4}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
      >
        <Flex justify="space-between" align="center" gap={3}>
          <HStack spacing={3} minW={0}>
            <TokenLogo sym={card.symbol} size={32} />
            <Stack spacing={0} minW={0}>
              <HStack spacing={2}>
                <Text
                  fontFamily="heading"
                  fontSize="16px"
                  fontWeight="700"
                  color="var(--bt-ink)"
                >
                  {card.symbol}
                </Text>
                <Text fontSize="13px" color="var(--bt-ink-muted)" noOfLines={1}>
                  {card.name}
                </Text>
              </HStack>
              <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
                Source: {card.source}
                {card.marketCapUsd ? ` · MCap ${formatUsd(card.marketCapUsd)}` : ""}
              </Text>
            </Stack>
          </HStack>

          <Stack spacing={0.5} align="flex-end">
            <Text
              fontFamily="mono"
              fontSize="18px"
              fontWeight="700"
              color="var(--bt-ink)"
            >
              {formatUsd(card.priceUsd)}
            </Text>
            {typeof card.change24h === "number" && (
              <Badge
                px={2}
                py={0.5}
                rounded="full"
                bg={
                  positive
                    ? "rgba(34, 197, 94, 0.14)"
                    : "rgba(239, 68, 68, 0.14)"
                }
                color={positive ? "#4ADE80" : "#F87171"}
                fontFamily="mono"
                fontSize="11px"
              >
                {positive ? "+" : ""}
                {card.change24h.toFixed(2)}% (24h)
              </Badge>
            )}
          </Stack>
        </Flex>
      </Box>
    );
  }

  if (card.kind === "transactions") {
    return (
      <Box
        w="100%"
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
        overflow="hidden"
      >
        <Flex
          px={3.5}
          py={2.5}
          justify="space-between"
          align="center"
          borderBottom="1px solid var(--bt-border)"
        >
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.07em"
            color="var(--bt-ink-muted)"
          >
            {card.chain} Transactions
          </Text>
          <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
            {truncAddress(card.address)}
          </Text>
        </Flex>

        {card.items.length === 0 ? (
          <Box px={3.5} py={4}>
            <Text fontSize="13px" color="var(--bt-ink-muted)">
              No recent transactions found on {card.chain}.
            </Text>
          </Box>
        ) : (
          <Stack spacing={0}>
            {card.items.slice(0, 6).map((tx, idx) => {
              const isIn = tx.direction === "in";
              return (
                <Flex
                  key={`${tx.hash}-${idx}`}
                  as="a"
                  href={tx.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  px={3.5}
                  py={2.5}
                  align="center"
                  justify="space-between"
                  gap={3}
                  borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
                  transition="background 0.14s ease"
                  _hover={{ bg: "var(--bt-surface-2)" }}
                >
                  <HStack spacing={2.5} minW={0}>
                    <Box
                      w="24px"
                      h="24px"
                      rounded="7px"
                      bg={
                        isIn
                          ? "rgba(34, 197, 94, 0.14)"
                          : "rgba(142, 155, 176, 0.14)"
                      }
                      color={isIn ? "#4ADE80" : "var(--bt-ink-muted)"}
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                      flexShrink={0}
                    >
                      {isIn ? (
                        <RiArrowDownLine size={14} />
                      ) : (
                        <RiArrowUpLine size={14} />
                      )}
                    </Box>
                    <Stack spacing={0} minW={0}>
                      <Text
                        fontSize="13px"
                        fontWeight="600"
                        color="var(--bt-ink)"
                        noOfLines={1}
                      >
                        {tx.method || (isIn ? "Received" : "Sent")}
                      </Text>
                      <Text
                        fontFamily="mono"
                        fontSize="11px"
                        color="var(--bt-ink-muted)"
                        noOfLines={1}
                      >
                        {truncAddress(tx.counterparty)} ·{" "}
                        {formatShortDate(tx.timestamp)}
                      </Text>
                    </Stack>
                  </HStack>

                  <HStack spacing={1.5} flexShrink={0}>
                    <Text
                      fontFamily="mono"
                      fontSize="12.5px"
                      fontWeight="600"
                      color={isIn ? "#4ADE80" : "var(--bt-ink)"}
                    >
                      {isIn ? "+" : "-"}
                      {tx.value} {tx.asset}
                    </Text>
                    <RiExternalLinkLine size={12} color="#8E9BB0" />
                  </HStack>
                </Flex>
              );
            })}
          </Stack>
        )}
      </Box>
    );
  }

  if (card.kind === "balances") {
    return (
      <Box
        w="100%"
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
        overflow="hidden"
      >
        <Flex
          px={3.5}
          py={2.5}
          justify="space-between"
          align="center"
          borderBottom="1px solid var(--bt-border)"
        >
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.07em"
            color="var(--bt-ink-muted)"
          >
            Multichain Balances
          </Text>
          <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
            {truncAddress(card.address)}
          </Text>
        </Flex>

        <Stack spacing={0}>
          {card.items.map((row, idx) => (
            <Flex
              key={row.chainId}
              px={3.5}
              py={2.5}
              align="center"
              justify="space-between"
              borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
            >
              <HStack spacing={2}>
                <Box
                  w="8px"
                  h="8px"
                  rounded="full"
                  bg={row.accentColor}
                  flexShrink={0}
                />
                <Text fontSize="13px" fontWeight="600" color="var(--bt-ink)">
                  {row.chainName}
                </Text>
              </HStack>
              <HStack spacing={4} fontFamily="mono" fontSize="12.5px">
                <Text color="var(--bt-ink)" fontWeight="600">
                  ${row.usdcBalance}{" "}
                  <Box as="span" color="var(--bt-ink-muted)" fontWeight="400">
                    USDC
                  </Box>
                </Text>
                <Text color="var(--bt-ink-muted)">
                  {row.nativeBalance} {row.nativeSymbol}
                </Text>
              </HStack>
            </Flex>
          ))}
        </Stack>
      </Box>
    );
  }

  if (card.kind === "nfts") {
    return (
      <Box
        w="100%"
        p={3.5}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
      >
        <Flex justify="space-between" align="center" mb={3}>
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.07em"
            color="var(--bt-ink-muted)"
          >
            {card.chain} NFTs &amp; Basenames
          </Text>
          <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
            {card.items.length} shown
          </Text>
        </Flex>

        {card.items.length === 0 ? (
          <Text fontSize="13px" color="var(--bt-ink-muted)">
            No NFTs found on {card.chain}.
          </Text>
        ) : (
          <SimpleGrid columns={[2, 3]} spacing={2.5}>
            {card.items.slice(0, 6).map((nft, idx) => (
              <Box
                key={`${nft.contractAddress}-${nft.tokenId}-${idx}`}
                as={nft.explorerUrl ? "a" : "div"}
                {...(nft.explorerUrl
                  ? {
                      href: nft.explorerUrl,
                      target: "_blank",
                      rel: "noopener noreferrer",
                    }
                  : {})}
                rounded="10px"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                overflow="hidden"
                transition="border-color 0.14s ease"
                _hover={{ borderColor: "var(--bt-accent)" }}
              >
                <Box h="92px" w="100%" bg="var(--bt-surface-2)" overflow="hidden">
                  {nft.imageUrl ? (
                    <Image
                      src={nft.imageUrl}
                      alt={nft.name}
                      w="100%"
                      h="100%"
                      objectFit="cover"
                      fallbackSrc="/logos/logo.png"
                    />
                  ) : (
                    <Flex
                      h="100%"
                      align="center"
                      justify="center"
                      fontFamily="mono"
                      fontSize="11px"
                      color="var(--bt-ink-muted)"
                    >
                      NFT
                    </Flex>
                  )}
                </Box>
                <Box p={2}>
                  <Text
                    fontSize="12px"
                    fontWeight="600"
                    color="var(--bt-ink)"
                    noOfLines={1}
                  >
                    {nft.name}
                  </Text>
                  <Text
                    fontSize="10.5px"
                    color="var(--bt-ink-muted)"
                    noOfLines={1}
                  >
                    {nft.collection}
                  </Text>
                </Box>
              </Box>
            ))}
          </SimpleGrid>
        )}
      </Box>
    );
  }

  if (card.kind === "links") {
    return (
      <Box
        w="100%"
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
        overflow="hidden"
      >
        <Flex
          px={4}
          py={2.5}
          justify="space-between"
          align="center"
          borderBottom="1px solid var(--bt-border)"
        >
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.07em"
            color="var(--bt-ink-muted)"
          >
            {card.domain} · Links &amp; Socials
          </Text>
          <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
            {card.links.length + card.socials.length} items
          </Text>
        </Flex>

        <Stack spacing={3.5} p={3.5}>
          {card.links.length > 0 && (
            <Stack spacing={1.5}>
              {card.links.slice(0, 6).map((lnk, idx) => {
                const host = safeHost(lnk.url);
                const clickable = Boolean(lnk.url);
                return (
                  <Flex
                    key={`${lnk.title}-${idx}`}
                    as={clickable ? "a" : "div"}
                    {...(clickable
                      ? {
                          href: lnk.url,
                          target: "_blank",
                          rel: "noopener noreferrer",
                        }
                      : {})}
                    px={3}
                    py={2.5}
                    rounded="10px"
                    bg="var(--bt-bg)"
                    border="1px solid var(--bt-border)"
                    align="center"
                    justify="space-between"
                    gap={3}
                    transition="all 0.14s ease"
                    _hover={
                      clickable
                        ? {
                            borderColor: "var(--bt-accent)",
                            bg: "var(--bt-surface-2)",
                          }
                        : undefined
                    }
                  >
                    <Stack spacing={0} minW={0}>
                      <Text
                        fontSize="13px"
                        fontWeight="600"
                        color="var(--bt-ink)"
                        noOfLines={1}
                      >
                        {lnk.title}
                      </Text>
                      {host && (
                        <Text
                          fontFamily="mono"
                          fontSize="11px"
                          color="var(--bt-ink-muted)"
                          noOfLines={1}
                        >
                          {host}
                        </Text>
                      )}
                    </Stack>
                    {clickable && (
                      <RiExternalLinkLine
                        size={14}
                        color="#8E9BB0"
                        style={{ flexShrink: 0 }}
                      />
                    )}
                  </Flex>
                );
              })}
            </Stack>
          )}

          {card.socials.length > 0 && (
            <Wrap spacing={2}>
              {card.socials.map((soc, idx) => {
                const hasUrl = Boolean(soc.url);
                const iconKey = soc.platform.toLowerCase();
                return (
                  <WrapItem key={`${soc.key || soc.platform}-${idx}`}>
                    {hasUrl ? (
                      <Button
                        as="a"
                        href={soc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="sm"
                        h="34px"
                        px={3}
                        rounded="9px"
                        bg="var(--bt-bg)"
                        color="var(--bt-ink)"
                        border="1px solid var(--bt-border-strong)"
                        fontSize="12px"
                        fontWeight="500"
                        gap={2}
                        _hover={{
                          borderColor: "var(--bt-accent)",
                          bg: "var(--bt-surface-2)",
                        }}
                      >
                        <LinkIcon type={iconKey} size={14} />
                        <Text>{soc.platform}</Text>
                        <Text
                          fontFamily="mono"
                          fontSize="11px"
                          color="var(--bt-ink-muted)"
                        >
                          {soc.value}
                        </Text>
                        <RiExternalLinkLine size={11} color="#8E9BB0" />
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        h="34px"
                        px={3}
                        rounded="9px"
                        bg="var(--bt-bg)"
                        color="var(--bt-ink)"
                        border="1px solid var(--bt-border-strong)"
                        fontSize="12px"
                        fontWeight="500"
                        gap={2}
                        _hover={{
                          borderColor: "var(--bt-accent)",
                          bg: "var(--bt-surface-2)",
                        }}
                        onClick={() => {
                          navigator.clipboard?.writeText(soc.value);
                          toast({
                            status: "success",
                            title: `Copied ${soc.platform} handle`,
                            duration: 2000,
                          });
                        }}
                      >
                        <LinkIcon type={iconKey} size={14} />
                        <Text>{soc.platform}</Text>
                        <Text
                          fontFamily="mono"
                          fontSize="11px"
                          color="var(--bt-ink-muted)"
                        >
                          {soc.value}
                        </Text>
                        <RiFileCopyLine size={11} color="#8E9BB0" />
                      </Button>
                    )}
                  </WrapItem>
                );
              })}
            </Wrap>
          )}
        </Stack>
      </Box>
    );
  }

  if (card.kind === "basename") {
    return (
      <Box
        w="100%"
        p={3.5}
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
      >
        <Flex align="center" justify="space-between" gap={3}>
          <HStack spacing={3} minW={0}>
            <Avatar
              src={card.avatar || "/logos/logo.png"}
              name={card.display || card.name}
              size="sm"
              bg="var(--bt-surface-2)"
              border="1px solid var(--bt-border-strong)"
            />
            <Stack spacing={0} minW={0}>
              <Text
                fontSize="14px"
                fontWeight="600"
                color="var(--bt-ink)"
                noOfLines={1}
              >
                {card.display || card.name}
              </Text>
              <Text
                fontFamily="mono"
                fontSize="11.5px"
                color="var(--bt-ink-muted)"
                noOfLines={1}
              >
                {card.name}
              </Text>
            </Stack>
          </HStack>

          <Button
            as={NextLink}
            href={`/${card.name}`}
            size="xs"
            h="30px"
            px={3}
            rounded="8px"
            bg="var(--bt-accent)"
            color="#FFFFFF"
            fontSize="12px"
            fontWeight="600"
            flexShrink={0}
            _hover={{ bg: "var(--bt-accent-hover)" }}
          >
            Open Profile
          </Button>
        </Flex>

        {card.bio && (
          <Text
            fontSize="13px"
            color="var(--bt-ink-muted)"
            mt={2.5}
            noOfLines={2}
          >
            {card.bio}
          </Text>
        )}

        <HStack
          spacing={3}
          mt={2.5}
          fontFamily="mono"
          fontSize="11px"
          color="var(--bt-ink-muted)"
        >
          {card.resolvedAddress && (
            <Text>{truncAddress(card.resolvedAddress)}</Text>
          )}
          <Text>{card.socialsCount} socials</Text>
          <Text>{card.linksCount} links</Text>
        </HStack>
      </Box>
    );
  }

  if (card.kind === "activity") {
    const activeTab = activityTab ?? (card.onchain.length ? 'onchain' : card.social.length ? 'social' : card.github.length ? 'github' : 'onchain');

    const tabs: Array<{
      key: "onchain" | "social" | "github";
      label: string;
      count: number;
    }> = [
      { key: "onchain", label: "On-Chain", count: card.onchain.length },
      { key: "social", label: "Social", count: card.social.length },
      { key: "github", label: "GitHub", count: card.github.length },
    ];

    return (
      <Box
        w="100%"
        rounded="14px"
        bg="var(--bt-surface)"
        border="1px solid var(--bt-border-strong)"
        overflow="hidden"
      >
        <Flex
          px={3.5}
          py={2.5}
          justify="space-between"
          align="center"
          gap={2}
          borderBottom="1px solid var(--bt-border)"
          flexWrap="wrap"
        >
          <Text
            fontFamily="mono"
            fontSize="11px"
            textTransform="uppercase"
            letterSpacing="0.07em"
            color="var(--bt-ink-muted)"
          >
            Recent activity
          </Text>
          <HStack spacing={1}>
            {tabs.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <Button
                  key={tab.key}
                  size="xs"
                  h="40px"
                  px={2.5}
                  rounded="full"
                  bg={selected ? "var(--bt-accent)" : "var(--bt-bg)"}
                  color={selected ? "#FFFFFF" : "var(--bt-ink-muted)"}
                  border="1px solid"
                  borderColor={selected ? "var(--bt-accent)" : "var(--bt-border)"}
                  fontSize="11px"
                  fontWeight="600"
                  onClick={() => setActivityTab(tab.key)}
                >
                  {tab.label} ({tab.count})
                </Button>
              );
            })}
          </HStack>
        </Flex>

        {card.freshness && (
          <Box px={3.5} py={3} borderBottom="1px solid var(--bt-border)">
            <Text fontSize="12px" color="var(--bt-ink-muted)">
              Past {card.freshness.days} days · Checked {friendlyActivityDate(card.freshness.checkedAt)}
            </Text>
            {activeTab === "onchain" && card.freshness.address && (
              <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)" mt={1} title={card.freshness.address}>
                Wallet {truncAddress(card.freshness.address)} · {card.chainsScanned.length} chains checked
              </Text>
            )}
          </Box>
        )}

        {activeTab === "onchain" && (
          <Stack spacing={0}>
            {card.onchain.length === 0 ? (
              <Box px={3.5} py={4}>
                <Text fontSize="13px" color="var(--bt-ink-muted)">
                  No verified recent transactions to show. Check source availability below.
                </Text>
              </Box>
            ) : (
              card.onchain.slice(0, 6).map((tx, idx) => {
                const isIn = tx.direction === "in";
                return (
                  <Flex
                    key={`act-tx-${tx.hash}-${idx}`}
                    as="a"
                    href={tx.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    px={3.5}
                    py={2.5}
                    align="center"
                    justify="space-between"
                    gap={3}
                    borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
                    _hover={{ bg: "var(--bt-surface-2)" }}
                  >
                    <HStack spacing={2.5} minW={0}>
                      <TokenLogo
                        sym={tx.asset}
                        size={22}
                        chainId={tx.chainName?.toLowerCase()}
                        showChainBadge={Boolean(tx.chainName)}
                      />
                      <Stack spacing={0} minW={0}>
                        <HStack spacing={1.5}>
                          <Text fontSize="12.5px" fontWeight="600" color="var(--bt-ink)" noOfLines={1}>
                            {tx.method || "Transaction"}
                          </Text>
                          {tx.chainName && (
                            <Badge
                              px={1.5}
                              py={0}
                              rounded="sm"
                              bg="var(--bt-bg)"
                              color="var(--bt-ink-muted)"
                              fontFamily="mono"
                              fontSize="9.5px"
                              textTransform="none"
                            >
                              {tx.chainName}
                            </Badge>
                          )}
                        </HStack>
                        <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)" noOfLines={1}>
                          {formatShortDate(tx.timestamp)} · {truncAddress(tx.counterparty || tx.hash)}
                        </Text>
                      </Stack>
                    </HStack>
                    <Text
                      fontFamily="mono"
                      fontSize="12px"
                      fontWeight="600"
                      color={isIn ? "#4ADE80" : "var(--bt-ink)"}
                      flexShrink={0}
                    >
                      {isIn ? "+" : "-"}
                      {tx.value} {tx.asset}
                    </Text>
                  </Flex>
                );
              })
            )}
          </Stack>
        )}

        {activeTab === "social" && (
          <Stack spacing={0}>
            {card.freshness?.socialFallback && card.social.length > 0 && (
              <Box
                px={3.5}
                py={2}
                bg="rgba(0, 82, 255, 0.08)"
                borderBottom="1px solid var(--bt-border)"
              >
                <Text fontSize="11.5px" color="#93B8FF">
                  No posts in past {card.freshness.days} days
                  {card.freshness.socialFallbackSources?.length
                    ? ` (${card.freshness.socialFallbackSources.join(", ")})`
                    : ""} — showing latest {Math.min(card.social.length, 10)} verified posts.
                </Text>
              </Box>
            )}
            {card.social.length === 0 ? (
              <Box px={3.5} py={4}>
                <Text fontSize="13px" color="var(--bt-ink-muted)">
                  {card.xHandle || card.farcasterHandle
                    ? "No public posts could be fetched right now."
                    : "No X or Farcaster handle is configured on this Basename."}
                </Text>
              </Box>
            ) : (
              card.social.slice(0, 10).map((post, idx) => (
                <Flex
                  key={`act-soc-${idx}`}
                  as="a"
                  href={post.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  px={3.5}
                  py={2.5}
                  direction="column"
                  gap={1}
                  borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
                  _hover={{ bg: "var(--bt-surface-2)" }}
                >
                  <Flex align="center" justify="space-between" gap={2}>
                    <HStack spacing={2}>
                      <Badge
                        px={1.5}
                        py={0.5}
                        rounded="sm"
                        bg={
                          post.platform === "farcaster"
                            ? "rgba(133, 93, 205, 0.2)"
                            : "rgba(255, 255, 255, 0.08)"
                        }
                        color={post.platform === "farcaster" ? "#C4B5FD" : "var(--bt-ink)"}
                        fontFamily="mono"
                        fontSize="10px"
                        textTransform="uppercase"
                      >
                        {post.platform}
                      </Badge>
                      <Text fontFamily="mono" fontSize="11px" color="var(--bt-ink-muted)">
                        {post.author}
                      </Text>
                    </HStack>
                    {post.date && (
                      <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)">
                        {friendlyActivityDate(post.date)}
                      </Text>
                    )}
                  </Flex>
                  <Text fontSize="12.5px" color="var(--bt-ink)" noOfLines={3} lineHeight={1.45}>
                    {post.text}
                  </Text>
                </Flex>
              ))
            )}
          </Stack>
        )}

        {activeTab === "github" && (
          <Stack spacing={0}>
            {card.github.length === 0 ? (
              <Box px={3.5} py={4}>
                <Text fontSize="13px" color="var(--bt-ink-muted)">
                  {card.githubHandle
                    ? `No recent public GitHub events found for @${card.githubHandle}.`
                    : "No GitHub handle is configured on this Basename."}
                </Text>
              </Box>
            ) : (
              card.github.slice(0, 6).map((ev, idx) => (
                <Flex
                  key={`act-gh-${idx}`}
                  as="a"
                  href={ev.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  px={3.5}
                  py={2.5}
                  align="center"
                  justify="space-between"
                  gap={3}
                  borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
                  _hover={{ bg: "var(--bt-surface-2)" }}
                >
                  <Stack spacing={0.5} minW={0}>
                    <HStack spacing={1.5}>
                      <Badge
                        px={1.5}
                        py={0}
                        rounded="sm"
                        bg="rgba(255, 255, 255, 0.08)"
                        color="var(--bt-ink)"
                        fontFamily="mono"
                        fontSize="9.5px"
                        textTransform="none"
                      >
                        {ev.type}
                      </Badge>
                      <Text fontFamily="mono" fontSize="11.5px" fontWeight="600" color="#78A6FF" noOfLines={1}>
                        {ev.repo}
                      </Text>
                    </HStack>
                    <Text fontSize="12.5px" color="var(--bt-ink-muted)" noOfLines={2}>
                      {ev.summary}
                    </Text>
                  </Stack>
                  {ev.date && (
                    <Text fontFamily="mono" fontSize="10.5px" color="var(--bt-ink-muted)" flexShrink={0}>
                      {friendlyActivityDate(ev.date)}
                    </Text>
                  )}
                </Flex>
              ))
            )}
          </Stack>
        )}
        {card.freshness && (
          <Box px={3.5} py={3} borderTop="1px solid var(--bt-border)">
            <Text fontSize="11px" color="var(--bt-ink-muted)" lineHeight={1.7}>
              {card.freshness.coverage.map(source => `${source.source}: ${{ recent: 'updated', none: 'no recent results', unavailable: 'unavailable', not_connected: 'not connected' }[source.status]}`).join(' · ')}
            </Text>
            {card.freshness.chainsUnavailable.length > 0 && <Text fontSize="11px" color="var(--bt-ink-muted)" mt={1}>Couldn’t check {card.freshness.chainsUnavailable.join(', ')}.</Text>}
            <Text fontSize="11px" color="var(--bt-ink-muted)" mt={1}>Public results may be incomplete. Missing results don’t mean no activity.</Text>
          </Box>
        )}
      </Box>
    );
  }

  return null;
}

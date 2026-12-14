import React, { useEffect, useRef, useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Flex,
  IconButton,
  LinkBox,
  Menu,
  MenuButton,
  MenuList,
  Stack,
  Text,
  Tooltip,
  useClipboard,
  useMediaQuery,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { WalletModal } from "@coinbase/onchainkit/wallet";
import { useAccount, useBalance, useDisconnect, useSwitchChain } from "wagmi";
import { arbitrum, base, mainnet, optimism, polygon } from "wagmi/chains";
import { formatUnits } from "viem";
import { useAtom } from "jotai";
import {
  RiCheckDoubleFill,
  RiFileCopyLine,
  RiLogoutBoxRLine,
  RiShuffleLine,
} from "react-icons/ri";
import { LinkIcon } from "components/logos";
import {
  chainAtom,
  connectedAccountAtom,
  isConnectedAtom,
  primaryNameAtom,
} from "core/atoms";
import { AVATAR_API_URL, TLD } from "core/utils/constants";
import { ipfsCheckedUrl, truncAddress } from "core/utils";
import { mainViemClient, viemClient } from ".";
import { getName } from "@base-tree/js/public";
import ReverseRegistrarAbi from "@/abis/ReverseRegistrarAbi.json";
import PublicResolverAbi from "@/abis/PublicResolverAbi.json";
import { main_addresses, test_addresses } from "@/core/utils/contractAddresses";
import { getBasenameText } from "@/core/lib/ens";

interface Props {
  title?: string;
  style?: any;
  onConnect?: () => void;
}

export default function ConnectWalletButton({
  title = "Connect",
  style,
  onConnect,
}: Props) {
  const [notMobile] = useMediaQuery("(min-width: 800px)");
  const [small] = useMediaQuery("(min-width: 480px)");
  const [selectedChain] = useAtom(chainAtom);
  const isMainnet = !selectedChain || selectedChain.id === base.id;
  const addresses = isMainnet ? main_addresses : test_addresses;

  const {
    address,
    isConnected: wagmiConnected,
    isConnecting,
    isReconnecting,
    chain: activeChain,
  } = useAccount();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [showChainList, setShowChainList] = useState(false);

  const SWITCHABLE_CHAINS = [
    { id: base.id, name: "Base" },
    { id: mainnet.id, name: "Ethereum" },
    { id: arbitrum.id, name: "Arbitrum" },
    { id: optimism.id, name: "Optimism" },
    { id: polygon.id, name: "Polygon" },
  ];

  const { data: balanceData, isLoading: isBalanceLoading } = useBalance({
    address,
    chainId: activeChain?.id ?? base.id,
    query: { enabled: Boolean(address) },
  });

  const [, setIsConnected] = useAtom(isConnectedAtom);
  const [connectedAccount, setConnectedAccount] = useAtom(connectedAccountAtom);
  const [primaryName, setPrimaryName] = useAtom(primaryNameAtom);
  const [avatar, setAvatar] = useState("");
  const prevAddressRef = useRef<string | undefined>(undefined);

  const { onCopy, hasCopied } = useClipboard(String(address || connectedAccount || ""));

  // Sync wagmi connection state with Jotai atoms across the app (never clear while reconnecting)
  useEffect(() => {
    if (isConnecting || isReconnecting) return;
    if (wagmiConnected && address) {
      setIsConnected(true);
      setConnectedAccount(address);
      if (prevAddressRef.current && prevAddressRef.current !== address) {
        setPrimaryName("");
        setAvatar("");
      }
      if (!prevAddressRef.current && onConnect) {
        try {
          onConnect();
        } catch {
          // ignore callback errors
        }
      }
      prevAddressRef.current = address;
    } else {
      setIsConnected(false);
      setConnectedAccount("");
      setPrimaryName("");
      setAvatar("");
      prevAddressRef.current = undefined;
    }
  }, [
    wagmiConnected,
    isConnecting,
    isReconnecting,
    address,
    setIsConnected,
    setConnectedAccount,
    setPrimaryName,
    onConnect,
  ]);

  // Resolve primary Basename on Base Mainnet (or Sepolia)
  useEffect(() => {
    let cancelled = false;
    async function resolvePrimary() {
      if (!address) return;
      try {
        if (isMainnet) {
          const revNode = (await mainViemClient.readContract({
            address: main_addresses.ReverseRegistrar as `0x${string}`,
            abi: ReverseRegistrarAbi,
            functionName: "node",
            args: [address],
          })) as `0x${string}`;

          const resolvedName = (await mainViemClient.readContract({
            address: main_addresses.PublicResolver as `0x${string}`,
            abi: PublicResolverAbi,
            functionName: "name",
            args: [revNode],
          })) as string;

          if (!cancelled && resolvedName) {
            setPrimaryName(resolvedName.replace(".bst", ""));
          }
          return;
        }

        // @ts-ignore
        const _primary = await getName(viemClient, { address });
        if (!cancelled && _primary && _primary.match) {
          setPrimaryName(_primary.name.replace(".bst", ""));
        }
      } catch (e: any) {
        if (!cancelled) {
          console.warn("Unable to resolve primary Basename:", e?.message || e);
        }
      }
    }

    if (address && !primaryName) {
      resolvePrimary();
    }
    return () => {
      cancelled = true;
    };
  }, [address, isMainnet, primaryName, setPrimaryName]);

  // Resolve avatar for primary Basename
  useEffect(() => {
    let cancelled = false;
    async function getAvatar() {
      try {
        if (isMainnet) {
          const _avatar = await getBasenameText(
            primaryName,
            "avatar",
            addresses.PublicResolver as `0x${string}`
          );
          if (!cancelled) {
            setAvatar(_avatar ? ipfsCheckedUrl(_avatar) : "");
          }
        } else {
          if (!cancelled) {
            setAvatar(AVATAR_API_URL + primaryName + "." + TLD);
          }
        }
      } catch {
        if (!cancelled) setAvatar("");
      }
    }

    if (primaryName && primaryName.length > 5) {
      getAvatar();
    } else {
      setAvatar("");
    }
    return () => {
      cancelled = true;
    };
  }, [primaryName, isMainnet, addresses.PublicResolver]);

  const handleDisconnect = () => {
    disconnect();
    setConnectedAccount("");
    setIsConnected(false);
    setPrimaryName("");
    setAvatar("");
  };

  const formattedBalance =
    balanceData && !isBalanceLoading
      ? `${Number(formatUnits(balanceData.value, balanceData.decimals)).toFixed(4)} ${
          notMobile ? balanceData.symbol : ""
        }`
      : isBalanceLoading
      ? "Loading…"
      : "—";

  return (
    <Box
      w={
        style?.width
          ? style.width
          : title !== "Connect"
          ? ["100%", "100%", "fit-content"]
          : "fit-content"
      }
    >
      {wagmiConnected && address ? (
        <Menu>
          <MenuButton
            as={Button}
            aria-label={`Wallet ${address}`}
            size="md"
            h="44px"
            rounded="10px"
            w="auto"
            px={2.5}
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border-strong)"
            color="var(--bt-ink)"
            _hover={{ bg: "var(--bt-surface-2)" }}
            _active={{ bg: "var(--bt-surface-2)" }}
          >
            <Flex gap={2.5} align="center">
              {primaryName ? (
                <Avatar
                  display={!small ? "none" : "block"}
                  bgColor="var(--bt-accent)"
                  rounded="full"
                  src={avatar}
                  size="xs"
                />
              ) : (
                <Box
                  w="24px"
                  h="24px"
                  rounded="full"
                  bg="var(--bt-surface-2)"
                  display={!small ? "none" : "flex"}
                  alignItems="center"
                  justifyContent="center"
                >
                  <LinkIcon type="RiUserLine" size={14} color="#8E9BB0" />
                </Box>
              )}
              <Text
                maxW={!small ? "76px" : undefined}
                noOfLines={1}
                fontWeight="600"
                fontFamily="mono"
                textAlign="left"
                fontSize="13px"
                color="var(--bt-ink)"
                my="0 !important"
              >
                {primaryName
                  ? primaryName.length > (!small ? 10 : 18)
                    ? primaryName.slice(0, !small ? 10 : 18) + "..."
                    : primaryName
                  : !small ? `${address.slice(0, 4)}…${address.slice(-3)}` : truncAddress(address)}
              </Text>
            </Flex>
          </MenuButton>

          <MenuList
            width={300}
            mt={2}
            py={2}
            border="1px solid var(--bt-border-strong)"
            shadow="xl"
            position="relative"
            zIndex={1500}
            rounded="14px"
            bg="var(--bt-surface)"
          >
            <Flex px={4} py={3} alignItems="center" gap={2}>
              <Stack gap={0.5} flexGrow={1} minW={0}>
                <Text
                  fontWeight="600"
                  textAlign="left"
                  fontFamily="mono"
                  fontSize="13.5px"
                  color="var(--bt-ink)"
                  noOfLines={1}
                  my="0 !important"
                >
                  {primaryName || truncAddress(address)}
                </Text>
                <Text
                  fontWeight="500"
                  textAlign="left"
                  fontFamily="mono"
                  my="0 !important"
                  fontSize="12.5px"
                  color="var(--bt-ink-muted)"
                >
                  {formattedBalance}
                  {activeChain?.name ? ` · ${activeChain.name}` : ""}
                </Text>
              </Stack>

              <Tooltip
                borderRadius={6}
                label="Copy address"
                placement="bottom"
                hasArrow
              >
                <IconButton
                  onClick={onCopy}
                  variant="ghost"
                  size="sm"
                  color="var(--bt-ink-muted)"
                  _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                  aria-label="copy-wallet-address"
                >
                  {hasCopied ? (
                    <RiCheckDoubleFill size={18} />
                  ) : (
                    <RiFileCopyLine size={18} />
                  )}
                </IconButton>
              </Tooltip>
            </Flex>

            <Stack gap={2} px={4} pt={1} pb={2}>
              {primaryName && (
                <LinkBox>
                  <Button
                    as={NextLink}
                    href={`/name/${primaryName}`}
                    gap={2}
                    width="100%"
                    h="38px"
                    rounded="9px"
                    bg="var(--bt-bg)"
                    color="var(--bt-ink)"
                    border="1px solid var(--bt-border)"
                    fontSize="13.5px"
                    _hover={{ bg: "var(--bt-surface-2)" }}
                  >
                    <LinkIcon type="RiUserLine" size={18} />
                    Edit Primary Profile
                  </Button>
                </LinkBox>
              )}

              <LinkBox>
                <Button
                  as={NextLink}
                  href="/names"
                  gap={2}
                  width="100%"
                  h="38px"
                  rounded="9px"
                  bg="var(--bt-bg)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border)"
                  fontSize="13.5px"
                  _hover={{ bg: "var(--bt-surface-2)" }}
                >
                  <LinkIcon type="RiApps2Line" size={18} />
                  {isMainnet ? "My Basenames" : "My Pages"}
                </Button>
              </LinkBox>

              <Button
                onClick={() => setShowChainList((prev) => !prev)}
                gap={2}
                width="100%"
                h="38px"
                rounded="9px"
                bg="var(--bt-bg)"
                color="var(--bt-ink)"
                border="1px solid var(--bt-border)"
                fontSize="13.5px"
                _hover={{ bg: "var(--bt-surface-2)" }}
              >
                <RiShuffleLine size={16} />
                Switch Network ({activeChain?.name || "Base"})
              </Button>

              {showChainList && (
                <Flex gap={1.5} flexWrap="wrap" pt={0.5}>
                  {SWITCHABLE_CHAINS.map((c) => {
                    const active = activeChain?.id === c.id;
                    return (
                      <Button
                        key={c.id}
                        size="xs"
                        h="28px"
                        px={2.5}
                        rounded="full"
                        bg={active ? "var(--bt-accent)" : "var(--bt-bg)"}
                        color={active ? "#FFFFFF" : "var(--bt-ink-muted)"}
                        border="1px solid"
                        borderColor={active ? "var(--bt-accent)" : "var(--bt-border)"}
                        onClick={() => {
                          switchChain?.({ chainId: c.id });
                          setShowChainList(false);
                        }}
                      >
                        {c.name}
                      </Button>
                    );
                  })}
                </Flex>
              )}

              <Button
                onClick={handleDisconnect}
                gap={2}
                width="100%"
                h="38px"
                rounded="9px"
                bg="transparent"
                color="var(--bt-ink-muted)"
                border="1px solid var(--bt-border)"
                fontSize="13.5px"
                _hover={{
                  bg: "rgba(239, 68, 68, 0.12)",
                  color: "#F87171",
                  borderColor: "rgba(239, 68, 68, 0.35)",
                }}
              >
                <RiLogoutBoxRLine size={17} />
                Disconnect
              </Button>
            </Stack>
          </MenuList>
        </Menu>
      ) : (
        <>
          <Button
            rounded="10px"
            onClick={() => setIsWalletModalOpen(true)}
            bg="var(--bt-accent)"
            color="#FFFFFF"
            _hover={{ bg: "var(--bt-accent-hover)", transform: "translateY(-1px)" }}
            _active={{ transform: "translateY(0)" }}
            transition="all 0.15s ease"
            height="44px"
            px={[4, 5]}
            fontSize="14px"
            fontWeight="600"
            width={title !== "Connect" ? ["100%", "100%", "fit-content"] : "auto"}
            {...style}
          >
            {title}
          </Button>
          <WalletModal
            isOpen={isWalletModalOpen}
            onClose={() => setIsWalletModalOpen(false)}
          />
        </>
      )}
    </Box>
  );
}

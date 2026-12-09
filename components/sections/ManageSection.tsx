import React, { useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Center,
  Container,
  Flex,
  Heading,
  HStack,
  IconButton,
  Input,
  Link,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Select,
  Spinner,
  Stack,
  Text,
  Tooltip,
  useToast,
} from "@chakra-ui/react";
import { RiMoreFill, RiRestartLine } from "react-icons/ri";
import { MdOutlineVisibility } from "react-icons/md";
import { useAtom, useAtomValue } from "jotai";
import {
  chainAtom,
  connectedAccountAtom,
  isConnectedAtom,
  primaryNameAtom,
} from "core/atoms";
import { MAIN_TLD, ETHERSCAN_URLS } from "core/utils/constants";
import { ipfsCheckedUrl } from "core/utils";
import { truncAddress } from "core/utils/stringUtils";
import { LinkIcon } from "components/logos";
import {
  ConnectWalletButton,
  mainViemClient,
} from "components/walletConnect";
import { useAccount, useSwitchChain, useWriteContract } from "wagmi";
import { base } from "wagmi/chains";
import ReverseRegistrarAbi from "@/abis/ReverseRegistrarAbi.json";
import { BASE_BUILDER_DATA_SUFFIX } from "@/core/lib/builderCode";
import { main_addresses } from "@/core/utils/contractAddresses";
import { getBasenameText } from "@/core/lib/ens";

interface BasenameItem {
  name: string;
  avatar: string;
  tokenId: string;
  expireTimestamp: number;
  expireDate: string;
  manageUrl: string;
  profileUrl: string;
}

const BASENAMES_CONTRACT = main_addresses.BaseRegistrar;

export default function ManageSection() {
  const router = useRouter();
  const toast = useToast();
  const connectedAccount = useAtomValue(connectedAccountAtom);
  const isConnected = useAtomValue(isConnectedAtom);
  const [chain] = useAtom(chainAtom);
  const [primaryName, setPrimaryName] = useAtom(primaryNameAtom);

  const [isLoading, setIsLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [basenames, setBasenames] = useState<BasenameItem[]>([]);
  const [searchText, setSearchText] = useState("");
  const [order, setOrder] = useState<"expiryDate" | "name">("expiryDate");
  const [orderDir, setOrderDir] = useState<"desc" | "asc">("desc");
  const [directName, setDirectName] = useState("");
  const [settingPrimary, setSettingPrimary] = useState<string | null>(null);
  const { chainId: activeChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();

  const handleSetPrimaryName = async (domainName: string) => {
    try {
      setSettingPrimary(domainName);
      if (activeChainId !== base.id) {
        await switchChainAsync({ chainId: base.id });
      }
      toast({
        status: "loading",
        title: "Confirm in your wallet",
        description: `Setting ${domainName} as your primary Basename on Base`,
        duration: null,
        isClosable: true,
      });
      const txHash = await writeContractAsync({
        address: main_addresses.ReverseRegistrar as `0x${string}`,
        abi: ReverseRegistrarAbi,
        functionName: "setName",
        args: [domainName],
        chainId: base.id,
        dataSuffix: BASE_BUILDER_DATA_SUFFIX,
      });
      await mainViemClient.waitForTransactionReceipt({ hash: txHash });
      setPrimaryName(domainName);
      toast.closeAll();
      toast({
        status: "success",
        title: "Primary Basename updated",
        description: `${domainName} is now your primary name on Base.`,
        duration: 5000,
        isClosable: true,
      });
      loadBasenames();
    } catch (err: any) {
      console.error("Set primary name error:", err);
      toast.closeAll();
      toast({
        status: "error",
        title: "Could not set primary name",
        description: err?.shortMessage || err?.message || "Transaction rejected",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setSettingPrimary(null);
    }
  };

  const loadBasenames = async () => {
    if (!connectedAccount) {
      setBasenames([]);
      setIsLoading(false);
      setLoaded(false);
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch(
        `/api/basenames?owner=${encodeURIComponent(connectedAccount)}`,
        { method: "GET", headers: { accept: "application/json" } }
      );
      const data = await res.json();
      const nfts = data?.ownedNfts || [];

      const items: BasenameItem[] = await Promise.all(
        nfts
          .filter((nft: any) => Boolean(nft?.raw?.metadata?.name))
          .map(async (nft: any) => {
            const domainName = String(nft.raw.metadata.name).toLowerCase();
            const fallbackThumb =
              nft?.image?.thumbnailUrl || nft?.image?.cachedUrl || "";
            const ensAvatar = await getBasenameText(
              domainName,
              "avatar",
              main_addresses.PublicResolver as `0x${string}`
            );

            const expiresNum = Number(nft?.raw?.metadata?.nameExpires || 0);
            const expireDate = expiresNum
              ? new Date(expiresNum * 1000).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })
              : "Active";

            return {
              name: domainName,
              avatar: ensAvatar
                ? ipfsCheckedUrl(ensAvatar)
                : fallbackThumb || "/logos/logo.png",
              tokenId: String(nft.tokenId || ""),
              expireTimestamp: expiresNum,
              expireDate,
              manageUrl: `/name/${domainName}`,
              profileUrl: `/${domainName}`,
            };
          })
      );

      setBasenames(items);
      setLoaded(true);
    } catch (error) {
      console.error("Error loading Basenames:", error);
      toast({
        status: "error",
        title: "Could not load Basenames",
        description: "Check your Alchemy RPC key and network connection.",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isConnected && connectedAccount) {
      loadBasenames();
    } else {
      setBasenames([]);
      setLoaded(false);
      setIsLoading(false);
    }
  }, [isConnected, connectedAccount]);

  const filteredBasenames = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = q
      ? basenames.filter((item) => item.name.includes(q))
      : [...basenames];

    list.sort((a, b) => {
      let cmp = 0;
      if (order === "name") {
        cmp = a.name.localeCompare(b.name);
      } else {
        cmp = a.expireTimestamp - b.expireTimestamp;
      }
      return orderDir === "asc" ? cmp : -cmp;
    });

    return list;
  }, [basenames, searchText, order, orderDir]);

  const handleDirectOpen = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = directName.trim().toLowerCase();
    if (!cleaned) return;
    const target = cleaned.includes(".") ? cleaned : `${cleaned}.${MAIN_TLD}`;
    router.push(`/name/${target}`);
  };

  return (
    <Box w="100%" bg="var(--bt-bg)" py={[10, 12, 14]}>
      <Container maxW="1200px" px={[4, 6, 8]}>
        <Stack spacing={8}>
          {/* Page Header */}
          <Flex
            direction={["column", "row"]}
            justify="space-between"
            align={["flex-start", "center"]}
            gap={4}
          >
            <Stack spacing={1}>
              <HStack spacing={3}>
                <Heading
                  as="h1"
                  fontFamily="heading"
                  fontSize={["28px", "36px"]}
                  fontWeight="700"
                  letterSpacing="-0.03em"
                  color="var(--bt-ink)"
                >
                  My Basenames
                </Heading>
                {loaded && (
                  <Badge
                    px={2.5}
                    py={0.5}
                    rounded="full"
                    bg="var(--bt-surface-2)"
                    color="var(--bt-ink-muted)"
                    fontFamily="mono"
                    fontSize="12px"
                    textTransform="none"
                  >
                    {basenames.length}
                  </Badge>
                )}
              </HStack>
              <Text fontSize="15px" color="var(--bt-ink-muted)">
                {isConnected && connectedAccount
                  ? `Showing Basenames owned by ${truncAddress(connectedAccount)} on Base Mainnet.`
                  : "Connect your wallet to view and edit your BaseTree profiles."}
              </Text>
            </Stack>

            <Button
              as={NextLink}
              href="/app"
              h="42px"
              px={5}
              rounded="10px"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              fontWeight="600"
              fontSize="14px"
              leftIcon={<LinkIcon type="RiAddLine" size={18} />}
              _hover={{ bg: "var(--bt-accent-hover)" }}
            >
              Claim Basename
            </Button>
          </Flex>

          {/* Controls Bar */}
          {isConnected && (
            <Flex
              p={3.5}
              rounded="14px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              direction={["column", "column", "row"]}
              align={["stretch", "stretch", "center"]}
              justify="space-between"
              gap={3}
            >
              <Input
                placeholder="Filter your Basenames…"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                h="40px"
                maxW={["100%", "100%", "320px"]}
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                rounded="10px"
                fontSize="14px"
                color="var(--bt-ink)"
                _placeholder={{ color: "var(--bt-ink-muted)" }}
                _focus={{ borderColor: "var(--bt-accent)", boxShadow: "none" }}
              />

              <HStack spacing={2.5} flexWrap="wrap">
                <Select
                  value={order}
                  onChange={(e) =>
                    setOrder(e.currentTarget.value as "expiryDate" | "name")
                  }
                  h="40px"
                  w="150px"
                  bg="var(--bt-bg)"
                  border="1px solid var(--bt-border)"
                  rounded="10px"
                  fontSize="14px"
                  color="var(--bt-ink)"
                >
                  <option value="expiryDate" style={{ background: "#10151E" }}>
                    Expiry Date
                  </option>
                  <option value="name" style={{ background: "#10151E" }}>
                    Name
                  </option>
                </Select>

                <Tooltip
                  label={orderDir === "desc" ? "Sort descending" : "Sort ascending"}
                  hasArrow
                >
                  <IconButton
                    h="40px"
                    w="40px"
                    rounded="10px"
                    aria-label="Toggle sort order"
                    bg="var(--bt-bg)"
                    border="1px solid var(--bt-border)"
                    color="var(--bt-ink)"
                    _hover={{ bg: "var(--bt-surface-2)" }}
                    onClick={() =>
                      setOrderDir(orderDir === "desc" ? "asc" : "desc")
                    }
                    icon={
                      orderDir === "desc" ? (
                        <LinkIcon type="RiSortDesc" size={18} />
                      ) : (
                        <LinkIcon type="RiSortAsc" size={18} />
                      )
                    }
                  />
                </Tooltip>

                <Tooltip label="Refresh Basenames" hasArrow>
                  <IconButton
                    h="40px"
                    w="40px"
                    rounded="10px"
                    aria-label="Refresh Basenames"
                    bg="var(--bt-bg)"
                    border="1px solid var(--bt-border)"
                    color="var(--bt-ink)"
                    isLoading={isLoading}
                    _hover={{ bg: "var(--bt-surface-2)" }}
                    onClick={loadBasenames}
                    icon={<RiRestartLine size={18} />}
                  />
                </Tooltip>
              </HStack>
            </Flex>
          )}

          {/* Main Content */}
          {!isConnected ? (
            <Center
              py={16}
              px={6}
              rounded="16px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              flexDirection="column"
              gap={4}
              textAlign="center"
            >
              <Heading
                as="h2"
                fontFamily="heading"
                fontSize="22px"
                fontWeight="600"
                color="var(--bt-ink)"
              >
                Connect your wallet to manage Basenames
              </Heading>
              <Text fontSize="15px" color="var(--bt-ink-muted)" maxW="420px">
                Sign in with the wallet that owns or manages your `.base.eth`
                domains to edit profile records and links.
              </Text>
              <Box pt={1}>
                <ConnectWalletButton title="Connect Wallet" />
              </Box>
            </Center>
          ) : isLoading ? (
            <Center
              py={16}
              rounded="16px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              gap={3}
            >
              <Spinner size="md" color="var(--bt-accent)" />
              <Text fontSize="15px" color="var(--bt-ink-muted)">
                Loading your Basenames from Base Mainnet…
              </Text>
            </Center>
          ) : filteredBasenames.length > 0 ? (
            <Stack
              spacing={0}
              rounded="16px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              overflow="hidden"
            >
              {filteredBasenames.map((item, idx) => (
                <Flex
                  key={item.name}
                  px={[4, 6]}
                  py={4}
                  direction={["column", "row"]}
                  align={["flex-start", "center"]}
                  justify="space-between"
                  gap={4}
                  borderTop={idx === 0 ? "none" : "1px solid var(--bt-border)"}
                  transition="background 0.15s ease"
                  _hover={{ bg: "rgba(23, 31, 44, 0.55)" }}
                >
                  <HStack spacing={3.5} minW={0}>
                    <Avatar
                      src={item.avatar}
                      name={item.name}
                      size="md"
                      bg="var(--bt-surface-2)"
                      border="1px solid var(--bt-border-strong)"
                    />
                    <Stack spacing={0.5} minW={0}>
                      <HStack spacing={2}>
                        <Text
                          fontFamily="mono"
                          fontWeight="700"
                          fontSize={["15px", "17px"]}
                          color="var(--bt-ink)"
                          noOfLines={1}
                        >
                          {item.name}
                        </Text>
                        {primaryName === item.name && (
                          <Badge
                            px={2}
                            py={0.5}
                            rounded="full"
                            bg="rgba(0, 82, 255, 0.16)"
                            color="#78A6FF"
                            fontSize="11px"
                            textTransform="none"
                          >
                            Primary
                          </Badge>
                        )}
                      </HStack>
                      <Text fontSize="13px" color="var(--bt-ink-muted)">
                        Expires {item.expireDate}
                      </Text>
                    </Stack>
                  </HStack>

                  <HStack spacing={2} w={["100%", "auto"]} justify="flex-end">
                    <Button
                      as={NextLink}
                      href={item.manageUrl}
                      h="38px"
                      px={4}
                      rounded="9px"
                      bg="var(--bt-accent)"
                      color="#FFFFFF"
                      fontSize="13.5px"
                      fontWeight="600"
                      _hover={{ bg: "var(--bt-accent-hover)" }}
                    >
                      Edit Profile
                    </Button>
                    <Button
                      as={NextLink}
                      href={item.profileUrl}
                      h="38px"
                      px={3.5}
                      rounded="9px"
                      bg="var(--bt-bg)"
                      color="var(--bt-ink)"
                      border="1px solid var(--bt-border-strong)"
                      fontSize="13.5px"
                      fontWeight="500"
                      leftIcon={<MdOutlineVisibility size={16} />}
                      _hover={{ bg: "var(--bt-surface-2)" }}
                    >
                      View
                    </Button>

                    <Menu>
                      <MenuButton
                        as={IconButton}
                        h="38px"
                        w="38px"
                        rounded="9px"
                        aria-label={`More options for ${item.name}`}
                        bg="var(--bt-bg)"
                        border="1px solid var(--bt-border)"
                        color="var(--bt-ink-muted)"
                        _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                        icon={<RiMoreFill size={20} />}
                      />
                      <MenuList
                        bg="var(--bt-surface)"
                        border="1px solid var(--bt-border-strong)"
                        rounded="12px"
                        py={1.5}
                      >
                        {primaryName !== item.name && (
                          <MenuItem
                            bg="transparent"
                            color="var(--bt-ink)"
                            fontSize="14px"
                            _hover={{ bg: "var(--bt-surface-2)" }}
                            isDisabled={settingPrimary === item.name}
                            onClick={() => handleSetPrimaryName(item.name)}
                          >
                            {settingPrimary === item.name
                              ? "Setting Primary…"
                              : "Set as Primary Name"}
                          </MenuItem>
                        )}
                        <MenuItem
                          as={Link}
                          href={`${ETHERSCAN_URLS.base}${BASENAMES_CONTRACT}`}
                          isExternal
                          bg="transparent"
                          color="var(--bt-ink)"
                          fontSize="14px"
                          _hover={{ bg: "var(--bt-surface-2)" }}
                        >
                          View on BaseScan
                        </MenuItem>
                      </MenuList>
                    </Menu>
                  </HStack>
                </Flex>
              ))}
            </Stack>
          ) : (
            <Center
              py={14}
              px={6}
              rounded="16px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              flexDirection="column"
              gap={4}
              textAlign="center"
            >
              <Heading
                as="h2"
                fontFamily="heading"
                fontSize="20px"
                fontWeight="600"
                color="var(--bt-ink)"
              >
                {searchText
                  ? `No Basenames matching "${searchText}"`
                  : `No Basenames found on ${truncAddress(connectedAccount)}`}
              </Heading>
              <Text fontSize="14.5px" color="var(--bt-ink-muted)" maxW="460px">
                {searchText
                  ? "Try clearing your filter or claim a new Basename."
                  : "Register a .base.eth domain on Base, or open a Basename directly below if you are an approved manager."}
              </Text>
              <Button
                as={NextLink}
                href="/app"
                h="42px"
                px={5}
                rounded="10px"
                bg="var(--bt-accent)"
                color="#FFFFFF"
                fontWeight="600"
                fontSize="14px"
                _hover={{ bg: "var(--bt-accent-hover)" }}
              >
                Claim Your Basename
              </Button>
            </Center>
          )}

          {/* Direct manage by name (helpful for approved managers / delegated wallets) */}
          {isConnected && (
            <Flex
              as="form"
              onSubmit={handleDirectOpen}
              p={4}
              rounded="14px"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              direction={["column", "row"]}
              align={["stretch", "center"]}
              justify="space-between"
              gap={3}
            >
              <Stack spacing={0.5}>
                <Text fontSize="14px" fontWeight="600" color="var(--bt-ink)">
                  Open a Basename directly
                </Text>
                <Text fontSize="13px" color="var(--bt-ink-muted)">
                  Manage any `.base.eth` domain where your wallet is owner or approved manager.
                </Text>
              </Stack>
              <HStack spacing={2} minW={["100%", "340px"]}>
                <Input
                  value={directName}
                  onChange={(e) => setDirectName(e.target.value)}
                  placeholder="basetree.base.eth"
                  h="38px"
                  bg="var(--bt-bg)"
                  border="1px solid var(--bt-border)"
                  rounded="9px"
                  fontFamily="mono"
                  fontSize="13px"
                  color="var(--bt-ink)"
                />
                <Button
                  type="submit"
                  h="38px"
                  px={4}
                  rounded="9px"
                  bg="var(--bt-surface-2)"
                  color="var(--bt-ink)"
                  border="1px solid var(--bt-border-strong)"
                  fontSize="13px"
                  fontWeight="600"
                  _hover={{ bg: "var(--bt-accent)", borderColor: "var(--bt-accent)" }}
                >
                  Open
                </Button>
              </HStack>
            </Flex>
          )}
        </Stack>
      </Container>
    </Box>
  );
}

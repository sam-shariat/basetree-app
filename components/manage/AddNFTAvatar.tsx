import {
  useDisclosure,
  Button,
  Flex,
  useMediaQuery,
  useColorMode,
  Text,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  Drawer,
  SimpleGrid,
  Center,
  Box,
  Spinner,
  HStack,
  Image,
} from "@chakra-ui/react";
import React, { useEffect, useState } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  addLinkContentAtom,
  addLinkImageAtom,
  addLinkStylesAtom,
  addLinkTitleAtom,
  addLinkTypeAtom,
  addLinkUrlAtom,
  avatarAtom,
  avatarNftAtom,
  nftsNetworkAtom,
  nftSmallerViewAtom,
  nftTypeAtom,
  openAddLinkAtom,
  openAddNftAtom,
  connectedAccountAtom,
} from "core/atoms";
import { LinkIcon } from "components/logos";
import { MARKETPLACE_URLS, OPENSEA_URL } from "core/utils/constants";
import NetworkModal from "./NetworkModal";
import ReactPlayer from "react-player";
import { getMimeType } from "@/core/utils";

interface Props {
  defaultType: string;
}

export default function AddNFTAvatar({ defaultType }: Props) {
  const { colorMode } = useColorMode();
  const [notMobile] = useMediaQuery("(min-width: 800px)");
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [_open, _setOpen] = useAtom(openAddNftAtom);
  const [type, setType] = useAtom(nftTypeAtom);
  const _setAddLinkOpen = useSetAtom(openAddLinkAtom);
  const _setTitle = useSetAtom(addLinkTitleAtom);
  const _setType = useSetAtom(addLinkTypeAtom);
  const _setImage = useSetAtom(addLinkImageAtom);
  const _setUrl = useSetAtom(addLinkUrlAtom);
  const _setContent = useSetAtom(addLinkContentAtom);
  const _setStyles = useSetAtom(addLinkStylesAtom);
  const [listIsEmpty, setListIsEmpty] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [listView, setListView] = useAtom(nftSmallerViewAtom);
  const [isLoading, setIsLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [network, setNetwork] = useAtom(nftsNetworkAtom);
  const [currentNetwork, setCurrentNetwork] = useState(network);
  const [nftjsons, setNftJsons] = useState<any[] | undefined>(undefined);
  const [avatarNft, setAvatarNft] = useAtom(avatarNftAtom);
  const [collection, setCollection] = useState<string>("");

  const connectedAccount = useAtomValue(connectedAccountAtom);
  const [avatar, setAvatar] = useAtom(avatarAtom);

  useEffect(() => {
    if (_open) {
      onOpen();
    }
  }, [_open]);

  useEffect(() => {
    _setOpen(isOpen);
  }, [isOpen]);

  async function setAsAvatar(index: number) {
    if (!nftjsons) return;
    let nft = nftjsons[index];
    if (!nft) return;
    // if (nft.type === "contract") {
    //   setLoaded(false);
    //   setCollection(() => nft.address);
    //   loadNFTs(nft.address);
    //   return;
    // }
    let avatarURL = nft.image?.source;

    setAvatar(String(avatarURL));
    //setEditingAvatarFile(undefined);
    setAvatarNft(String(nft.address));
    onClose();
  }

  async function addAsLink(index: number) {
    if (!nftjsons) return;
    let nft = nftjsons[index];
    if (!nft) return;
    // if (nft.type === "contract") {
    //   setLoaded(false);
    //   setCollection(() => nft.address);
    //   loadNFTs(nft.address);
    //   return;
    // }
    let avatarURL = nft.image?.source;

    let _styleType;

    _setType("nft link");
    _setTitle(String(nft.name));
    _setImage(String(avatarURL));

    _setUrl(
      MARKETPLACE_URLS[nft.network] +
        String(nft.address) +
        "/" +
        String(nft.tokenId)
    );
    _setContent(
      JSON.stringify({
        address: String(nft.address) + "/" + String(nft.tokenId),
        metadata: nft.metadata,
      })
    );

    _setStyles({
      size: "md",
      network: nft.network,
      scanLink: false
    });
    _setAddLinkOpen(true);
    onClose();
  }

  const getApiUrl = (chain: string) => {
    return `/api/nfts?chain=${encodeURIComponent(chain)}&mode=owner&address=${encodeURIComponent(connectedAccount)}`;
  };

  const loadNFTs = async (_collection: string) => {
    if (!connectedAccount) {
      setNftJsons([]);
      setListIsEmpty(true);
      setIsLoading(false);
      return;
    }
    try {
      setNftJsons([]);
      setIsLoading(true);
      setListIsEmpty(false);
      setLoadError(null);

      const res = await fetch(getApiUrl(network || "base"));
      const response = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(response?.error || `Could not load NFTs (HTTP ${res.status}).`);
      }
      const _nfts: any[] = Array.isArray(response?.nfts) ? response.nfts : [];
      const mapped = _nfts
        .filter((nft: any) => nft?.name !== null)
        .map((nft: any) => ({
          name: nft.name,
          tokenId: nft.identifier,
          description: nft.description,
          address: nft.contract,
          network: network || "base",
          metadata: nft.metadata_url,
          image: {
            source: nft.display_image_url,
            mimetype: nft.content_type || getMimeType(nft.image_url),
          },
        }));

      setNftJsons(mapped);
      setListIsEmpty(mapped.length === 0);
      setLoaded(true);
      setIsLoading(false);
    } catch (error: any) {
      setLoadError(
        error?.message ||
          "Could not load NFTs from this wallet. Check your connection and try again."
      );
      setListIsEmpty(false);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    async function getNfts() {
      if (isOpen && !loaded) {
        loadNFTs(collection);
      }

      if (isOpen && network !== currentNetwork) {
        setCurrentNetwork(network);
        loadNFTs(collection);
      }
    }
    if (isOpen) {
      getNfts();
    }
  }, [isOpen, network, collection]);

  return (
    <>
      <Button
        colorScheme="gray"
        variant={"pop"}
        rounded={"xl"}
        onClick={() => {
          _setAddLinkOpen(false);
          setType(defaultType);
          _setOpen(true);
          onOpen();
        }}
      >
        {defaultType === "avatar" ? "Pick Avatar" : "Pick NFT"}
      </Button>
      <Drawer
        onClose={onClose}
        isOpen={_open}
        size={"full"}
        placement="bottom"
      >
        <DrawerOverlay />
        <DrawerContent
          bg="var(--bt-surface)"
          py={4}
        >
          <DrawerHeader
            gap={3}
            display={"flex"}
            flexDirection={notMobile ? "row" : "column"}
          >
            <HStack gap={2} flexGrow={1}>
              <Text flexGrow={1}>
                Pick {type === "avatar" ? "Avatar" : "NFT"}
              </Text>

              <Button
                aria-label="reload-nfts"
                onClick={() => loadNFTs(collection)}
                gap={2}
                variant={"pop"}
                rounded={"xl"}
              >
                {notMobile ? "Reload" : ""}{" "}
                <LinkIcon type="RiRestartLine" size={"24"} />
              </Button>
              {/* {notMobile && <NetworkModal />} */}
              <Button
                aria-label="close-nfts-modal"
                onClick={onClose}
                gap={2}
                variant={"pop"}
                rounded={"xl"}
              >
                <LinkIcon type="RiCloseLine" size={"24"} />
              </Button>
            </HStack>
          </DrawerHeader>
          <DrawerBody>
            {collection.length > 0 && (
              <Button
                mb={4}
                onClick={() => {
                  setCollection(() => "");
                  loadNFTs("");
                }}
                size={"lg"}
              >
                Back to Collections
              </Button>
            )}
            <SimpleGrid columns={[1, 2, 3, 3, 4]} gap={6}>
              {nftjsons?.map((nft, index) => (
                <Button
                  onClick={() =>
                    type === "avatar" ? setAsAvatar(index) : addAsLink(index)
                  }
                  key={"nft-" + index}
                  borderRadius={12}
                  h={"100%"}
                  w={"100%"}
                >
                  <Flex
                    width={"100%"}
                    key={"nft-div-" + index}
                    flexDirection={"column"}
                    gap={2}
                    p={4}
                    borderRadius={12}
                  >
                    <Flex justify={"space-between"} gap={2} align={"center"}>
                      {/* <Box opacity={0.5}>
                        <LinkIcon type={`No.${nft.tokenCount}`} size={"34px"}/>
                      </Box> */}
                      <Text
                        w={"100%"}
                        fontWeight="600"
                        fontSize={
                          listView
                            ? String(nft.name).length > 15
                              ? String(nft.name).length > 18
                                ? "xs"
                                : "sm"
                              : "md"
                            : "lg"
                        }
                      >
                        {listView
                          ? String(nft.name).length > 18
                            ? String(nft.name).slice(0, 18) + "..."
                            : String(nft.name)
                          : String(nft.name).length > 23
                          ? String(nft.name).slice(0, 23) + "..."
                          : String(nft.name)}
                      </Text>
                      <Box opacity={0.5}></Box>{" "}
                      <LinkIcon type={String(nft.network)} line size={"24"} />
                    </Flex>
                    <Flex
                      key={nft.name + " name" + index}
                      gap={2}
                      w={"100%"}
                      flexDirection={"column"}
                      justify={"center"}
                      align={"center"}
                    >
                      <Box p={4}>
                        {String(nft.image?.mimetype).includes("mp4") ? (
                          <Center>
                            <ReactPlayer
                              url={nft?.image?.source}
                              width={"100%"}
                              loop
                              muted
                              playing
                              height={230}
                            />
                          </Center>
                        ) : (
                          <Image
                            borderRadius={12}
                            width={"100%"}
                            height={"230px"}
                            transition={"ease"}
                            transitionDuration={"1000"}
                            alt={nft.name}
                            textAlign={"center"}
                            src={nft.image?.source}
                          />
                        )}
                      </Box>
                    </Flex>
                  </Flex>
                </Button>
              ))}
            </SimpleGrid>
            {isLoading && (
              <Center width={"100%"} height={200}>
                <Spinner size="lg" />
              </Center>
            )}

            {loadError && !isLoading && (
              <Center display="flex" flexDirection="column" gap={3} minH={200} textAlign="center" px={4}>
                <Text fontSize="md" fontWeight="600" color="var(--bt-ink)">
                  Couldn&apos;t load your NFTs
                </Text>
                <Text fontSize="sm" color="var(--bt-ink-muted)" maxW="420px">
                  {loadError}
                </Text>
                <Button
                  h="40px"
                  px={5}
                  rounded="10px"
                  bg="var(--bt-accent)"
                  color="#FFFFFF"
                  onClick={() => loadNFTs(collection)}
                >
                  Retry
                </Button>
              </Center>
            )}

            {listIsEmpty && !loadError && !isLoading && (
              <Center display="flex" flexDirection="column" gap={4} minH={200}>
                <Text fontSize="xl">Looks like You don't own any NFTs !?</Text>
              </Center>
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}

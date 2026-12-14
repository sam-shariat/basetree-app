import { decodePublishedRecord } from "core/lib/blocks/records";
import { trackStudioEvent } from "core/lib/studio/metrics";
import { createPublicationGate } from "core/lib/studio/publishGate";
import AssistantSetup from "components/studio/AssistantSetup";
import StarterContent from "components/studio/StarterContent";
import OnboardingWizard from "components/studio/OnboardingWizard";
import {
  shouldOpenFirstTimeWizard,
  wizardDismissedKey,
  WIZARD_FORCE_OPEN_FOR_TESTING,
} from "core/lib/studio/wizard";
import { decodeDraft, draftStorageKey } from "core/lib/studio/draft";
import ManageProBanner from "components/manage/ManageProBanner";
import { openProfileDetailsAtom } from "core/atoms";
import { pendingUploadsAtom } from "core/atoms";
import { readResolverText } from "core/lib/resolverText";
import { assertPublicationResolver, loadPublishedTextSnapshot, assertPublishedTextBaseline } from "core/lib/studio/publication";
import StudioDraftControls from "components/studio/StudioDraftControls";
import { blockContentKey, importBlocks, importLegacyBlocks, serializeBlocks, encodedJsonBytes, blockValidationErrors } from "core/lib/blocks/model";
import type { NextPage } from "next";
import Head from "next/head";
import React, { useEffect, useState, useRef } from "react";
import { RiInboxArchiveLine } from "react-icons/ri";
import {
  computeInboxNotificationDelta,
  getBrowserNotificationPermission,
  getInboxAlertsEnabled,
  getLastSeenInboxCount,
  setLastSeenInboxCount,
  showInboxBrowserNotification,
} from "core/lib/ai/inboxNotifications";
import { useRouter } from "next/router";
import {
  useMediaQuery,
  useColorMode,
  Button,
  Container,
  Heading,
  Text,
  Flex,
  Spinner,
  Center,
  Link,
  useToast,
  Box,
  LightMode,
  Stack,
  useClipboard,
  Tooltip,
  IconButton,
  ButtonGroup,
  HStack,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  DarkMode,
  Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerCloseButton, DrawerBody,
} from "@chakra-ui/react";
import { useTranslate } from "core/lib/hooks/use-translate";
import {
  beautifyUrl,
  detectCoinChanges,
  detectTextChanges,
  truncAddress,
} from "core/utils";
import axios from "axios";
import {
  ManageSocials,
  ManageLinks,
  EditAvatar,
  BioTextInput,
  TitleInput,
  ManageWallets,
  PreviewModal,
} from "components/manage";
import { useAtom, useAtomValue } from "jotai";
import {
  bioAtom,
  btcAtom,
  lightModeAtom,
  ethAtom,
  avatarAtom,
  nameAtom,
  jsonAtom,
  socialsArrayAtom,
  nftContractAtom,
  linksArrayAtom,
  useLineIconsAtom,
  titleAtom,
  subtitleAtom,
  horizontalSocialAtom,
  addressAtom,
  socialButtonsAtom,
  isConnectedAtom,
  bgColorAtom,
  connectedAccountAtom,
  ipfsGatewayAtom,
  walletsArrayAtom,
  jsonHashAtom,
  walletButtonsAtom,
  roundAtom,
  buttonBgColorAtom,
  variantAtom,
  fontAtom,
  tourStepAtom,
  nftJsonAtom,
  avatarShapeAtom,
  isStyledAtom,
  networkAtom,
  mobileViewAtom,
  targetAtom,
  showDomainAtom,
  headerModeAtom,
  linksAtom,
  avatarSizeAtom,
  headerColorAtom,
  chainAtom,
  skillsAtom,
  noticeAtom,
  passportAtom,
  showSkillsAtom,
  showScoreAtom,
  showAiChatAtom,
  aiConfigAtom,
  showOnChainScoreAtom,
  onchainScoreTypeAtom,
  showSocialProfilesAtom,
  scoreTypeAtom,
  inboxCountAtom,
  studioTabAtom,
} from "core/atoms";
import {
  SITE_DESCRIPTION,
  SITE_PROFILE_URL,
  SITE_TITLE,
  IPFS_URLS,
  BUTTON_BG_COLORS,
  BUTTON_ROUNDS,
  BUTTON_VARIANTS,
  BG_COLORS,
  FONTS,
  BG_IMAGES,
  getSocialTitle,
  isLink,
  TLD,
  SITE_URL,
  SITE_URL_SHORT,
  MAIN_TLD,
  DEFAULT_RECORDS,
  DEFAULT_SOCIAL_RECORDS,
  SOCIALS,
  DEFAULT_BASETREE_RECORDS,
  TALENT_PASSPORTS_API,
  PASSPORT_CREDENTIALS_API,
  updateSocialsFromPassport,
  DEFAULT_STYLES,
} from "core/utils/constants";

import NextLink from "next/link";

import {
  ConnectWalletButton,
  mainViemClient,
  sepoliaViemClient,
  viemClient,
} from "components/walletConnect";

import AddModal from "components/manage/AddModal";
import ShareButton from "components/manage/Share";
import Preview from "components/Profile/Preview";
import ProfileCompletion from "components/manage/ProfileCompletion";
import CropAvatar from "components/manage/CropAvatar";
import ManageSidebar from "components/manage/ManageSidebar";
import { LinkIcon } from "components/logos";
import StyleDrawer from "components/manage/StyleDrawer";
import ManageHeader from "components/manage/ManageHeader";
import { CustomLink, TalentPassport } from "types";
import { getNamesForAddress } from "@base-tree/js/subgraph";
import { generateRecordCallArray, namehash } from "@base-tree/js/utils";
import { useAccount, useSwitchChain, useWriteContract } from "wagmi";
import { base, baseSepolia } from "wagmi/chains";
import PublicResolverAbi from "@/abis/PublicResolverAbi.json";
import { BASE_BUILDER_DATA_SUFFIX } from "@/core/lib/builderCode";
import ManageSubnames from "components/manage/ManageSubnames";
import { DeviceFrameset } from "react-device-frameset";
import AccordionWrapper from "@/components/manage/AccordionWrapper";
import ManageStylesBox from "@/components/manage/ManageStylesBox";
import ManageLayoutBox from "@/components/manage/ManageLayoutBox";
import { main_addresses, test_addresses } from "@/core/utils/contractAddresses";
import { normalize } from "viem/ens";
import {
  getBasenameOwnership,
  getBasenameResolver,
  getBasenameText,
} from "@/core/lib/ens";
import { createPublicClient } from "viem";
import useUploadJsonFile from "@/core/lib/hooks/use-upload";
import ManageSkills from "@/components/manage/ManageSkills";
import ManageReceivingWallets from "@/components/manage/ManageReceivingWallets";
import StudioAiCopilot from "@/components/manage/StudioAiCopilot";
import AgentInsightsCard from "@/components/studio/AgentInsightsCard";
import { normalizeAiConfig, type BasenameAiConfig } from "@/core/lib/ai/config";
import {
  clearStoredReferrer,
  getStoredReferrer,
} from "@/core/lib/billing/referralClient";
import {
  parseReceivingWalletsRecord,
  serializeReceivingWallets,
  walletsObjectToReceivingMap,
} from "@/core/lib/wallets";

const ManagePage: NextPage = () => {
  const { t } = useTranslate();
  const [name, setName] = useAtom(nameAtom);
  const [bio, setBio] = useAtom(bioAtom);
  const [skills, setSkills] = useAtom(skillsAtom);
  const [notice, setNotice] = useAtom(noticeAtom);
  const [avatar, setAvatar] = useAtom(avatarAtom);
  const [lightMode, setLightMode] = useAtom(lightModeAtom);
  const [ipfsGateway, setIpfsGateway] = useAtom(ipfsGatewayAtom);
  const [retries, setRetries] = useState<number>(0);
  const [passport, setPassport] = useAtom(passportAtom);
  const isConnected = useAtomValue(isConnectedAtom);
  const network = useAtomValue(networkAtom);
  const connectedAccount = useAtomValue(connectedAccountAtom);
  const [chain, setChain] = useAtom(chainAtom);
  const [, setSocialsArray] = useAtom(socialsArrayAtom);
  const [, setWalletsArray] = useAtom(walletsArrayAtom);
  const [, setLinksArray] = useAtom(linksArrayAtom);
  const [, setLinksState] = useAtom(linksAtom);
  const [links] = useAtom(linksAtom);
  const socials = useAtomValue(socialsArrayAtom);
  const wallets = useAtomValue(walletsArrayAtom);
  const [lineIcons, setLineIcons] = useAtom(useLineIconsAtom);
  const [bgColor, setBgColor] = useAtom(bgColorAtom);
  const [round, setRound] = useAtom(roundAtom);
  const [buttonBgColor, setButtonBgColor] = useAtom(buttonBgColorAtom);
  const [variant, setVariant] = useAtom(variantAtom);
  const [font, setFont] = useAtom(fontAtom);
  const [notMobile] = useMediaQuery("(min-width: 992px)");
  const [notMobileH] = useMediaQuery("(min-height: 896px)");
  const [desktop] = useMediaQuery("(min-width: 1280px)");
  const [avatarShape, setAvatarShape] = useAtom(avatarShapeAtom);
  const [avatarSize, setAvatarSize] = useAtom(avatarSizeAtom);
  const [socialIcons, setSocialIcons] = useAtom(horizontalSocialAtom);
  const [showDomain, setShowDomain] = useAtom(showDomainAtom);
  const [showSkills, setShowSkills] = useAtom(showSkillsAtom);
  const [showScore, setShowScore] = useAtom(showScoreAtom);
  const [showOnChainScore, setShowOnChainScore] = useAtom(showOnChainScoreAtom);
  const [showAiChat, setShowAiChat] = useAtom(showAiChatAtom);
  const [aiConfig, setAiConfig] = useAtom(aiConfigAtom);
  const [onChainScoreType, setOnChainScoreType] = useAtom(onchainScoreTypeAtom);
  const [showSocialProfiles, setShowSocialProfiles] = useAtom(showSocialProfilesAtom);
  const [scoreType, setScoreType] = useAtom(scoreTypeAtom);
  const [headerMode, setHeaderMode] = useAtom(headerModeAtom);
  const [headerColor, setHeaderColor] = useAtom(headerColorAtom);
  const [socialButtons, setSocialButtons] = useAtom(socialButtonsAtom);
  const [walletButtons, setWalletButtons] = useAtom(walletButtonsAtom);
  const [socialRecords, setSocialRecords] = useState("");
  const [title, setTitle] = useAtom(titleAtom);
  const [subtitle, setSubtitle] = useAtom(subtitleAtom);
  const [json, setJson] = useAtom(jsonAtom);
  const [_nftJson, setNftJson] = useAtom(nftJsonAtom);
  const [error, setError] = useState("");
  const pendingUploads = useAtomValue(pendingUploadsAtom);
  const [profileDetailsOpen, setProfileDetailsOpen] = useAtom(openProfileDetailsAtom);
  const [studioTab, setStudioTab] = useAtom(studioTabAtom);
  const [dealDeskInboxCount, setDealDeskInboxCount] = useAtom(inboxCountAtom);
  const [inboxOpenKey, setInboxOpenKey] = useState(0);
  const [wizardOpen, setWizardOpen] = useState(false);
  const wizardAutoCheckedScope = useRef<string>("");
  const tabPanelsRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoaded, setIsLoaded] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const router = useRouter();
  const rawQueryName =
    router.isReady && router.query.name ? String(router.query.name) : "";
  const domainName = rawQueryName
    ? rawQueryName.toLowerCase().includes(`.${TLD}`) ||
      rawQueryName.toLowerCase().includes(`.${MAIN_TLD}`)
      ? normalize(rawQueryName.toLowerCase())
      : normalize(`${rawQueryName.toLowerCase()}.${MAIN_TLD}`)
    : "";

  const isMainnet = domainName.includes(MAIN_TLD);
  const addresses = isMainnet ? main_addresses : test_addresses;
  const toast = useToast();

  useEffect(() => {
    if (!domainName) return;
    let cancelled = false;
    const pollInbox = async () => {
      try {
        const res = await fetch(
          `/api/ai/deal-desk/destination?name=${encodeURIComponent(domainName)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !data) return;
        const nextCount = Number(data.inboxCount || 0);
        setDealDeskInboxCount(nextCount);

        const lastSeen = getLastSeenInboxCount(domainName);
        const decision = computeInboxNotificationDelta({
          currentCount: nextCount,
          lastSeenCount: lastSeen,
          alertsEnabled: getInboxAlertsEnabled(domainName),
          permission: getBrowserNotificationPermission(),
        });
        setLastSeenInboxCount(domainName, decision.nextSeenCount);
        if (decision.shouldNotify) {
          showInboxBrowserNotification({
            domainName,
            title: `New request for ${domainName}`,
            body: `You have ${decision.delta} new ${
              decision.delta === 1 ? "request" : "requests"
            } (${nextCount} total) in your Requests Inbox.`,
            onClick: () => {
              setStudioTab(2);
              setInboxOpenKey((k) => k + 1);
            },
          });
          toast({
            status: "info",
            title: `${decision.delta} new ${
              decision.delta === 1 ? "request" : "requests"
            } in Requests Inbox`,
            duration: 5000,
            isClosable: true,
          });
        }
      } catch {
        // non-fatal background poll
      }
    };

    pollInbox();
    const timer = setInterval(pollInbox, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [domainName, toast]);
  const [nftContract, setNftContract] = useAtom(nftContractAtom);
  const { colorMode } = useColorMode();
  const [mobileView, setMobileView] = useAtom(mobileViewAtom);
  const {
    address: accountAddress,
    chainId: activeChainId,
    isConnected: wagmiConnected,
    isConnecting: wagmiConnecting,
    isReconnecting: wagmiReconnecting,
  } = useAccount();
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => {
    setHasMounted(true);
  }, []);
  const effectiveAccount = accountAddress || connectedAccount;
  const currentScope = `${domainName}:${effectiveAccount.toLowerCase()}`;
  const publicationGate = useRef(createPublicationGate());
  const publishedResolver = useRef<string | null>(null);
  const publishedLegacyTexts = useRef(new Map<string, string>());
  const publishedTexts = useRef(new Map<string, string>());
  const activeScope = useRef(currentScope);
  activeScope.current = currentScope;
  const effectiveConnected = Boolean(
    (wagmiConnected && accountAddress) || (isConnected && connectedAccount)
  );
  const isWaitingForWallet =
    !hasMounted || wagmiConnecting || wagmiReconnecting;
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { onCopy, hasCopied } = useClipboard(
    typeof window !== "undefined"
      ? `${window.location.origin}/${name.replace(".bst", "")}`
      : `${SITE_URL}${name.replace(".bst", "")}`
  );

  const {
    isLoading: isUploading,
    data,
    hasError,
    uploadJsonFile,
  } = useUploadJsonFile();

  //const [horizontalWallet, setHorizontalWallet] = useAtom(horizontalWalletsAtom);

  const getJson = () => {
    let socialsObj: any = {};
    socials.map((social) => {
      socialsObj[social["key"]] = social["value"];
    });

    let walletsObj: any = {};
    wallets.map((wallet) => {
      walletsObj[wallet["key"]] = wallet["value"];
    });

    let styles: any = {
      lineIcons: lineIcons,
      lightMode: lightMode,
      bgColor: bgColor,
      avatarShape: avatarShape,
      avatarSize: avatarSize,
      socialIcons: socialIcons,
      walletButtons: walletButtons,
      socialButtons: socialButtons,
      buttonBgColor: buttonBgColor,
      showDomain: showDomain,
      showSkills: showSkills,
      showScore: showScore,
      scoreType: scoreType,
      showOnChainScore: showOnChainScore,
      showAiChat: showAiChat,
      onChainScoreType: onChainScoreType,
      socialProfiles: showSocialProfiles,
      headerMode: headerMode,
      headerColor: headerColor,
      round: round,
      variant: variant,
      font: font,
    };

    const data = {
      name: name,
      owner: effectiveAccount,
      title: title,
      subtitle: subtitle,
      avatar: avatar,
      bio: bio,
      links: serializeBlocks(importBlocks(links)),
      skills: skills,
      wallets: walletsObj,
      socials: socialsObj,
      styles: styles,
      aiConfig: aiConfig,
    };

    return data;
  };

  const unsavedCount = React.useMemo(() => {
    if (!json || isLoading) return 0;
    const draft = getJson();
    const { changedRecords } = detectTextChanges(json, draft);
    const { changedCoins, deletedCoins } = detectCoinChanges(
      json.wallets || {},
      draft.wallets || {}
    );
    const linksChanged =
      blockContentKey(json.links || []) !== blockContentKey(draft.links || []);
    const aiChanged =
      JSON.stringify(normalizeAiConfig(json.aiConfig)) !==
      JSON.stringify(normalizeAiConfig(draft.aiConfig));
    const walletsChanged =
      serializeReceivingWallets(walletsObjectToReceivingMap(json.wallets)) !==
      serializeReceivingWallets(walletsObjectToReceivingMap(draft.wallets));
    return (
      changedRecords.length +
      changedCoins.length +
      deletedCoins.length +
      (linksChanged ? 1 : 0) +
      (aiChanged ? 1 : 0) +
      (walletsChanged ? 1 : 0)
    );
  }, [
    json,
    isLoading,
    name,
    title,
    subtitle,
    avatar,
    bio,
    skills,
    links,
    socials,
    wallets,
    lineIcons,
    lightMode,
    bgColor,
    avatarShape,
    avatarSize,
    socialIcons,
    walletButtons,
    socialButtons,
    buttonBgColor,
    showDomain,
    showSkills,
    showScore,
    scoreType,
    showOnChainScore,
    showAiChat,
    aiConfig,
    onChainScoreType,
    showSocialProfiles,
    headerMode,
    headerColor,
    round,
    variant,
    font,
  ]);

  const restoreDraftProfile = (profile: any) => {
    if (!profile || profile.name !== domainName) return;
    const json = profile;
    const s = { ...DEFAULT_STYLES, ...(json.styles || {}) };
    setTitle(json.title || "");
    setSubtitle(json.subtitle || "");
    setBio(json.bio || "");
    setAvatar(json.avatar || "");
    setSkills(json.skills || "");
    setAvatarShape(s.avatarShape ?? "round");
    setAvatarSize(s.avatarSize ?? "md");
    setSocialIcons(s.socialIcons ?? true);
    setSocialButtons(s.socialButtons ?? false);
    setWalletButtons(s.walletButtons ?? true);
    setBgColor(s.bgColor ?? BG_COLORS[0].color);
    setLineIcons(s.lineIcons ?? false);
    setLightMode(s.lightMode ?? BG_COLORS[0].lightMode);
    setButtonBgColor(s.buttonBgColor ?? BUTTON_BG_COLORS[1]);
    setShowDomain(s.showDomain ?? true);
    setShowSkills(s.showSkills ?? true);
    setShowScore(s.showScore ?? true);
    setShowOnChainScore(s.showOnChainScore ?? true);
    setShowAiChat(s.showAiChat ?? true);
    setAiConfig(normalizeAiConfig(json.aiConfig));
    setOnChainScoreType(s.onChainScoreType ?? "modal");
    setScoreType(s.scoreType ?? "modal");
    setShowSocialProfiles(s.socialProfiles ?? true);
    setHeaderMode(s.headerMode ?? false);
    setHeaderColor(s.headerColor ?? "#ffffff11");
    setRound(s.round ?? BUTTON_ROUNDS[1]);
    setVariant(s.variant ?? BUTTON_VARIANTS[3]);
    setFont(s.font ?? FONTS[0]);
    const restoredLinks = Array.isArray(json.links) ? [...json.links] : [];
    setLinksState(restoredLinks);
    const restoredSocials = Object.entries(json.socials || {})
      .filter(([, val]) => Boolean(val))
      .map(([key, value]) => ({ key, value: String(value) }));
    setSocialsArray(restoredSocials);
    const restoredWallets = Object.entries(json.wallets || {})
      .filter(([, val]) => Boolean(val))
      .map(([key, value]) => ({ key, value: String(value) }));
    setWalletsArray(restoredWallets);
  };
  const discardChanges = () => {
    restoreDraftProfile(json);
    toast({ status: "info", title: "Changes discarded", description: "Restored the last published page.", duration: 2500 });
  };

  async function saveProfile() {
    const requestScope = currentScope;
    let acquired = false;
    try { await publicationGate.current.run(() => { acquired = true; return publishProfile(); }); }
    catch (error) {
      if (activeScope.current === requestScope) toast({ status: "warning", title: "Publication needs attention", description: error instanceof Error ? error.message : "Please try publishing again.", duration: 6000 });
    } finally {
      if (acquired && activeScope.current === requestScope) { setIsSaving(false); setIsConfirming(false); }
    }
  }

  async function publishProfile() {
    if (!accountAddress) {
      toast({
        status: "warning",
        title: "Wallet not connected",
        description: "Connect your wallet before saving changes on-chain.",
        duration: 4000,
        isClosable: true,
      });
      return;
    }

    if (pendingUploads > 0) { toast({ title: "Wait for your uploads to finish", status: "info" }); return; }
    const blockErrors = blockValidationErrors(links);
    if (blockErrors.length) {
      toast({ status: "warning", title: "Check your content before publishing", description: blockErrors[0], duration: 6000 });
      return;
    }
    setIsSaving(true);
    toast({
      status: "loading",
      title: "Preparing on-chain update",
      description: "Checking changed records for " + domainName,
      duration: null,
      isClosable: true,
    });

    const publishingScope = currentScope;
    const expectedTextBaseline = new Map(publishedTexts.current);
    const expectedResolver = publishedResolver.current;
    const expectedLegacyBaseline = new Map(publishedLegacyTexts.current);
    const newProfileData = getJson();
    const currentProfileData = json;

    const { changedRecords, deletedRecords } = detectTextChanges(
      currentProfileData,
      newProfileData
    );

    const { changedCoins, deletedCoins } = detectCoinChanges(
      currentProfileData.wallets,
      newProfileData.wallets
    );

    const aiConfigChanged =
      JSON.stringify(normalizeAiConfig(currentProfileData.aiConfig)) !==
      JSON.stringify(normalizeAiConfig(newProfileData.aiConfig));

    const prevWalletsSerialized = serializeReceivingWallets(
      walletsObjectToReceivingMap(currentProfileData.wallets)
    );
    const nextWalletsSerialized = serializeReceivingWallets(
      walletsObjectToReceivingMap(newProfileData.wallets)
    );
    const walletsRecordChanged = prevWalletsSerialized !== nextWalletsSerialized;

    if (
      changedRecords.length === 0 &&
      deletedRecords.length === 0 &&
      changedCoins.length === 0 &&
      deletedCoins.length === 0 &&
      blockContentKey(currentProfileData.links || []) ===
        blockContentKey(newProfileData.links || []) &&
      !aiConfigChanged &&
      !walletsRecordChanged
    ) {
      toast.closeAll();
      toast({
        status: "info",
        title: "No changes detected",
        description: "Everything on-chain already matches your current edits.",
        duration: 3000,
        isClosable: true,
      });
      setIsSaving(false);
      return;
    }

    const _texts: { key: string; value: string }[] = [];
    changedRecords.forEach((record) =>
      _texts.push({ key: record.key, value: record.value })
    );

    if (
      blockContentKey(currentProfileData.links || []) !==
      blockContentKey(newProfileData.links || [])
    ) {
      let __links = JSON.stringify(newProfileData.links);
      // Base L2 calldata is very cheap; keep typical link lists (< 3.5 KB) directly on-chain
      // and only overflow large link payloads to IPFS via /api/upload
      if (encodedJsonBytes(newProfileData.links) > 3500) {
        toast.closeAll();
        toast({
          title: "Uploading links to IPFS",
          description: "Pinning large link list to IPFS before saving on-chain…",
          status: "loading",
          duration: null,
          isClosable: false,
        });
        const uploadRes = await uploadJsonFile(
          JSON.stringify(newProfileData.links),
          `links.${domainName}`
        );
        if (uploadRes.error || !uploadRes.uri) {
          toast.closeAll();
          toast({
            title: "IPFS upload failed",
            description:
              uploadRes.error ||
              "Could not upload link payload to IPFS. Check PINATA_JWT in .env.",
            status: "error",
            duration: 7000,
            isClosable: true,
          });
          setIsSaving(false);
          return;
        }
        __links = uploadRes.uri;
      }

      _texts.push({ key: "xyz.basetree.links", value: __links });
    }

    if (aiConfigChanged) {
      let __aiPayload = JSON.stringify(normalizeAiConfig(newProfileData.aiConfig));
      if (__aiPayload.length > 3500) {
        toast.closeAll();
        toast({
          title: "Uploading AI config to IPFS",
          description: "Pinning AI skills & tools config to IPFS before saving on-chain…",
          status: "loading",
          duration: null,
          isClosable: false,
        });
        const uploadRes = await uploadJsonFile(
          __aiPayload,
          `ai.${domainName}`
        );
        if (uploadRes.error || !uploadRes.uri) {
          toast.closeAll();
          toast({
            title: "IPFS upload failed",
            description:
              uploadRes.error ||
              "Could not upload AI config to IPFS. Check PINATA_JWT in .env.",
            status: "error",
            duration: 7000,
            isClosable: true,
          });
          setIsSaving(false);
          return;
        }
        __aiPayload = uploadRes.uri;
      }
      _texts.push({ key: "xyz.basetree.ai", value: __aiPayload });
    }

    if (walletsRecordChanged) {
      _texts.push({
        key: "xyz.basetree.wallets",
        value: nextWalletsSerialized,
      });
    }

    const _socials = Object.keys(newProfileData.socials);
    if (_socials.join(",") !== socialRecords) {
      _texts.push({ key: "xyz.basetree.socials", value: _socials.join(",") });
    }

    const _coins: { coin: string; value: string }[] = [];
    // Multichain receiving wallets (EVM, Solana, Bitcoin) are stored in
    // xyz.basetree.wallets so Base L2Resolver never reverts on non-EVM coinTypes.
    if (!isMainnet) {
      changedCoins.forEach((coin) =>
        _coins.push({ coin: coin.coin, value: coin.value })
      );
    }

    const options = {
      texts: _texts,
      coins: _coins,
      clearRecords: false,
    };

    const hash = namehash(domainName);
    let data = generateRecordCallArray({
      namehash: hash,
      ...options,
    });

    if (data.length === 0) {
      toast.closeAll();
      toast({
        status: "info",
        title: "No resolver updates to send",
        duration: 3000,
        isClosable: true,
      });
      setIsSaving(false);
      return;
    }

    const targetChain = isMainnet ? base : baseSepolia;

    const publishStartedAt = Date.now();
    trackStudioEvent("publish_started", { count: _texts.length + _coins.length });
    try {
      // Ensure connected wallet is on the right network (Base Mainnet 8453 or Base Sepolia 84532)
      if (activeChainId !== targetChain.id) {
        await switchChainAsync({ chainId: targetChain.id });
      }

      toast.closeAll();
      toast({
        status: "loading",
        title: "Confirm in your wallet",
        description: `Updating ${_texts.length + _coins.length} record(s) for ${domainName} on Base`,
        duration: null,
        isClosable: true,
      });

      const targetResolver = isMainnet
        ? await getBasenameResolver(domainName, mainViemClient, { forceRefresh: true, strict: true })
        : (addresses.PublicResolver as `0x${string}`);

      assertPublicationResolver(expectedResolver, targetResolver);
      const publicationClient = isMainnet ? mainViemClient : sepoliaViemClient;
      await assertPublishedTextBaseline(_texts, expectedTextBaseline, key => readResolverText(publicationClient, domainName, key, targetResolver));
      await assertPublishedTextBaseline(_texts.filter(record => expectedLegacyBaseline.has(record.key)), expectedLegacyBaseline, key => readResolverText(publicationClient, domainName, key, addresses.PublicResolver as `0x${string}`));
      if (activeScope.current !== publishingScope) throw new Error("The connected wallet or page changed. Review the current draft before publishing.");
      const transactionHash = await writeContractAsync({
        address: targetResolver,
        abi: PublicResolverAbi,
        functionName: "multicallWithNodeCheck",
        args: [hash, data],
        chainId: targetChain.id,
        dataSuffix: BASE_BUILDER_DATA_SUFFIX,
      });

      if (activeScope.current !== publishingScope) return;
      if (!transactionHash) {
        setIsSaving(false);
        return;
      }

      setIsSaving(false);
      setIsConfirming(true);
      toast.closeAll();
      toast({
        status: "loading",
        title: "Confirming on Base",
        description: "Waiting for transaction confirmation…",
        duration: null,
        isClosable: true,
      });

      const receipt = isMainnet
        ? await mainViemClient.waitForTransactionReceipt({
            hash: transactionHash,
          })
        : await sepoliaViemClient.waitForTransactionReceipt({
            hash: transactionHash,
          });

      if (activeScope.current !== publishingScope) return;
      if (receipt.status === "success") {
        const confirmedTexts = await Promise.all(_texts.map(async record => ({ key: record.key, value: await readResolverText(publicationClient, domainName, record.key, targetResolver) })));
        if (confirmedTexts.some((record, index) => (record.value || "") !== _texts[index].value)) {
          throw new Error("Transaction confirmed, but updated records are not visible yet. Keep your draft and reload before trying another publication.");
        }
        if (activeScope.current !== publishingScope) return;
        for (const record of _texts) { publishedTexts.current.set(record.key, record.value); if (record.value) publishedLegacyTexts.current.delete(record.key); }
        setJson(newProfileData);
        trackStudioEvent("publish_completed", { durationMs: Date.now() - publishStartedAt });
        setSocialRecords(_socials.join(","));
        toast.closeAll();
        toast({
          status: "success",
          title: "Page published",
          description: `${domainName} was updated in a single Base transaction.`,
          duration: 6000,
          isClosable: true,
        });

        const referrer = getStoredReferrer();
        if (
          isMainnet &&
          referrer &&
          effectiveAccount &&
          referrer !== domainName.toLowerCase()
        ) {
          fetch("/api/referrals/claim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              referrerBasename: referrer,
              referredBasename: domainName,
              referredWallet: effectiveAccount,
              txHash: transactionHash,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (data?.ok) {
                clearStoredReferrer();
                toast({
                  status: "success",
                  title: `+${data.referredCreditsAwarded} bonus AI messages unlocked!`,
                  description: `Referral credited with ${referrer}.`,
                  duration: 5000,
                });
              }
            })
            .catch(() => {});
        }
      } else {
        trackStudioEvent("publish_failed", { durationMs: Date.now() - publishStartedAt });
        toast.closeAll();
        toast({
          status: "error",
          title: "Transaction reverted",
          description:
            "The Base transaction reverted on-chain. Verify your connected wallet owns or manages this Basename.",
          duration: 7000,
          isClosable: true,
        });
      }
    } catch (e: any) {
      if (activeScope.current !== publishingScope) return;
      trackStudioEvent("publish_failed", { durationMs: Date.now() - publishStartedAt });
      console.error("saveProfile error:", e);
      const reason =
        e?.shortMessage ||
        e?.reason ||
        e?.message ||
        "There was an error saving your profile. Please try again.";
      toast.closeAll();
      toast({
        status: "error",
        title: "Publication failed",
        description: String(reason).slice(0, 220),
        duration: 8000,
        isClosable: true,
      });
    }

    setIsSaving(false);
    setIsConfirming(false);
  }

  // Handle deletion of a record (calls a separate function to remove the record)
  const handleDeletedRecord = (key: string) => {
    console.log(`Record deleted: ${key}`);
    // Implement your delete record logic here
    console.log("removing rec : ", key); // Call to remove record from the blockchain
  };

  useEffect(() => {
    setJson(undefined);
    setProfileDetailsOpen(false);
    setIsSaving(false);
    setIsConfirming(false);
    setLinksState([]);
    setError("");
  }, [domainName, effectiveAccount]);

  useEffect(() => {
    const loadingScope = currentScope;
    let cancelled = false;
    async function getProfileJson() {
      if (effectiveAccount && effectiveConnected && domainName) {
        try {
          if (json && json.name === domainName) {
            return;
          }

          setIsLoading(true);
          let subgraphRecords: any;
          let textRecords: any = [];
          let coinRecords: any = [];
          let loadedTextBaseline: Map<string, string>;
          let loadedLegacyBaseline: Map<string, string>;
          let loadedResolver: `0x${string}`;
          // console.log('getting nft0');
          if (isMainnet) {
            loadedResolver = await getBasenameResolver(domainName, mainViemClient, { forceRefresh: true, strict: true });
            const legacyResolver = addresses.PublicResolver as `0x${string}`;
            const snapshot = await loadPublishedTextSnapshot(
              [...DEFAULT_RECORDS, ...DEFAULT_BASETREE_RECORDS],
              key => readResolverText(mainViemClient, domainName, key, loadedResolver),
              loadedResolver.toLowerCase() !== legacyResolver.toLowerCase()
                ? key => readResolverText(mainViemClient, domainName, key, legacyResolver) : undefined,
              { defaultSocialKeys: DEFAULT_SOCIAL_RECORDS, baselineKeys: SOCIALS.map(social => social.value) },
            );
            if (cancelled || activeScope.current !== loadingScope) return;
            textRecords = snapshot.records;
            loadedTextBaseline = snapshot.baseline;
            loadedLegacyBaseline = snapshot.legacyBaseline;
            subgraphRecords = { texts: snapshot.records.map(record => record.key), coins: [] };
            setSocialRecords(snapshot.socialIndex);
          } else {
            subgraphRecords = await viemClient.getSubgraphRecords({
              name: domainName,
            });

            loadedResolver = addresses.PublicResolver as `0x${string}`;
            const snapshot = await loadPublishedTextSnapshot(
              [...subgraphRecords.texts, ...DEFAULT_RECORDS, ...DEFAULT_BASETREE_RECORDS],
              key => readResolverText(sepoliaViemClient, domainName, key, loadedResolver),
              undefined, { defaultSocialKeys: DEFAULT_SOCIAL_RECORDS, baselineKeys: SOCIALS.map(social => social.value) },
            );
            textRecords = snapshot.records;
            loadedTextBaseline = snapshot.baseline;
            loadedLegacyBaseline = snapshot.legacyBaseline;
            setSocialRecords(snapshot.socialIndex);

            coinRecords = await Promise.all(
              subgraphRecords.coins.map(async (coinKey: string) => {
                const coinValue = await viemClient.getAddressRecord({
                  name: domainName,
                  coin: coinKey,
                });
                return { key: coinKey, value: coinValue };
              })
            );
          }

          console.log(subgraphRecords);
          console.log(textRecords);
          // console.log('getting nft');

          const _wallets: { [key: string]: string } = {};
          let _socials: { [key: string]: string } = {};
          const _links: CustomLink[] = [];
          let _title: string = "";
          let _subtitle: string = "";
          let _bio: string = "";
          let _skills: string = "";
          let _notice: string = "";
          let _avatar: string = "";
          let _passport: TalentPassport | any = undefined;
          let _styles: any = {
            lineIcons: lineIcons,
            lightMode: lightMode,
            bgColor: bgColor,
            avatarShape: avatarShape,
            avatarSize: avatarSize,
            socialIcons: socialIcons,
            walletButtons: walletButtons,
            socialButtons: socialButtons,
            buttonBgColor: buttonBgColor,
            showDomain: showDomain,
            showSkills: showSkills,
            showScore: showScore,
            scoreType: scoreType,
            headerMode: headerMode,
            headerColor: headerColor,
            round: round,
            variant: variant,
            font: font,
          };
          let _aiConfig = normalizeAiConfig(null);

          coinRecords.map((coin: any) => {
            _wallets[coin.value.name] = coin.value.value;
          });

          await Promise.all(
            textRecords.map(async (text: any) => {
              if (!text) return;
              if (!text.value) return;
              if (getSocialTitle(text.key) !== undefined) {
                _socials[text.key] = text.value;
              }

              if (text.key === "xyz.basetree.links") {
                const publishedRecord = decodePublishedRecord(text.value);
                if (publishedRecord.kind === "ipfs") {
                  const cidPath = publishedRecord.uri.slice(7);
                  for (const gateway of IPFS_URLS) {
                    try {
                      const links_result = await axios.get(gateway + cidPath);
                      if (links_result.status === 200 && Array.isArray(links_result.data)) {
                        links_result.data.forEach((lnk: CustomLink) => {
                          _links.push(lnk);
                        });
                        break;
                      }
                    } catch {
                      // Try next IPFS gateway
                    }
                  }
                } else {
                  try {
                    const __links = publishedRecord.kind === "inline" ? publishedRecord.value : null;
                    if (Array.isArray(__links)) {
                      __links.forEach((lnk) => {
                        _links.push(lnk);
                      });
                    }
                  } catch {
                    // Ignore malformed JSON links record
                  }
                }
              } else {
                if (
                  text.key === "url" ||
                  text.key === "url2" ||
                  text.key === "url3"
                ) {
                  _links.push({
                    type: "simple link",
                    url: text.value,
                    content: "",
                    title: beautifyUrl(text.value),
                    image: "",
                  });
                }
              }

              if (text.key === "avatar") {
                _avatar = text.value;
              }

              if (text.key === "display") {
                _title = text.value;
              }

              if (text.key === "location") {
                _subtitle = text.value;
              }

              if (text.key === "description") {
                _bio = text.value;
              }

              if (text.key === "keywords") {
                _skills = text.value;
              }

              if (text.key === "notice") {
                _notice = text.value;
              }

              if (text.key === "xyz.basetree.styles") {
                try {
                  _styles = { ...DEFAULT_STYLES, ...JSON.parse(text.value) };
                } catch {
                  _styles = { ...DEFAULT_STYLES };
                }
              }

              if (text.key === "xyz.basetree.wallets") {
                const parsedWallets = parseReceivingWalletsRecord(text.value);
                if (parsedWallets.evm) _wallets.evm = parsedWallets.evm;
                if (parsedWallets.solana) _wallets.solana = parsedWallets.solana;
                if (parsedWallets.bitcoin) _wallets.bitcoin = parsedWallets.bitcoin;
              }

              if (text.key === "xyz.basetree.ai") {
                const publishedRecord = decodePublishedRecord(text.value);
                if (publishedRecord.kind === "ipfs") {
                  const cidPath = publishedRecord.uri.slice(7);
                  for (const gateway of IPFS_URLS) {
                    try {
                      const aiRes = await axios.get(gateway + cidPath);
                      if (aiRes.status === 200 && aiRes.data) {
                        _aiConfig = normalizeAiConfig(aiRes.data);
                        break;
                      }
                    } catch {
                      // try next gateway
                    }
                  }
                } else {
                  try {
                    _aiConfig = normalizeAiConfig(publishedRecord.kind === "inline" ? publishedRecord.value as Partial<BasenameAiConfig> : null);
                  } catch {
                    // fallback to default
                  }
                }
              }
            })
          );

          // Talent Protocol v2 API was shut down; skip dead endpoint call
          _passport = null;

          let _owner: string | null = null;
          let _manager: string | null = null;
          let _canManage = false;

          if (isMainnet) {
            const ownership = await getBasenameOwnership(
              domainName,
              effectiveAccount
            );
            if (cancelled || activeScope.current !== loadingScope) return;
            _owner = ownership.nftOwner ?? ownership.registryOwner ?? ownership.resolvedAddress;
            _manager = ownership.registryOwner ?? ownership.nftOwner;
            _canManage = ownership.canManage;

            if (!_owner) {
              setError(`${domainName} was not found on Base Mainnet.`);
              setIsLoading(false);
              return;
            }
          } else {
            // @ts-ignore: Unreachable code error
            const nfts = await getNamesForAddress(viemClient, {
              address: effectiveAccount! as `0x${string}`,
              filter: {
                searchString: domainName.slice(0, domainName.indexOf(".bst")),
              },
            });

            if (cancelled || activeScope.current !== loadingScope) return;
            if (nfts.length === 0) {
              setError(
                `${domainName} doesn't exist, yet! If you have registered this domain, please reload in a few minutes.`
              );
              setIsLoading(false);
              return;
            }

            _owner = nfts[0].wrappedOwner;
            _manager = nfts[0].wrappedOwner;
            _canManage =
              String(_owner).toLowerCase() === effectiveAccount.toLowerCase();
          }

          const nftJson: any = {
            info: {
              owner: _owner,
              manager: _manager,
            },
            name: domainName,
          };

          if (cancelled || activeScope.current !== loadingScope) return;
          if (!_canManage) {
            setError(
              `You (${truncAddress(
                effectiveAccount
              )}) don't have permission to manage ${domainName}. Connected owner: ${truncAddress(
                String(_manager || _owner)
              )}`
            );
            setIsLoading(false);
            return;
          } else {
            setError("");
          }
          if (cancelled || activeScope.current !== loadingScope) return;
          setNftJson(nftJson);
          //console.log(nftJson);

          publishedTexts.current = loadedTextBaseline;
          publishedLegacyTexts.current = loadedLegacyBaseline;
          publishedResolver.current = loadedResolver;
          const loadedBlocks = importLegacyBlocks(_links);
          setLinksState(loadedBlocks);
          setJson({
            name: domainName,
            title: _title,
            subtitle: _subtitle,
            avatar: _avatar,
            bio: _bio,
            links: loadedBlocks,
            skills: _skills,
            passport: _passport,
            wallets: _wallets,
            socials: _socials,
            styles: _styles,
            aiConfig: _aiConfig,
          });

          if(_skills === ''){
            if(_passport && _passport.passport_profile && _passport.passport_profile.tags){
              _skills = String(_passport.passport_profile.tags);
            }
          }
      
          if(_passport && _passport.passport_socials){
            _socials = updateSocialsFromPassport(_socials,_passport.passport_socials)
          }

          if(_passport && _passport.main_wallet && _passport.main_wallet.toLowerCase() === nftJson.info.owner.toLowerCase()){
            setPassport(_passport);
          }

          setName(domainName);
          setTitle(_title);
          setSubtitle(_subtitle);
          setBio(_bio);
          //setBtc(res.data.btcAddress);
          //setEth(res.data.ethAddress);
          setAvatar(_avatar);
          setSkills(_skills);
          setNotice(_notice);
          setAvatarShape(_styles.avatarShape ?? "round");
          setAvatarSize(_styles.avatarSize ?? "md");
          setSocialIcons(_styles.socialIcons ?? true);
          setSocialButtons(_styles.socialButtons ?? true);
          setWalletButtons(_styles.walletButtons ?? true);
          setBgColor(_styles.bgColor ?? BG_COLORS[0].color);
          setLineIcons(_styles.lineIcons ?? false);
          setLightMode(_styles.lightMode ?? BG_COLORS[0].lightMode);
          setButtonBgColor(_styles.buttonBgColor ?? BUTTON_BG_COLORS[1]);
          setShowDomain(_styles.showDomain ?? true);
          setShowSkills(_styles.showSkills ?? true);
          setShowScore(_styles.showScore ?? true);
          setShowOnChainScore(_styles.showOnChainScore ?? true);
          setShowAiChat(_styles.showAiChat ?? true);
          setAiConfig(_aiConfig);
          setWalletsArray(
            Object.entries(_wallets)
              .filter(([, v]) => Boolean(v))
              .map(([key, value]) => ({ key, value: String(value) }))
          );
          setSocialsArray(
            Object.entries(_socials)
              .filter(([, v]) => Boolean(v))
              .map(([key, value]) => ({ key, value: String(value) }))
          );
          setOnChainScoreType(_styles.onChainScoreType ?? "modal");
          setScoreType(_styles.scoreType ?? "direct");
          setShowSocialProfiles(_styles.socialProfiles ?? true);
          setHeaderMode(_styles.headerMode);
          setHeaderColor(_styles.headerColor ?? "#ffffff11");
          setRound(_styles.round ?? BUTTON_ROUNDS[1]);
          setVariant(_styles.variant ?? BUTTON_VARIANTS[3]);
          setFont(_styles.font ?? FONTS[0]);
          //setIsStyled(res.data?.styles?.isStyled ?? false);
          // setIsLoading(false);
          // setIsLoaded(true);
          setIsLoading(false);
          setIsLoaded(true);
        } catch (error: any) {
          if (cancelled || activeScope.current !== loadingScope) return;
          // console.log('error fetching nft', error);
          // console.log("retries : " + retries)
          if (
            error.code === "ERR_NETWORK" ||
            error.code === "ERR_BAD_REQUEST"
          ) {
            // console.log("retries : " + retries)
            if (retries < 5) {
              setRetries((r) => r + 1);
              let currentIndex = IPFS_URLS.indexOf(ipfsGateway);
              let newIndex =
                currentIndex === IPFS_URLS.length - 1 ? 0 : currentIndex + 1;
              setIpfsGateway(IPFS_URLS[newIndex]);
              toast({
                title: "changing ipfs gateway",
                description:
                  "There was a problem fetching data from ipfs, changing the ipfs gateway to resolve the problem",
                isClosable: true,
                duration: 3000,
                status: "warning",
              });
              //await sleep(4000);
              //getProfileJson();
            } else {
              toast({
                title: "network error",
                description:
                  "There was a problem fetching data from ipfs, please check your network and retry",
                isClosable: true,
                duration: 5000,
                status: "warning",
              });
              setIsLoading(false);
              setError(error.message + " please try again");
              console.log(error);
            }
          } else {
            setIsLoading(false);
            console.log(error);
            setError(error.message + " please try again");
            //router.reload();
          }
        }
      }
    }
    getProfileJson();
    return () => { cancelled = true; };
  }, [effectiveAccount, effectiveConnected, network, nftContract, domainName]);

  const showPreviewPane = Boolean(isLoaded && desktop && studioTab !== 0);

  const wizardScope = `${isMainnet ? 8453 : 84532}:${domainName}:${effectiveAccount.toLowerCase()}`;

  useEffect(() => {
    if (isLoading || !isLoaded || !json || !domainName || !effectiveAccount) return;
    if (wizardAutoCheckedScope.current === wizardScope) return;
    wizardAutoCheckedScope.current = wizardScope;
    let dismissed = false;
    let hasPendingRecovery = false;
    try {
      dismissed = localStorage.getItem(wizardDismissedKey(wizardScope)) === "1";
      const stored = decodeDraft(
        localStorage.getItem(draftStorageKey(wizardScope)),
        wizardScope,
        domainName
      );
      hasPendingRecovery = Boolean(stored);
    } catch {
      dismissed = false;
      hasPendingRecovery = false;
    }
    if (
      shouldOpenFirstTimeWizard({
        title: json.title,
        bio: json.bio,
        linksCount: Array.isArray(json.links) ? json.links.length : 0,
        socialsCount: json.socials ? Object.keys(json.socials).length : 0,
        dismissed,
        hasPendingRecovery,
        forceOpenForAll: WIZARD_FORCE_OPEN_FOR_TESTING,
      })
    ) {
      setWizardOpen(true);
    }
  }, [isLoading, isLoaded, json, domainName, effectiveAccount, wizardScope]);

  const handleCloseWizard = () => {
    setWizardOpen(false);
    try {
      localStorage.setItem(wizardDismissedKey(wizardScope), "1");
    } catch {}
  };

  return (
    <>
      <Head>
        <title>
          {`${name && !isLoading ? name : SITE_TITLE} | ${
            json && !isLoading && bio !== "" ? bio : SITE_DESCRIPTION
          }`}
        </title>
        <meta
          name="description"
          content={`${json && !isLoading ? name : SITE_TITLE} | ${
            json && !isLoading && bio !== "" ? bio : SITE_DESCRIPTION
          }`}
        />
        <link
          rel="icon"
          href={
            json && !isLoading && json.avatar !== "" ? json.avatar : "/logo.svg"
          }
        />
      </Head>

      {isWaitingForWallet && !effectiveConnected ? (
        <Center minH="100vh" bg="var(--bt-bg)" gap={3}>
          <Spinner size="md" color="var(--bt-accent)" />
          <Text fontSize="15px" color="var(--bt-ink-muted)">
            Restoring wallet session…
          </Text>
        </Center>
      ) : effectiveConnected ? (
        <Flex
          direction="column"
          minH="100vh"
          h={["auto", "auto", "auto", "auto", "100vh"]}
          overflow={["visible", "visible", "visible", "visible", "hidden"]}
          w="100%"
          bg="var(--bt-bg)"
        >
          {/* Top Studio Workspace Bar */}
          <Flex
            as="header"
            minH="64px"
            py={3}
            flexWrap="wrap"
            px={[4, 6]}
            align="center"
            justify="space-between"
            bg="var(--bt-surface)"
            borderBottom="1px solid var(--bt-border)"
            flexShrink={0}
            gap={3}
          >
            <HStack spacing={3} minW={0}>
              <Button
                as={NextLink}
                href="/names"
                size="sm"
                h="44px"
                px={3}
                rounded="9px"
                bg="var(--bt-bg)"
                color="var(--bt-ink)"
                border="1px solid var(--bt-border-strong)"
                fontSize="13px"
                fontWeight="600"
                leftIcon={<LinkIcon type="RiArrowLeftLine" size={16} />}
                _hover={{ bg: "var(--bt-surface-2)" }}
              >
                {notMobile ? "My Basenames" : "Back"}
              </Button>

              <Box
                px={3}
                py={1}
                rounded="full"
                bg="var(--bt-bg)"
                border="1px solid var(--bt-border)"
                fontFamily="mono"
                fontSize="13px"
                fontWeight="700"
                color="var(--bt-ink)"
                noOfLines={1}
              >
                {(name || domainName || "").replace(".bst", "")}
              </Box>

              {unsavedCount > 0 && (
                <HStack spacing={2} display={["none", "none", "flex"]}>
                  <Box
                    px={2.5}
                    py={0.5}
                    rounded="full"
                    bg="rgba(0, 82, 255, 0.16)"
                    border="1px solid rgba(0, 82, 255, 0.4)"
                    fontFamily="mono"
                    fontSize="11px"
                    color="#78A6FF"
                  >
                    {unsavedCount} unsaved
                  </Box>
                  <Button
                    size="xs"
                    h="26px"
                    px={2.5}
                    rounded="7px"
                    bg="transparent"
                    color="var(--bt-ink-muted)"
                    border="1px solid var(--bt-border)"
                    fontSize="12px"
                    _hover={{ color: "var(--bt-ink)", bg: "var(--bt-bg)" }}
                    onClick={discardChanges}
                  >
                    Discard
                  </Button>
                </HStack>
              )}
            </HStack>

            <HStack spacing={2} flexWrap="wrap" justify="flex-end" w={["100%", "auto"]}>
              {!isLoading && json && (
                <>
                  <Button
                    size="sm"
                    h="44px"
                    px={3.5}
                    rounded="9px"
                    bg={dealDeskInboxCount > 0 ? "rgba(0, 82, 255, 0.16)" : "var(--bt-bg)"}
                    color={dealDeskInboxCount > 0 ? "#93B8FF" : "var(--bt-ink)"}
                    border="1px solid"
                    borderColor={
                      dealDeskInboxCount > 0 ? "rgba(0, 82, 255, 0.45)" : "var(--bt-border)"
                    }
                    fontSize="13px"
                    fontWeight="600"
                    leftIcon={<RiInboxArchiveLine size={15} />}
                    _hover={{ bg: "var(--bt-surface-2)" }}
                    onClick={() => {
                      setStudioTab(2);
                      setInboxOpenKey((k) => k + 1);
                      setTimeout(() => {
                        const container = tabPanelsRef.current;
                        const el = document.getElementById("deal-desk-inbox");
                        if (container && el) {
                          const top =
                            el.getBoundingClientRect().top -
                            container.getBoundingClientRect().top +
                            container.scrollTop;
                          container.scrollTo({
                            top: Math.max(0, top - 12),
                            behavior: "smooth",
                          });
                        }
                      }, 120);
                    }}
                  >
                    Inbox{dealDeskInboxCount > 0 ? ` (${dealDeskInboxCount})` : ""}
                  </Button>

                  <StudioAiCopilot
                    domainName={name || domainName}
                    draftProfile={getJson()}
                    onApplyDraft={restoreDraftProfile}
                  />

                  <Tooltip
                    label={hasCopied ? "Copied!" : "Copy profile URL"}
                    hasArrow
                  >
                    <IconButton
                      onClick={onCopy}
                      size="sm"
                      h="44px"
                      w="44px"
                      rounded="9px"
                      bg="var(--bt-bg)"
                      border="1px solid var(--bt-border)"
                      color="var(--bt-ink)"
                      _hover={{ bg: "var(--bt-surface-2)" }}
                      aria-label={`copy-${name}-address`}
                      icon={
                        hasCopied ? (
                          <LinkIcon type="RiCheckDoubleFill" size={16} />
                        ) : (
                          <LinkIcon type="RiFileCopyLine" size={16} />
                        )
                      }
                    />
                  </Tooltip>

                  <Button
                    as={NextLink}
                    href={`/${(name || domainName).replace(".bst", "")}`}
                    target="_blank"
                    size="sm"
                    h="44px"
                    px={3.5}
                    rounded="9px"
                    bg="var(--bt-bg)"
                    color="var(--bt-ink)"
                    border="1px solid var(--bt-border)"
                    fontSize="13px"
                    fontWeight="600"
                    display={["none", "inline-flex"]}
                    leftIcon={<LinkIcon type="RiExternalLinkLine" size={15} />}
                    _hover={{ bg: "var(--bt-surface-2)" }}
                  >
                    Open
                  </Button>

                  <Box display={["none", "none", "block"]}>
                    <ShareButton
                      name={name}
                      url={SITE_URL + name.replace(".bst", "")}
                    />
                  </Box>

                  {desktop && studioTab === 0 && <PreviewModal compact json={getJson()} onSave={saveProfile} />}
                  {desktop && studioTab !== 0 && (
                    <Tooltip
                      label={mobileView ? "Switch to desktop preview" : "Switch to mobile preview"}
                      hasArrow
                    >
                      <IconButton
                        size="sm"
                        h="44px"
                        w="44px"
                        rounded="9px"
                        bg="var(--bt-bg)"
                        border="1px solid var(--bt-border)"
                        color="var(--bt-ink)"
                        _hover={{ bg: "var(--bt-surface-2)" }}
                        aria-label="Toggle preview width"
                        onClick={() => setMobileView(!mobileView)}
                        icon={
                          mobileView ? (
                            <LinkIcon type="RiComputerLine" size={16} />
                          ) : (
                            <LinkIcon type="RiSmartphoneLine" size={16} />
                          )
                        }
                      />
                    </Tooltip>
                  )}

                  <Button
                    size="sm"
                    h="44px"
                    px={4}
                    rounded="9px"
                    bg={unsavedCount > 0 ? "var(--bt-accent)" : "var(--bt-surface-2)"}
                    color={unsavedCount > 0 ? "#FFFFFF" : "var(--bt-ink-muted)"}
                    border="1px solid"
                    borderColor={
                      unsavedCount > 0 ? "var(--bt-accent)" : "var(--bt-border)"
                    }
                    fontSize="13.5px"
                    fontWeight="600"
                    className="save"
                    leftIcon={<LinkIcon type="RiSave2Line" size={16} />}
                    isLoading={isSaving || isConfirming}
                    isDisabled={isLoading || isSaving || isConfirming || pendingUploads > 0 || unsavedCount === 0}
                    loadingText={isSaving ? "Saving…" : "Confirming…"}
                    onClick={saveProfile}
                    _hover={{
                      bg:
                        unsavedCount > 0
                          ? "var(--bt-accent-hover)"
                          : "var(--bt-surface-2)",
                    }}
                  >
                    {unsavedCount > 0 ? "Publish" : "Published"}
                  </Button>
                </>
              )}
            </HStack>
          </Flex>

          {/* Studio Body */}
          {error ? (
            <Center flex="1" px={6} py={16}>
              <Stack
                maxW="480px"
                w="100%"
                p={8}
                spacing={5}
                rounded="16px"
                bg="var(--bt-surface)"
                border="1px solid var(--bt-border-strong)"
                textAlign="center"
                align="center"
              >
                <Heading
                  as="h1"
                  fontFamily="heading"
                  fontSize="20px"
                  fontWeight="600"
                  color="var(--bt-ink)"
                >
                  Unable to manage {domainName}
                </Heading>
                <Text fontSize="14.5px" color="var(--bt-ink-muted)">
                  {error}
                </Text>
                <HStack spacing={3}>
                  <Button
                    as={NextLink}
                    href="/names"
                    h="40px"
                    px={4}
                    rounded="10px"
                    bg="var(--bt-bg)"
                    color="var(--bt-ink)"
                    border="1px solid var(--bt-border-strong)"
                    fontSize="14px"
                  >
                    Back to My Basenames
                  </Button>
                  <ConnectWalletButton />
                </HStack>
              </Stack>
            </Center>
          ) : !isLoading && json ? (
            <Flex
              flex="1"
              minH={0}
              direction={["column", "column", "column", "column", "row"]}
              overflow={["visible", "visible", "visible", "visible", "hidden"]}
            >
              {/* Left Pane: Flat 4-Tab Editor */}
              <Flex
                direction="column"
                flex={
                  showPreviewPane
                    ? ["1 1 100%", "1 1 100%", "1 1 100%", "1 1 100%", "0 0 54%"]
                    : "1 1 100%"
                }
                w="100%"
                maxW={
                  showPreviewPane
                    ? ["100%", "100%", "100%", "100%", "760px"]
                    : "100%"
                }
                h={["auto", "auto", "auto", "auto", "100%"]}
                borderRight={
                  showPreviewPane
                    ? ["none", "none", "none", "none", "1px solid var(--bt-border)"]
                    : "none"
                }
                bg="var(--bt-bg)"
                minH={0}
                transition="flex-basis 0.34s cubic-bezier(0.22, 1, 0.36, 1), max-width 0.34s cubic-bezier(0.22, 1, 0.36, 1)"
                sx={{
                  "@media (prefers-reduced-motion: reduce)": {
                    transition: "none",
                  },
                }}
              >
                <StudioDraftControls
                  key={`${isMainnet ? 8453 : 84532}:${domainName}:${effectiveAccount.toLowerCase()}`}
                  scope={`${isMainnet ? 8453 : 84532}:${domainName}:${effectiveAccount.toLowerCase()}`}
                  draft={getJson()}
                  published={json}
                  restore={restoreDraftProfile}
                  onOpenWizard={() => setWizardOpen(true)}
                />
                <Tabs
                  index={studioTab}
                  onChange={setStudioTab}
                  variant="unstyled"
                  display="flex"
                  flexDirection="column"
                  h="100%"
                  minH={0}
                >
                  <TabList
                    px={[4, 6]}
                    pt={4}
                    pb={3}
                    gap={2}
                    borderBottom="1px solid var(--bt-border)"
                    bg="var(--bt-bg)"
                    flexShrink={0}
                    overflowX="auto"
                  >
                    {["Page", "Appearance", "Assistant", "Settings"].map((label) => (
                      <Tab
                        key={label}
                        flex={1}
                        minW={0}
                        h="44px"
                        px={[2, 4]}
                        rounded="9px"
                        fontSize={["12px", "14px"]}
                        fontWeight="600"
                        color="var(--bt-ink-muted)"
                        bg="var(--bt-surface)"
                        border="1px solid var(--bt-border)"
                        _selected={{
                          color: "#FFFFFF",
                          bg: "var(--bt-accent)",
                          borderColor: "var(--bt-accent)",
                        }}
                        _hover={{ color: "var(--bt-ink)" }}
                      >
                        {label}
                      </Tab>
                    ))}
                  </TabList>

                  <TabPanels ref={tabPanelsRef} flex="1" minH={0} overflowY="auto" px={[3, 5]} py={5}>
                    <TabPanel p={0}>
                      <StarterContent profile={getJson()} onOpenWizard={() => setWizardOpen(true)} />
                      <ManageLinks key={`${domainName}:${effectiveAccount}`} json={getJson()} />
                      <Drawer key={`${domainName}:${effectiveAccount}`} isOpen={profileDetailsOpen} onClose={() => setProfileDetailsOpen(false)} placement={desktop ? "right" : "bottom"} size="md"><DrawerOverlay /><DrawerContent bg="var(--bt-surface)" color="var(--bt-ink)" maxH="95dvh"><DrawerHeader>Edit your profile</DrawerHeader><DrawerCloseButton h="44px" w="44px" /><DrawerBody pb="calc(24px + env(safe-area-inset-bottom))">
                      <Stack spacing={4}>
                        <TitleInput />
                        <EditAvatar />
                        {!wizardOpen && <CropAvatar />}
                        <BioTextInput />
                        <ManageSkills />
                      </Stack>
                    <Box mt={5}><ManageSocials json={json} /></Box><Button h="44px" mt={5} w="100%" onClick={() => setProfileDetailsOpen(false)}>Done editing</Button></DrawerBody></DrawerContent></Drawer>
                    </TabPanel>
                    <TabPanel p={0}>
                      <Stack spacing={6}>
                        <Stack spacing={3}>
                          <Text
                            fontFamily="mono"
                            fontSize="11px"
                            textTransform="uppercase"
                            letterSpacing="0.08em"
                            color="var(--bt-ink-muted)"
                          >
                            Theme &amp; Colors
                          </Text>
                          <ManageStylesBox />
                        </Stack>
                        <Stack spacing={3} pt={2} borderTop="1px solid var(--bt-border)">
                          <Text
                            fontFamily="mono"
                            fontSize="11px"
                            textTransform="uppercase"
                            letterSpacing="0.08em"
                            color="var(--bt-ink-muted)"
                          >
                            Layout &amp; Visibility
                          </Text>
                          <ManageLayoutBox />
                        </Stack>
                      </Stack>
                    </TabPanel>
                    <TabPanel p={0}>
                      <AssistantSetup
                        draft={getJson()}
                        restore={restoreDraftProfile}
                        inboxOpenKey={inboxOpenKey}
                      />
                    </TabPanel>
                    <TabPanel p={0}><Stack spacing={6}><Box><Heading size="md" mb={3}>Receive payments</Heading><ManageReceivingWallets defaultEvmAddress={effectiveAccount} /></Box><AgentInsightsCard domainName={domainName} /><ManageProBanner domainName={domainName} /></Stack></TabPanel>
                  </TabPanels>
                </Tabs>

                {/* Mobile-only bottom preview bar */}
                {!desktop && (
                  <Flex
                    p={3}
                    gap={2}
                    bg="var(--bt-surface)"
                    borderTop="1px solid var(--bt-border)"
                    position="sticky"
                    bottom={0}
                    zIndex={20}
                  >
                    <PreviewModal json={getJson()} onSave={saveProfile} />
                  </Flex>
                )}
              </Flex>

              {/* Right Pane: Sliding Viewport-Fitted Live Preview (Desktop xl+) */}
              {isLoaded && desktop && (
                <Flex
                  flex={showPreviewPane ? "1 1 46%" : "0 0 0%"}
                  w={showPreviewPane ? "auto" : "0px"}
                  minW={0}
                  h="100%"
                  overflow="hidden"
                  opacity={showPreviewPane ? 1 : 0}
                  pointerEvents={showPreviewPane ? "auto" : "none"}
                  aria-hidden={!showPreviewPane}
                  transition="flex-basis 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease"
                  sx={{
                    "@media (prefers-reduced-motion: reduce)": {
                      transition: "none",
                    },
                  }}
                >
                  <Center
                    w="100%"
                    minW="420px"
                    h="100%"
                    p={6}
                    bg="radial-gradient(circle at 50% 0%, rgba(0, 82, 255, 0.08), transparent 60%)"
                    overflow="hidden"
                    transform={showPreviewPane ? "translateX(0)" : "translateX(48px)"}
                    transition="transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)"
                    sx={{
                      "@media (prefers-reduced-motion: reduce)": {
                        transition: "none",
                      },
                    }}
                  >
                    <Flex
                      direction="column"
                      w={mobileView ? "390px" : "100%"}
                      maxW={mobileView ? "390px" : "660px"}
                      h="100%"
                      maxH="calc(100vh - 112px)"
                      rounded={mobileView ? "32px" : "18px"}
                      border="1px solid var(--bt-border-strong)"
                      bg="var(--bt-surface)"
                      boxShadow="0 28px 80px rgba(0, 0, 0, 0.55)"
                      overflow="hidden"
                      transition="width 0.25s ease, max-width 0.25s ease, border-radius 0.25s ease"
                    >
                      {/* Sleek modern viewport chrome */}
                      <Flex
                        h="44px"
                        px={4}
                        align="center"
                        justify="space-between"
                        bg="rgba(16, 21, 30, 0.96)"
                        borderBottom="1px solid var(--bt-border)"
                        flexShrink={0}
                      >
                        <HStack spacing={1.5}>
                          <Box w="8px" h="8px" rounded="full" bg="whiteAlpha.300" />
                          <Box w="8px" h="8px" rounded="full" bg="whiteAlpha.300" />
                          <Box w="8px" h="8px" rounded="full" bg="whiteAlpha.300" />
                        </HStack>
                        <Text
                          fontFamily="mono"
                          fontSize="11px"
                          color="var(--bt-ink-muted)"
                          noOfLines={1}
                        >
                          {SITE_URL_SHORT}/{(name || domainName).replace(".bst", "")}
                        </Text>
                        <Text fontFamily="mono" fontSize="10px" color="var(--bt-ink-muted)">
                          {mobileView ? "390px" : "Desktop"}
                        </Text>
                      </Flex>

                      <Box flex="1" minH={0} overflowY="auto" className="noscroll">
                        <Preview json={getJson()} />
                      </Box>
                    </Flex>
                  </Center>
                </Flex>
              )}
            </Flex>
          ) : (
            <Center flex="1" gap={3}>
              <Spinner size="md" color="var(--bt-accent)" />
              <Text fontSize="15px" color="var(--bt-ink-muted)">
                Loading {domainName || "Basename"} records from Base…
              </Text>
            </Center>
          )}
          {!isLoading && json && (
            <OnboardingWizard
              isOpen={wizardOpen}
              domainName={domainName}
              draftJson={getJson()}
              recipientAddress={effectiveAccount}
              onClose={handleCloseWizard}
              onPublish={async () => {
                handleCloseWizard();
                await saveProfile();
              }}
            />
          )}
        </Flex>
      ) : (
        <Center minH="100vh" bg="var(--bt-bg)" px={6}>
          <Stack
            maxW="420px"
            w="100%"
            p={8}
            spacing={4}
            rounded="16px"
            bg="var(--bt-surface)"
            border="1px solid var(--bt-border-strong)"
            textAlign="center"
            align="center"
          >
            <Heading
              as="h1"
              fontFamily="heading"
              fontSize="22px"
              fontWeight="600"
              color="var(--bt-ink)"
            >
              Connect your wallet
            </Heading>
            <Text fontSize="14.5px" color="var(--bt-ink-muted)">
              Connect the wallet that owns or manages {domainName || "this Basename"} to edit its on-chain profile.
            </Text>
            <Box pt={1}>
              <ConnectWalletButton title="Connect Wallet" />
            </Box>
          </Stack>
        </Center>
      )}
    </>
  );
};

export default ManagePage;

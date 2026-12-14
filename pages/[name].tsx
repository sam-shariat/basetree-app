import { decodePublishedRecord } from "core/lib/blocks/records";
import type { GetServerSidePropsContext, Metadata, NextPage } from "next";
import Head from "next/head";
import React, { useEffect, useState } from "react";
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
} from "@chakra-ui/react";
import { useTranslate } from "core/lib/hooks/use-translate";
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
  headerAtom,
  containerColorAtom,
  headerModeAtom,
  showDomainAtom,
  avatarSizeAtom,
  headerColorAtom,
  skillsAtom,
  passportAtom,
  showSkillsAtom,
  showScoreAtom,
  showSocialProfilesAtom,
  scoreTypeAtom,
  showAiChatAtom,
  aiConfigAtom,
  showOnChainScoreAtom,
  onchainScoreTypeAtom,
} from "core/atoms";
import {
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
  MAIN_TLD,
  IPFS_URLS,
  DEFAULT_RECORDS,
  DEFAULT_BASETREE_RECORDS,
  DEFAULT_SOCIAL_RECORDS,
  TALENT_PASSPORTS_API,
  PASSPORT_CREDENTIALS_API,
  DEFAULT_STYLES,
  DEFAULT_RECORDS_SERVER,
  OTHER_RECORDS_SERVER,
  SITE_LOGO_URL_PNG,
  updateSocialsFromPassport,
} from "core/utils/constants";
import {
  ConnectWalletButton,
  mainViemClient,
  viemClient,
} from "components/walletConnect";

import { CustomLink, TalentPassport } from "types";
import { useAccount } from "wagmi";
import AnimateScale from "components/animate/AnimateScale";
import {
  Avatar,
  Links,
  ProfileSkeleton,
  Socials,
  Wallets,
} from "components/Profile";
import AnimateOpacity from "components/animate/AnimateOpacity";
import ProfileFooter from "components/Profile/ProfileFooter";
import AnimateOnScroll from "components/animate/AnimateOnScroll";
import ProfileInfo from "@/components/Profile/ProfileInfo";
import { main_addresses, test_addresses } from "@/core/utils/contractAddresses";
import {
  getBasenameAddress,
  getBasenameOwnership,
  getBasenameText,
} from "@/core/lib/ens";
import { buildProfileJsonLd } from "@/core/lib/ai/rootDiscovery";
import axios from "axios";
import {
  beautifyUrl,
  getColorSchemeName,
  getIconInButtonColor,
  ipfsCheckedUrl,
} from "@/core/utils";
import NextLink from "next/link";
import { LinkIcon } from "@/components/logos";
import Skills from "@/components/Profile/Skills";
import BuilderScore from "@/components/Profile/BuilderScore";
import BioWithLinks from "@/components/Profile/Bio";
import ProfileOnChainScore from "@/components/Profile/ProfileOnChainScore";
import AiAssistant from "@/components/Profile/AiAssistant";
import { normalizeAiConfig, type BasenameAiConfig } from "@/core/lib/ai/config";
import { parseReceivingWalletsRecord } from "@/core/lib/wallets";

interface LinkPageProps {
  name: string;
  nftJson: any;
  title: string;
  description: string;
  avatar: string;
  ogTitle: string;
  subtitle: string;
  passport: TalentPassport | any;
}

export async function getServerSideProps(context: GetServerSidePropsContext) {
  const { query } = context;
  let _name = query.name ? String(query.name) : "";
  // Missing static assets must not be resolved as legacy profile names.
  if (/\.(?:js|css|map|json|xml|txt|ico|png|jpe?g|gif|webp|svg|woff2?)$/i.test(_name)) return { notFound: true };
  const name =
    _name.toLowerCase().includes(`.${TLD}`) ||
    _name.toLowerCase().includes(`.${MAIN_TLD}`)
      ? _name.toLowerCase()
      : `${_name.toLowerCase()}.${TLD}`;
  const isMainnet = name.includes(MAIN_TLD);
  const addresses = isMainnet ? main_addresses : test_addresses;

  let subgraphRecords: any;
  let textRecords: any = [];
  let coinRecords: any = [];
  let _passport: TalentPassport | any = undefined;
  let _address: string = "";
  // console.log('getting nft0');
  if (isMainnet) {
    const ownership = await getBasenameOwnership(name);
    _address =
      ownership.resolvedAddress ||
      ownership.registryOwner ||
      ownership.nftOwner ||
      "";

    if (!_address) {
      const nftJson = {
        name: "",
        status: "error",
        styles: { lightMode: false },
      };
      const title = "name not found";
      const description = "name not found";
      const avatar = "name not found";
      return {
        props: {
          name,
          nftJson,
          title,
          description,
          avatar,
          ogTitle: "",
          subtitle: "",
          passport: null,
        },
      };
    }

    subgraphRecords = {
      texts: DEFAULT_RECORDS_SERVER,
      coins: [],
    };

    textRecords = await Promise.all(
      subgraphRecords.texts.map(async (textKey: string) => {
        const textValue = await getBasenameText(
          name,
          textKey,
          addresses.PublicResolver as `0x${string}`
        );
        return { key: textKey, value: textValue };
      })
    );
  } else {
    subgraphRecords = await viemClient.getSubgraphRecords({
      name: name,
    });

    textRecords = await Promise.all(
      subgraphRecords.texts.map(async (textKey: string) => {
        const textValue = await viemClient.getTextRecord({
          name: name,
          key: textKey,
        });
        return { key: textKey, value: textValue };
      })
    );

    coinRecords = await Promise.all(
      subgraphRecords.coins.map(async (coinKey: string) => {
        const coinValue = await viemClient.getAddressRecord({
          name: name,
          coin: coinKey,
        });
        return { key: coinKey, value: coinValue };
      })
    );
  }

  let _title: string = "";
  let _ogTitle: string = "";
  let _subtitle: string = "";
  let _description: string = "";
  let _bio: string = "";
  let _avatar: string = "";
  let _styles: any = { ...DEFAULT_STYLES };

  //console.log(textRecords);

  textRecords.map(async (text: any) => {
    if (!text) return;
    if (!text.value) return;
    if (text.value === "") return;

    if (text.key === "avatar") {
      _avatar = text.value;
    }

    if (text.key === "display") {
      _title = text.value;
      _ogTitle = text.value;
    }

    if (text.key === "location") {
      _subtitle = text.value;
    }

    if (text.key === "description") {
      _bio = text.value;
    }

    if (text.key === "xyz.basetree.styles") {
      try {
        _styles = { ...DEFAULT_STYLES, ...JSON.parse(text.value) };
      } catch {
        _styles = { ...DEFAULT_STYLES };
      }
    }
  });                   

  const nftJson = {
    name: name,
    owner: _address,
    title: _title,
    ogTitle: _ogTitle,
    subtitle: _subtitle,
    avatar: ipfsCheckedUrl(_avatar),
    bio: _bio,
    styles: _styles,
  };

  // Talent Protocol v2 API was shut down; keep passport null to avoid SSR ENOTFOUND crashes
  _passport = null;

  if (nftJson.title && nftJson.title.length > 2) {
    _title = nftJson.title;
  } else {
    if(_passport && _passport.passport_profile && _passport.passport_profile.display_name){
      _title = _passport.passport_profile.display_name;
    }
  }

  if (nftJson.subtitle && nftJson.subtitle.length > 1) {
    _title += " | " + nftJson.subtitle;
  } else {
    if(_passport && _passport.passport_profile && _passport.passport_profile.location && _passport.passport_profile.location.length > 0){
      _title += " | " + _passport.passport_profile.location;
    }
  }

  if (_title.indexOf("|") < 0 && nftJson.bio && nftJson.bio.length > 1) {
    //console.log('adding bio')
    _title += " | " + nftJson.bio;
  };

  if (nftJson.bio && nftJson.bio.length > 1) {
    _description = nftJson.bio;
  }

  if (nftJson.avatar && nftJson.avatar.length > 10) {
    _avatar = nftJson.avatar;
  } else {
    if(_passport && _passport.passport_profile && _passport.passport_profile.image_url){
      _avatar = _passport.passport_profile.image_url;
    }
  }

  if(_ogTitle === ''){
    if(_passport && _passport.passport_profile && _passport.passport_profile.display_name){
      _ogTitle = _passport.passport_profile.display_name;
    }
  }

  if(_subtitle === ''){
    if(_passport && _passport.passport_profile && _passport.passport_profile.location){
      _subtitle = _passport.passport_profile.location;
    }
  }

  const title = _title;
  const subtitle = _subtitle;
  const description = _description;
  const avatar = _avatar;
  const ogTitle = _ogTitle;
  const passport = _passport
  //console.log(nftJson);

  return {
    props: {
      name,
      nftJson,
      title,
      description,
      avatar,
      ogTitle,
      subtitle,
      passport
    },
  };
}

const DomainPage: NextPage<LinkPageProps> = ({
  name,
  nftJson,
  title,
  description,
  avatar,
  ogTitle,
  subtitle,
  passport : __passport
}: LinkPageProps) => {
  const { t } = useTranslate();
  const [_name, setName] = useAtom(nameAtom);
  const [bio, setBio] = useAtom(bioAtom);
  const [skills, setSkills] = useAtom(skillsAtom);
  const [passport, setPassport] = useAtom(passportAtom);
  const [header, setHeader] = useAtom(headerAtom);
  const [containerColor, setContainerColor] = useAtom(containerColorAtom);
  const [lightMode, setLightMode] = useAtom(lightModeAtom);
  const [links, setLinks] = useState<CustomLink[]>([]);
  const socials = useAtomValue(socialsArrayAtom);
  const [wallets, setWallets] = useAtom(walletsArrayAtom);
  const [lineIcons, setLineIcons] = useAtom(useLineIconsAtom);
  const [bgColor, setBgColor] = useAtom(bgColorAtom);
  const [round, setRound] = useAtom(roundAtom);
  const [buttonBgColor, setButtonBgColor] = useAtom(buttonBgColorAtom);
  const [variant, setVariant] = useAtom(variantAtom);
  const [font, setFont] = useAtom(fontAtom);
  const [notMobile] = useMediaQuery("(min-width: 992px)");
  const [notMobileH] = useMediaQuery("(min-height: 896px)");
  const [desktop] = useMediaQuery("(min-width: 1280px)");
  const [_avatar, setAvatar] = useAtom(avatarAtom);
  const [avatarSize, setAvatarSize] = useAtom(avatarSizeAtom);
  const [avatarShape, setAvatarShape] = useAtom(avatarShapeAtom);
  const [socialIcons, setSocialIcons] = useAtom(horizontalSocialAtom);
  const [showDomain, setShowDomain] = useAtom(showDomainAtom);
  const [showSkills, setShowSkills] = useAtom(showSkillsAtom);
  const [showScore, setShowScore] = useAtom(showScoreAtom);
  const [showOnChainScore, setShowOnChainScore] = useAtom(showOnChainScoreAtom);
  const [showAiChat, setShowAiChat] = useAtom(showAiChatAtom);
  const [, setAiConfig] = useAtom(aiConfigAtom);
  const [showSocialProfiles, setShowSocialProfiles] = useAtom(showSocialProfilesAtom);
  const [scoreType, setScoreType] = useAtom(scoreTypeAtom);
  const [onChainScoreType, setOnChainScoreType] = useAtom(onchainScoreTypeAtom);
  const [headerMode, setHeaderMode] = useAtom(headerModeAtom);
  const [headerColor, setHeaderColor] = useAtom(headerColorAtom);
  const [socialButtons, setSocialButtons] = useAtom(socialButtonsAtom);
  const [walletButtons, setWalletButtons] = useAtom(walletButtonsAtom);
  const { toggleColorMode } = useColorMode();
  const [_title, setTitle] = useAtom(titleAtom);
  const [_subtitle, setSubtitle] = useAtom(subtitleAtom);
  const [json, setJson] = useAtom(jsonAtom);
  const [_nftJson, setNftJson] = useAtom(nftJsonAtom);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoaded, setIsLoaded] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const router = useRouter();
  const domainName = String(router.query.name);
  const [nftContract, setNftContract] = useAtom(nftContractAtom);
  const { colorMode } = useColorMode();
  const toast = useToast();
  const [nameDontExist, setNameDontExist] = useState(false);
  const account = useAccount();

  useEffect(() => {
    async function initUI() {
      //console.log(nftJson);
      if (nftJson?.status === "error") {
        setIsLoading(false);
        setLightMode(false);
        setNameDontExist(true);
        return;
      }
      //console.log(nftJson);
      setIsLoading(true);
      setTitle(ogTitle);
      setName(domainName);
      setSubtitle(subtitle);
      setBio(nftJson.bio);
      setAvatar(avatar);
      setAvatarShape(nftJson.styles.avatarShape ?? "round");
      setAvatarSize(nftJson.styles.avatarSize ?? "md");
      setSocialIcons(nftJson.styles.socialIcons ?? true);
      setHeaderMode(nftJson.styles.headerMode ?? false);
      setHeaderColor(nftJson.styles.headerColor ?? "#ffffff11");
      setShowDomain(nftJson.styles.showDomain ?? true);
      setShowSkills(nftJson.styles.showSkills ?? true);
      setShowScore(nftJson.styles.showScore ?? true);
      setShowOnChainScore(nftJson.styles.showOnChainScore ?? true);
      setShowAiChat(nftJson.styles.showAiChat ?? true);
      setScoreType(nftJson.styles.scoreType ?? "modal");
      setOnChainScoreType(nftJson.styles.onChainScoreType ?? "modal");
      setShowSocialProfiles(nftJson.styles.socialProfiles ?? true);
      setSocialButtons(nftJson.styles.socialButtons ?? true);
      setWalletButtons(nftJson.styles.walletButtons ?? true);
      setBgColor(nftJson.styles.bgColor ?? BG_COLORS[0].color);
      setLineIcons(nftJson.styles.lineIcons ?? false);
      setLightMode(nftJson.styles.lightMode ?? BG_COLORS[0].lightMode);
      setButtonBgColor(nftJson.styles.buttonBgColor ?? BUTTON_BG_COLORS[1]);
      setRound(nftJson.styles.round ?? BUTTON_ROUNDS[1]);
      setVariant(nftJson.styles.variant ?? BUTTON_VARIANTS[3]);
      setFont(nftJson.styles.font ?? FONTS[0]);

      let subgraphRecords: any;
      let textRecords: any = [];
      let coinRecords: any = [];

      const _subgraphRecords = await getBasenameText(
        domainName,
        "xyz.basetree.socials",
        main_addresses.PublicResolver as `0x${string}`
      );

      if (_subgraphRecords) {
        subgraphRecords = {
          texts: [...OTHER_RECORDS_SERVER, ..._subgraphRecords.split(",")],
          coins: [],
        };
      } else {
        subgraphRecords = {
          coins: [],
          texts: [...OTHER_RECORDS_SERVER, ...DEFAULT_SOCIAL_RECORDS],
        };
      }

      textRecords = await Promise.all(
        subgraphRecords.texts.map(async (textKey: string) => {
          const textValue = await getBasenameText(
            domainName,
            textKey,
            main_addresses.PublicResolver as `0x${string}`
          );
          return { key: textKey, value: textValue };
        })
      );

      //console.log(subgraphRecords);
      //console.log(textRecords);
      // console.log('getting nft');

      const _wallets: { [key: string]: string } = {};
      let _socials: { [key: string]: string } = {};
      const _links: CustomLink[] = [];
      let _skills: string = "";
      let _notice: string = "";
      let _passport: TalentPassport | any = undefined;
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

          if (text.key === "keywords") {
            _skills = text.value;
          }

          if (text.key === "notice") {
            _notice = text.value;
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
                // ignore malformed json
              }
            }
          }
        })
      );

      // Talent Protocol v2 API was shut down; skip dead endpoint call
      _passport = null;

      let _owner: string | null = "";

      _owner = await getBasenameAddress(
        domainName,
        main_addresses.PublicResolver as `0x${string}`
      );

      if (_skills === "") {
        if (
          _passport &&
          _passport.passport_profile &&
          _passport.passport_profile.tags
        ) {
          _skills = String(_passport.passport_profile.tags);
        }
      }

      if (_passport && _passport.passport_socials) {
        _socials = updateSocialsFromPassport(
          _socials,
          _passport.passport_socials
        );
      }

      setAiConfig(_aiConfig);
      if (_aiConfig.enabled === false) {
        setShowAiChat(false);
      }
      setWallets(
        Object.entries(_wallets)
          .filter(([, v]) => Boolean(v))
          .map(([key, value]) => ({ key, value: String(value) }))
      );

      setJson({
        name: domainName,
        owner: _owner,
        title: ogTitle,
        subtitle: subtitle,
        avatar: avatar,
        bio: nftJson.bio,
        links: _links,
        skills: _skills,
        passport: _passport,
        wallets: _wallets,
        socials: _socials,
        styles: nftJson.styles,
        aiConfig: _aiConfig,
      });

      setPassport(_passport);
      console.log(_passport)
      setSkills(_skills);

      setLinks(_links);
      setIsLoading(false);
    }

    if (nftJson) {
      initUI();
    }
  }, [nftJson]);

  useEffect(() => {
    //console.log(lightMode);
    //console.log(colorMode);
    if (lightMode) {
      if (colorMode === "dark") {
        toggleColorMode();
      }
    } else {
      if (colorMode === "light") {
        toggleColorMode();
      }
    }
  }, [lightMode, colorMode]);

  return (
    <>
      <Head>
        {/* {json !== undefined && !isLoading && (
          <NextSeo
            title={json.name !== '' ? json.name : SITE_TITLE}
            description={json.bio !== '' ? json.bio : SITE_DESCRIPTION}
          />
        )} */}
        <title>{title}</title>
        <meta name="description" content={description} />

        <meta name="og:title" content={title} />
        <meta name="og:description" content={description} />
        <meta
          property="og:image"
          content={`${SITE_URL}api/pog?title=${encodeURIComponent(
            ogTitle
          )}&subtitle=${encodeURIComponent(subtitle)}&lightmode=${
            nftJson.styles.lightMode
          }${
            avatar ? "&avatar=" + avatar : ""
          }&name=${domainName}&font=${encodeURIComponent(
            nftJson.styles.font
          )}&bg=${encodeURIComponent(nftJson.styles.bgColor)}${
            __passport ? "&bScore=" + __passport.score : ""
          }`}
        />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />

        <meta
          property="twitter:image"
          content={`${SITE_URL}api/pog?title=${encodeURIComponent(
            ogTitle
          )}&subtitle=${encodeURIComponent(subtitle)}&lightmode=${
            nftJson.styles.lightMode
          }${
            avatar ? "&avatar=" + avatar : ""
          }&name=${domainName}&font=${encodeURIComponent(
            nftJson.styles.font
          )}&bg=${encodeURIComponent(nftJson.styles.bgColor)}${
            __passport ? "&bScore=" + __passport.score : ""
          }`}
        />

        
        <link rel="icon" href={avatar ? avatar : "/logo.svg"} />

        {/* farcaster frame */}

        <meta property="fc:frame" content="vNext" />
        <meta property="fc:frame:image" content={`${SITE_URL}api/pog?title=${encodeURIComponent(
            ogTitle
          )}&subtitle=${encodeURIComponent(subtitle)}&lightmode=${
            nftJson.styles.lightMode
          }${
            avatar ? "&avatar=" + avatar : ""
          }&name=${domainName}&font=${encodeURIComponent(
            nftJson.styles.font
          )}&bg=${encodeURIComponent(nftJson.styles.bgColor)}${
            __passport ? "&bScore=" + __passport.score : ""
          }`}/>
        <meta name="fc:frame:button:1" content={`View Basetree`} />
        <meta name="fc:frame:button:1:action" content="link" />
        <meta name="fc:frame:button:1:target" content={`${SITE_URL}${domainName}`} />

        <meta name="fc:frame:button:2" content="Check My Basetree"/>
        <meta name="fc:frame:button:2:action" content="post" />
        <meta name="fc:frame:button:2:target" content={`${SITE_URL}api/frames`} />

        {nftJson?.status !== "error" && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(
                buildProfileJsonLd({
                  origin: SITE_URL,
                  domainName,
                  displayName: ogTitle || domainName,
                  bio: description,
                  avatar,
                  socials: json?.socials,
                  skills: skills || undefined,
                })
              ),
            }}
          />
        )}
      </Head>

      <Flex
        as="main"
        maxW="100%"
        display="flex"
        flexDirection="column"
        align="center"
        bg={bgColor}
        bgSize="cover"
        bgRepeat="no-repeat"
        bgPosition="center"
        transition="all ease 0.4s"
        minH="100vh"
        px={[4, 4, 0]}
        pt={headerMode ? 0 : 8}
        position="relative"
      >
        {!isLoading && !nameDontExist && (
          <Flex
            w={["100%", "100%", "md", "lg", "xl", "2xl"]}
            justify="flex-end"
            gap={2}
            mb={2}
            pt={headerMode ? 4 : 0}
          >
            <Button
              size="sm"
              h="34px"
              px={3}
              rounded="full"
              bg={lightMode ? "blackAlpha.100" : "whiteAlpha.200"}
              color={lightMode ? "var(--dark1)" : "var(--white)"}
              border="1px solid"
              borderColor={lightMode ? "blackAlpha.200" : "whiteAlpha.200"}
              fontSize="xs"
              fontWeight="600"
              leftIcon={<LinkIcon type="RiFileCopyLine" size={14} />}
              onClick={() => {
                if (typeof window !== "undefined") {
                  navigator.clipboard?.writeText(window.location.href);
                  toast({
                    status: "success",
                    title: "Profile link copied",
                    duration: 2000,
                  });
                }
              }}
              _hover={{
                bg: lightMode ? "blackAlpha.200" : "whiteAlpha.300",
              }}
            >
              Copy Link
            </Button>
            {account?.address && (
              <Button
                as={NextLink}
                href={`/name/${domainName}`}
                size="sm"
                h="34px"
                px={3}
                rounded="full"
                bg="var(--bt-accent)"
                color="#FFFFFF"
                fontSize="xs"
                fontWeight="600"
                leftIcon={<LinkIcon type="RiSettings4Line" size={14} />}
                _hover={{ bg: "var(--bt-accent-hover)" }}
              >
                Edit
              </Button>
            )}
          </Flex>
        )}

        {!isLoading && !nameDontExist && (
          <>
            <Flex
              minH="86vh"
              width={["100%", "100%", "md", "lg", "xl", "2xl"]}
              display="flex"
              flexDir="column"
              gap={4}
              placeContent="center"
              placeItems="center"
              fontFamily={font}
              color={!lightMode ? "var(--white)" : "var(--dark1)"}
            >
              <Flex
                direction="column"
                justify="center"
                align="center"
                gap={4}
                width="100%"
              >
                <ProfileInfo />
                {json.skills && json.skills.length > 0 && showSkills && (
                  <Skills data={json.skills.split(",")} />
                )}
                {socialIcons && <Socials json={json} onlyIcons />}

                <BioWithLinks bio={json.bio} />

                {showAiChat && (
                  <Box width="100%">
                    <AiAssistant json={json} isStatic />
                  </Box>
                )}

                {walletButtons && <Wallets json={json} />}

                {passport && showScore && <BuilderScore passport={passport} />}

                <Stack width="100%" gap={3}>
                  <Links
                    json={{ links }}
                    color={
                      getIconInButtonColor(
                        variant,
                        getColorSchemeName(buttonBgColor),
                        lightMode
                      ) ||
                      (!lightMode
                        ? "var(--chakra-colors-gray-100)"
                        : "var(--chakra-colors-gray-800)")
                    }
                  />

                  {showOnChainScore && (
                    <ProfileOnChainScore profileAddress={json.owner} />
                  )}

                  {socialButtons && <Socials json={json} />}
                </Stack>
              </Flex>
            </Flex>
          </>
        )}

        {isLoading && (
          <Center width={["100%", "100%", "md", "lg", "xl"]} p={4} h="78vh">
            <Spinner size="lg" />
          </Center>
        )}

        {nameDontExist && (
          <Center width="100%" height="70vh" flexDir="column" gap={4}>
            <Text fontSize="lg" fontWeight="600">
              {name} does not exist yet.
            </Text>
            <Button
              as={NextLink}
              href="/app"
              bg="var(--bt-accent)"
              color="#FFFFFF"
              rounded="10px"
              _hover={{ bg: "var(--bt-accent-hover)" }}
            >
              Claim {name}
            </Button>
          </Center>
        )}

        <ProfileFooter />
      </Flex>
    </>
  );
};

export default DomainPage;

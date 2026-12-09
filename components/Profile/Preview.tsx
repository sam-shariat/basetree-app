import React, { useEffect, useState } from "react";
import {
  Container,
  Heading,
  Stack,
  Text,
  Flex,
  useMediaQuery,
  useColorMode,
  Box,
  LightMode,
  DarkMode,
  Center,
  useColorModeValue,
  IconButton,
  Link,
  Button,
} from "@chakra-ui/react";
import { useTranslate } from "core/lib/hooks/use-translate";
import { Avatar, Socials, ProfileSkeleton } from "components/Profile";
import Links from "components/Profile/Links";

import {
  avatarAtom,
  avatarShapeAtom,
  bgColorAtom,
  bioAtom,
  buttonBgColorAtom,
  colorModeAtom,
  fontAtom,
  headerModeAtom,
  horizontalSocialAtom,
  isStyledAtom,
  lightModeAtom,
  mobileViewAtom,
  nameAtom,
  passportAtom,
  showDomainAtom,
  showAiChatAtom,
  showOnChainScoreAtom,
  showScoreAtom,
  showSkillsAtom,
  skillsAtom,
  socialButtonsAtom,
  socialsArrayAtom,
  subtitleAtom,
  titleAtom,
  useLineIconsAtom,
  variantAtom,
  walletButtonsAtom,
} from "core/atoms";
import { getColorSchemeName, getIconInButtonColor } from "core/utils";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import Wallets from "./Wallets";
import { DeviceFrameset } from "react-device-frameset";
import "react-device-frameset/styles/marvel-devices.min.css";
import { RiExternalLinkLine, RiLinksLine } from "react-icons/ri";
import { FaCircle } from "react-icons/fa";
import { useRouter } from "next/router";
import { EmbedSDK } from "@pushprotocol/uiembed";
import ProfileInfo from "./ProfileInfo";
import Skills from "./Skills";
import BuilderScore from "./BuilderScore";
import AnimateOnScroll from "../animate/AnimateOnScroll";
import BioWithLinks from "./Bio";
import ProfileOnChainScore from "./ProfileOnChainScore";
import AiAssistant from "./AiAssistant";

interface Attribute {
  trait_type: string;
  value: string;
}

interface Props {
  json: any;
  isStatic?: boolean;
  w?: any;
  h?: any;
}

const Preview = ({ json, w, h, isStatic }: Props) => {
  const { t } = useTranslate();
  const [notMobile] = useMediaQuery("(min-width: 800px)");
  const [horizontalSocial, setHorizontalSocial] = useAtom(horizontalSocialAtom);
  //const [horizontalWallet, setHorizontalWallet] = useAtom(horizontalWalletsAtom);
  const [socialButtons, setSocialButtons] = useAtom(socialButtonsAtom);
  const atomWalletButtons = useAtomValue(walletButtonsAtom);
  const atomBgColor = useAtomValue(bgColorAtom);
  const atomFont = useAtomValue(fontAtom);
  const atomShowScore = useAtomValue(showScoreAtom);
  const atomShowOnChainScore = useAtomValue(showOnChainScoreAtom);
  const atomShowAiChat = useAtomValue(showAiChatAtom);
  const atomPassport = useAtomValue(passportAtom);
  const atomShowSkills = useAtomValue(showSkillsAtom);
  const atomSkills = useAtomValue(skillsAtom);
  const atomBio = useAtomValue(bioAtom);
  const atomLightMode = useAtomValue(lightModeAtom);
  const atomButtonBgColor = useAtomValue(buttonBgColorAtom);
  const atomVariant = useAtomValue(variantAtom);

  const walletButtons = isStatic ? json.styles.walletButtons : atomWalletButtons;
  const bgColor = isStatic ? json.styles.bgColor : atomBgColor;
  const socials = useAtomValue(socialsArrayAtom);
  const font = isStatic ? json.styles.font : atomFont;
  const showScore = isStatic ? json.styles.showScore : atomShowScore;
  const showOnChainScore = isStatic ? json.styles.showOnChainScore : atomShowOnChainScore;
  const showAiChat = isStatic ? (json.styles?.showAiChat !== false) : atomShowAiChat;
  const passport = isStatic ? json.passport : atomPassport;
  const showSkills = isStatic ? json.styles.showSkills : atomShowSkills;
  const skills = isStatic ? json.skills : atomSkills;
  const bio = isStatic ? json.bio : atomBio;
  const lightMode = isStatic ? json.styles.lightMode : atomLightMode;
  const buttonBgColor = isStatic ? json.styles.buttonBgColor : atomButtonBgColor;
  const variant = isStatic ? json.styles.variant : atomVariant;
  const mobileView = useAtomValue(mobileViewAtom);
  //console.log(json);

  // useEffect(() => {
  //   // console.log(json)

  //   if (lightMode === true && colorMode === 'dark') {
  //     toggleColorMode();
  //     // console.log('toggledColor');
  //   }

  //   if (lightMode === false && colorMode === 'light') {
  //     toggleColorMode();
  //     // console.log('toggledColor');
  //   }

  //   setIsStyled(true);
  // }, [lightMode]);

  return (
    <>
      <Flex
        bg={bgColor}
        key={`preview-desktop-${lightMode}`}
        bgSize={"cover"}
        bgRepeat={"no-repeat"}
        w={"100%"}
        rounded={isStatic ? "2xl" : "none"}
        bgPosition={"center"}
        justify={"center"}
        align={isStatic ? 'center' : 'auto'}
        minH={isStatic ? h ? h : "auto" : "100vh"}
        color={lightMode ? "var(--dark1)" : "white"}
      >
        <Flex my={0}>
          <>
            <Container
              width={
                isStatic
                  ? ["90vw", "sm", "md", "lg"]
                  : w
                  ? w
                  : mobileView
                  ? "sm"
                  : "lg"
              }
              key={`preview-main-${lightMode}`}
              display="flex"
              flexDir={"column"}
              gap={4}
              pb={6}
              fontFamily={font}
            >
              {json && (
                <Flex
                  direction="column"
                  justify={"center"}
                  align={"center"}
                  gap={4}
                  width={"100%"}
                >
                  <Box
                    as={lightMode ? LightMode : DarkMode}
                    key={`preview-desktop-mode-${lightMode}`}
                  >
                    <ProfileInfo
                      _title={isStatic ? json.title : undefined}
                      _subtitle={isStatic ? json.subtitle : undefined}
                      _username={isStatic ? json.name : undefined}
                      _avatar={isStatic ? json.avatar : undefined}
                      _styles={isStatic ? json.styles : undefined}
                      _passport={isStatic ? json.passport : undefined}
                    />

                    {skills && skills.length > 0 && showSkills && (
                      <Skills data={skills.split(",")} />
                    )}

                    {horizontalSocial && (
                      <Socials
                        json={json}
                        onlyIcons
                        color={
                          isStatic
                            ? !lightMode
                              ? "#f5f5f5"
                              : "#121212"
                            : undefined
                        }
                        key={`social-icons-${socials.length}`}
                      />
                    )}

                    {passport && showScore && (
                      <AnimateOnScroll
                        delay={1.5}
                        styles={{ width: "100%", overflow: "visible" }}
                      >
                        <BuilderScore passport={passport} />
                      </AnimateOnScroll>
                    )}

                    {/* {walletButtons && (
                      <Wallets
                        json={json}
                        color={
                          !lightMode
                            ? "var(--chakra-colors-gray-100)"
                            : "var(--chakra-colors-gray-800)"
                        }
                        key={`social-icons-${json.name}`}

                      />
                    )} */}

                    <BioWithLinks bio={bio} />

                    {showAiChat && (
                      <Box width="100%" my={2}>
                        <AiAssistant
                          json={json}
                          isStatic={isStatic}
                          useStudioDraft={!isStatic}
                        />
                      </Box>
                    )}

                    <Stack width="100%" gap={3}>
                      <Links
                        json={json}
                        color={
                          getIconInButtonColor(
                            variant || "soft",
                            getColorSchemeName(buttonBgColor || "blue"),
                            lightMode
                          ) ||
                          (!lightMode
                            ? "var(--chakra-colors-gray-100)"
                            : "var(--chakra-colors-gray-800)")
                        }
                        title={isStatic ? "preview links" : undefined}
                        key={`preview-links-${json.title}`}
                      />

                      {!isStatic && showOnChainScore && (
                        <ProfileOnChainScore profileAddress={json.owner} />
                      )}

                      {socialButtons && (
                        <Socials
                          json={json}
                          key={`social-buttons-${socials.length}`}
                          title={isStatic ? "preview socials" : undefined}
                        />
                      )}
                    </Stack>
                  </Box>
                </Flex>
              )}
            </Container>
          </>
        </Flex>
      </Flex>
    </>
  );
};

export default Preview;

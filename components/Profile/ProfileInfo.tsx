import {
  Flex,
  Box,
  Heading,
  Stack,
  Tooltip,
  IconButton,
  Center,
  Text,
} from "@chakra-ui/react";
import {
  avatarAtom,
  avatarShapeAtom,
  avatarSizeAtom,
  fontAtom,
  headerColorAtom,
  headerModeAtom,
  lightModeAtom,
  nameAtom,
  passportAtom,
  showDomainAtom,
  subtitleAtom,
  titleAtom,
} from "core/atoms";
import { useAtomValue } from "jotai";
import { TalentPassport } from "types";
import Avatar from "./Avatar";
import { LinkIcon } from "../logos";

interface Props {
  _title?: string;
  _subtitle?: string;
  _avatar?: string;
  _avatarShape?: string;
  _avatarSize?: string;
  _username?: string;
  _lightMode?: boolean;
  _showDomain?: boolean;
  _headerMode?: boolean;
  _headerColor?: string;
  _font?: string;
  _styles?: any;
  _passport?: any;
}

export default function ProfileInfo({
  _title,
  _subtitle,
  _avatar,
  _avatarShape,
  _avatarSize,
  _username,
  _lightMode,
  _showDomain,
  _headerMode,
  _headerColor,
  _font,
  _styles,
  _passport,
}: Props) {
  const atomHeaderMode = useAtomValue(headerModeAtom);
  const atomHeaderColor = useAtomValue(headerColorAtom);
  const atomAvatar = useAtomValue(avatarAtom);
  const atomTitle = useAtomValue(titleAtom);
  const atomSubtitle = useAtomValue(subtitleAtom);
  const atomUsername = useAtomValue(nameAtom);
  const atomPassport = useAtomValue(passportAtom);
  const atomShowDomain = useAtomValue(showDomainAtom);
  const atomAvatarShape = useAtomValue(avatarShapeAtom);
  const atomAvatarSize = useAtomValue(avatarSizeAtom);
  const atomLightMode = useAtomValue(lightModeAtom);
  const atomFont = useAtomValue(fontAtom);

  const headerMode = _headerMode ?? _styles?.headerMode ?? atomHeaderMode;
  const headerColor = _headerColor ?? _styles?.headerColor ?? atomHeaderColor;
  const avatar = _avatar ?? atomAvatar ?? "";
  const title = _title ?? atomTitle ?? "";
  const subtitle = _subtitle ?? atomSubtitle ?? "";
  const username = _username ?? atomUsername ?? "";
  const passport: TalentPassport | null = _passport ?? atomPassport ?? null;
  const showDomain = _showDomain ?? _styles?.showDomain ?? atomShowDomain;
  const avatarShape = _avatarShape ?? _styles?.avatarShape ?? atomAvatarShape;
  const avatarSize = _avatarSize ?? _styles?.avatarSize ?? atomAvatarSize;
  const lightMode = _lightMode ?? _styles?.lightMode ?? atomLightMode;
  const font = _font ?? _styles?.font ?? atomFont;

  const avatarDim =
    avatarSize === "sm" ? "80px" : avatarSize === "md" ? "132px" : "180px";
  const resolvedAvatar =
    avatar !== "" ? avatar : passport?.passport_profile?.image_url || "";
  const resolvedTitle =
    title !== "" ? title : passport?.passport_profile?.display_name || "";
  const resolvedSubtitle =
    subtitle !== "" ? subtitle : passport?.passport_profile?.location || "";

  return (
    <Flex
      gap={4}
      align="center"
      justify="center"
      w="100%"
      flexDir={headerMode ? "row" : "column"}
      bg={headerColor}
      rounded="2xl"
      mt={2}
      px={4}
      py={headerMode ? 3 : 5}
    >
      <Box maxW={avatarDim}>
        <Avatar
          url={resolvedAvatar}
          key={`avatar-${resolvedAvatar.slice(-24)}`}
          maxH={avatarDim}
          alt={`${username || "BaseTree"} avatar image`}
          shape={avatarShape}
          shadow="none"
          noanimate
        />
      </Box>

      <Stack
        textAlign={headerMode ? "left" : "center"}
        gap={headerMode ? 1 : 2}
        pb={1}
      >
        {resolvedTitle && (
          <Center gap={2} justifyContent={headerMode ? "start" : "center"}>
            <Heading
              fontWeight="bold"
              fontSize={headerMode ? "2xl" : "3xl"}
              fontFamily={font}
            >
              {resolvedTitle}
            </Heading>
            {passport && (
              <Tooltip
                borderRadius={4}
                label={
                  <Text p={2}>
                    {passport.verified
                      ? "Verified builder credential"
                      : "Unverified credential"}
                  </Text>
                }
                color="white"
                bgColor="black"
                fontFamily={font}
                placement="top"
                hasArrow
              >
                <IconButton
                  variant="outline"
                  border={0}
                  aria-label="verified-icon"
                  key={"is-verified-icon-" + (lightMode ? "light" : "dark")}
                >
                  <LinkIcon
                    type={
                      passport.verified
                        ? "RiVerifiedBadgeFill"
                        : "RiErrorWarningFill"
                    }
                  />
                </IconButton>
              </Tooltip>
            )}
          </Center>
        )}

        {resolvedSubtitle && (
          <Heading fontWeight="normal" fontSize="lg" fontFamily={font} opacity={0.85}>
            {resolvedSubtitle}
          </Heading>
        )}

        {showDomain && username && (
          <Center gap={2} justifyContent={headerMode ? "start" : "center"}>
            <Text
              fontWeight="600"
              fontSize="sm"
              fontFamily="mono"
              opacity={0.72}
              px={2.5}
              py={0.5}
              rounded="full"
              bg={lightMode ? "blackAlpha.100" : "whiteAlpha.100"}
            >
              {username.replace(".bst", "")}
            </Text>
          </Center>
        )}
      </Stack>
    </Flex>
  );
}

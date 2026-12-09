import { Button, Text, Link as ChakraLink, Box } from "@chakra-ui/react";
import {
  buttonBgColorAtom,
  fontAtom,
  lightModeAtom,
  roundAtom,
  variantAtom,
} from "core/atoms";
import { getColor, getColorSchemeName, withHttps } from "core/utils";
import { useAtomValue } from "jotai";
import { Styles } from "types";
import { LinkIcon } from "../logos";

interface Props {
  title: string;
  type: string;
  icon?: JSX.Element;
  url: string;
  styles?: Styles;
  onClick?: any;
}

export default function SimpleLink({
  title,
  icon,
  url,
  styles,
  onClick,
}: Props) {
  const atomRound = useAtomValue(roundAtom);
  const atomVariant = useAtomValue(variantAtom);
  const atomFont = useAtomValue(fontAtom);
  const atomButtonBg = useAtomValue(buttonBgColorAtom);
  const lightMode = useAtomValue(lightModeAtom);

  const round = styles?.round ?? atomRound;
  const variant = styles?.variant ?? atomVariant;
  const font = styles?.font ?? atomFont;
  const buttonBg = styles?.bg ?? atomButtonBg;
  const scheme = getColorSchemeName(buttonBg);
  const resolvedColor = getColor(variant, scheme, lightMode);

  return (
    <ChakraLink
      width="100%"
      href={onClick ? undefined : withHttps(url)}
      onClick={onClick ? () => onClick() : undefined}
      target={onClick ? "_self" : "_blank"}
      rel={onClick ? undefined : "noopener noreferrer"}
      _hover={{ textDecoration: "none" }}
      id={`Base-domains-${title}-link`}
    >
      <Button
        fontSize={
          styles?.size === "lg" ? "xl" : styles?.size === "md" ? "lg" : "md"
        }
        minHeight={
          styles?.size === "lg"
            ? "76px"
            : styles?.size === "sm"
            ? "44px"
            : "60px"
        }
        paddingY={3.5}
        rounded={round}
        variant={variant}
        colorScheme={scheme}
        color={resolvedColor}
        placeContent="center"
        placeItems="center"
        fontFamily={font}
        px={4}
        width="100%"
        transition="transform 0.15s ease"
        _hover={{ transform: "translateY(-1px)" }}
        _active={{ transform: "translateY(0)" }}
      >
        {icon && (
          <Box
            as="span"
            display="inline-flex"
            alignItems="center"
            color={resolvedColor}
            sx={{ "& svg": { color: "currentColor" } }}
          >
            {icon}
          </Box>
        )}
        <Text
          px={2}
          w="100%"
          textAlign="center"
          lineHeight={1.45}
          whiteSpace="normal"
          wordBreak="break-word"
        >
          {title}
        </Text>
        {!onClick && (
          <Box as="span" display="inline-flex" opacity={0.55}>
            <LinkIcon type="RiExternalLinkLine" size={18} color="currentColor" />
          </Box>
        )}
      </Button>
    </ChakraLink>
  );
}

import { type ReactElement } from "react";
import {
  ChakraProvider,
  extendTheme,
  type ThemeExtension,
} from "@chakra-ui/react";
import { useAtomValue } from "jotai";
import { localeAtom } from "core/atoms";
import { Direction } from "translations";
import "@fontsource/space-grotesk";
import "@fontsource/inter";
import "@fontsource/montserrat";
import "@fontsource/poppins";
import "@fontsource/lato";
import "@fontsource/audiowide";
import "@fontsource/black-ops-one";
import "@fontsource/luckiest-guy";
import "@fontsource/pixelify-sans";
import "@fontsource/dm-sans";
import "@fontsource/playfair-display";
import "@fontsource/space-mono";
import { controlThemes } from "./Theme/Controls";
import { buttonTheme } from "./Theme/Button";
import { colors } from "./Theme/Colors";

interface IThemeProvider {
  children: ReactElement;
}

const ThemeProvider = ({ children }: IThemeProvider) => {
  const locale = useAtomValue(localeAtom);
  const direction = getDirection(locale);

  const config = {
    initialColorMode: "dark",
    useSystemColorMode: false,
  };

  const fonts = {
    heading: `'Space Grotesk', 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif`,
    body: `'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif`,
    mono: `'Space Mono', ui-monospace, SFMono-Regular, monospace`,
  };

  const components = {
    ...controlThemes,
    Button: buttonTheme,
  };

  const styles = {
    global: (_props: ThemeExtension) => ({
      "html, body": {
        bg: "var(--bt-bg)",
        color: "var(--bt-ink)",
        fontFamily: fonts.body,
        WebkitFontSmoothing: "antialiased",
      },
    }),
  };

  const theme = extendTheme({
    config,
    styles,
    direction,
    fonts,
    components,
    colors,
  });

  return <ChakraProvider theme={theme}>{children}</ChakraProvider>;
};

export const getDirection = (locale: string) => {
  switch (locale) {
    default:
      return Direction.LeftToRight;
  }
};

export default ThemeProvider;

import { Box, Button, Flex, HStack, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import React from "react";
import ButtonColorPicker from "./ButtonColorPicker";
import ButtonRoundPicker from "./ButtonRoundPicker";
import ButtonVarianticker from "./ButtonVariantPicker";
import FontPicker from "./FontPicker";
import SelectColor from "./SelectColor";
import { useAtom } from "jotai";
import {
  bgColorAtom,
  buttonBgColorAtom,
  fontAtom,
  headerColorAtom,
  lightModeAtom,
  roundAtom,
  variantAtom,
} from "@/core/atoms";
import { checkGradientBrightness } from "@/core/utils";
import { THEME_PRESETS, ThemePreset } from "@/core/utils/constants";
import SettingsButton from "./SettingButton";

export default function ManageStylesBox() {
  const [bgColor, setBgColor] = useAtom(bgColorAtom);
  const [lightMode, setLightMode] = useAtom(lightModeAtom);
  const [headerColor, setHeaderColor] = useAtom(headerColorAtom);
  const [, setButtonBgColor] = useAtom(buttonBgColorAtom);
  const [variant, setVariant] = useAtom(variantAtom);
  const [, setRound] = useAtom(roundAtom);
  const [font, setFont] = useAtom(fontAtom);

  const setBg = (color: string) => {
    setBgColor(color);
    if (checkGradientBrightness(color) === "light") {
      setLightMode(true);
    } else if (checkGradientBrightness(color) === "dark") {
      setLightMode(false);
    }
  };

  const applyPreset = (preset: ThemePreset) => {
    setBgColor(preset.bgColor);
    setHeaderColor(preset.headerColor);
    setLightMode(preset.lightMode);
    setButtonBgColor(preset.buttonBgColor);
    setVariant(preset.variant);
    setRound(preset.round);
    setFont(preset.font);
  };

  return (
    <Stack
      spacing={4}
      p={5}
      rounded="14px"
      bg="var(--bt-surface)"
      border="1px solid var(--bt-border)"
    >
      {/* 1-Click Theme Presets */}
      <Stack spacing={2.5}>
        <Flex align="center" justify="space-between">
          <Text fontSize="13.5px" fontWeight="600" color="var(--bt-ink)">
            Theme presets
          </Text>
          <Text fontSize="12px" color="var(--bt-ink-muted)">
            Apply a starting style
          </Text>
        </Flex>
        <SimpleGrid columns={[2, 3]} gap={2}>
          {THEME_PRESETS.map((preset) => {
            const isMatch =
              bgColor === preset.bgColor &&
              variant === preset.variant &&
              font === preset.font;
            return (
              <Button
                key={preset.id}
                onClick={() => applyPreset(preset)}
                h="44px"
                px={3}
                justifyContent="flex-start"
                rounded="10px"
                bg={isMatch ? "rgba(0, 82, 255, 0.14)" : "var(--bt-bg)"}
                border="1px solid"
                borderColor={isMatch ? "var(--bt-accent)" : "var(--bt-border)"}
                color="var(--bt-ink)"
                _hover={{
                  bg: "var(--bt-surface-2)",
                  borderColor: "var(--bt-accent)",
                }}
              >
                <HStack spacing={2.5} w="100%">
                  <Box
                    w="18px"
                    h="18px"
                    rounded="full"
                    flexShrink={0}
                    background={preset.swatch}
                    border="1px solid rgba(255,255,255,0.28)"
                  />
                  <Text fontSize="12.5px" fontWeight="600" isTruncated>
                    {preset.label}
                  </Text>
                </HStack>
              </Button>
            );
          })}
        </SimpleGrid>
      </Stack>

      <Box pt={2} borderTop="1px solid var(--bt-border)">
        <SelectColor
          title="Background color"
          withTitle
          top
          value={bgColor}
          defaultMode="gradient"
          setValue={setBg}
        />
        <SelectColor
          title="Header color"
          withTitle
          value={headerColor}
          setValue={setHeaderColor}
        />
        <SettingsButton
          title="Dark text for light backgrounds"
          value={lightMode}
          setValue={setLightMode}
        />
      </Box>

      <ButtonVarianticker />
      <ButtonColorPicker />
      <ButtonRoundPicker />
      <FontPicker />
    </Stack>
  );
}

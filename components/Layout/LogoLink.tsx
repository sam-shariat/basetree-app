import { Flex, Text } from "@chakra-ui/react";
import { Logo } from "components/logos";
import NextLink from "next/link";

export default function LogoLink() {
  return (
    <NextLink href="/" style={{ textDecoration: "none" }}>
      <Flex
        id="header-logo"
        align="center"
        gap={[2, 2.5]}
        py={1}
        px={1}
        rounded="lg"
        transition="opacity 0.15s ease"
        _hover={{ opacity: 0.88 }}
      >
        <Logo w="28px" h="28px" />
        <Text
          fontFamily="heading"
          fontWeight="700"
          fontSize={["18px", "20px"]}
          letterSpacing="-0.03em"
          color="var(--bt-ink)"
        >
          BaseTree
        </Text>
      </Flex>
    </NextLink>
  );
}

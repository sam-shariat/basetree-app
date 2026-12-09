import { Box, Container, Link, Text } from "@chakra-ui/react";
import NextLink from "next/link";
import { roundAtom, lightModeAtom } from "core/atoms";
import { useAtomValue } from "jotai";
import { Logo } from "components/logos";

export default function ProfileFooter() {
  const round = useAtomValue(roundAtom);
  const lightMode = useAtomValue(lightModeAtom);

  return (
    <Box
      as="footer"
      width={["100%", "100%", "md", "lg", "xl", "2xl"]}
      py={3.5}
      color={lightMode ? "var(--dark)" : "var(--light)"}
      backgroundColor={lightMode ? "blackAlpha.100" : "whiteAlpha.100"}
      my={10}
      rounded={round}
    >
      <Container
        gap={2}
        maxW="100%"
        display="flex"
        justifyContent="center"
        alignItems="center"
        fontSize="sm"
      >
        <Text opacity={0.75}>Powered by</Text>
        <Logo w="20px" h="20px" />
        <Link
          as={NextLink}
          id="app-footer"
          href="/"
          fontWeight="700"
          _hover={{ textDecoration: "underline" }}
        >
          BaseTree
        </Link>
      </Container>
    </Box>
  );
}

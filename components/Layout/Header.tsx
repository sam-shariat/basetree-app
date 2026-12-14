import {
  Box,
  Button,
  Container,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  HStack,
  IconButton,
  Stack,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { ConnectWalletButton } from "components/walletConnect";
import { LinkIcon } from "components/logos";
import LogoLink from "./LogoLink";
import Footer from "./Footer";

const NAV_ITEMS = [
  { label: "Explore", href: "/explore" },
  { label: "Claim", href: "/app" },
  { label: "Pricing", href: "/#pricing" },
  { label: "My Basenames", href: "/names" },
];

export default function Header() {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { pathname } = useRouter();

  return (
    <Box
      as="header"
      position="sticky"
      top={0}
      zIndex={1000}
      w="100%"
      bg="rgba(8, 11, 16, 0.86)"
      backdropFilter="blur(14px)"
      borderBottom="1px solid var(--bt-border)"
    >
      <Container maxW="1200px" px={[4, 6, 8]} h="68px">
        <Flex h="100%" align="center" justify="space-between" gap={[2, 4]}>
          <Flex align="center" gap={[4, 6, 10]}>
            <LogoLink />

            <HStack as="nav" aria-label="Primary" spacing={1} display={["none", "none", "flex"]}>
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Button
                    key={item.href}
                    as={NextLink}
                    href={item.href}
                    variant="ghost"
                    size="sm"
                    h="38px"
                    px={4}
                    rounded="10px"
                    fontWeight={active ? "600" : "500"}
                    fontSize="15px"
                    color={active ? "var(--bt-ink)" : "var(--bt-ink-muted)"}
                    bg={active ? "var(--bt-surface-2)" : "transparent"}
                    _hover={{
                      color: "var(--bt-ink)",
                      bg: "var(--bt-surface-2)",
                    }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </HStack>
          </Flex>

          <HStack spacing={[2, 2.5]}>
            <Box
              display={["none", "none", "flex"]}
              alignItems="center"
              gap={1.5}
              px={2.5}
              py={1}
              rounded="full"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              fontSize="xs"
              fontFamily="mono"
              color="var(--bt-ink-muted)"
            >
              <Box w="6px" h="6px" rounded="full" bg="var(--bt-accent)" />
              Base
            </Box>

            <ConnectWalletButton />

            <IconButton
              display={["inline-flex", "inline-flex", "none"]}
              h="44px" minW="44px"
              aria-label="Open menu"
              aria-expanded={isOpen}
              variant="ghost"
              onClick={onOpen}
              rounded="10px"
              size="md"
              color="var(--bt-ink)"
              bg="var(--bt-surface)"
              border="1px solid var(--bt-border)"
              _hover={{ bg: "var(--bt-surface-2)" }}
              icon={<LinkIcon type="RiMenuLine" size={20} />}
            />
          </HStack>
        </Flex>
      </Container>

      <Drawer onClose={onClose} isOpen={isOpen} size="xs" placement="right">
        <DrawerOverlay bg="rgba(0, 0, 0, 0.72)" backdropFilter="blur(4px)" />
        <DrawerContent bg="var(--bt-surface)" borderLeft="1px solid var(--bt-border)">
          <DrawerHeader
            display="flex"
            alignItems="center"
            justifyContent="space-between"
            px={5}
            py={4}
            borderBottom="1px solid var(--bt-border)"
          >
            <LogoLink />
            <IconButton
              variant="ghost"
              aria-label="Close menu"
              onClick={onClose}
              rounded="10px"
              size="sm"
              color="var(--bt-ink-muted)"
              _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
              icon={<LinkIcon type="close" size={20} />}
            />
          </DrawerHeader>
          <DrawerBody px={4} py={5}>
            <Stack spacing={1.5}>
              {[
                { label: "Home", href: "/" },
                ...NAV_ITEMS,
                { label: "Terms of Use", href: "/terms" },
                { label: "Privacy Policy", href: "/privacy" },
              ].map((item) => {
                const active = pathname === item.href;
                return (
                  <Button
                    key={item.href}
                    as={NextLink}
                    href={item.href}
                    onClick={onClose}
                    variant="ghost"
                    justifyContent="flex-start"
                    h="44px"
                    px={3.5}
                    rounded="10px"
                    fontWeight={active ? "600" : "500"}
                    color={active ? "var(--bt-ink)" : "var(--bt-ink-muted)"}
                    bg={active ? "var(--bt-surface-2)" : "transparent"}
                    _hover={{ color: "var(--bt-ink)", bg: "var(--bt-surface-2)" }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </Stack>
          </DrawerBody>
          <DrawerFooter borderTop="1px solid var(--bt-border)" px={4} py={4}>
            <Footer compact />
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </Box>
  );
}

import React from "react";
import { Box } from "@chakra-ui/react";
import { useRouter } from "next/router";
import Header from "./Header";
import Footer from "./Footer";

type Props = {
  children: React.ReactNode;
};

const Layout = ({ children }: Props) => {
  const { pathname } = useRouter();
  const isStandalonePage =
    pathname === "/[name]" ||
    pathname.startsWith("/name/") ||
    pathname.includes("[name]") ||
    pathname.includes("auth");

  if (isStandalonePage) {
    return <>{children}</>;
  }

  return (
    <Box minH="100vh" display="flex" flexDirection="column" bg="var(--bt-bg)">
      <Header />
      <Box flex="1" display="flex" flexDirection="column">
        {children}
      </Box>
      <Footer />
    </Box>
  );
};

export default Layout;

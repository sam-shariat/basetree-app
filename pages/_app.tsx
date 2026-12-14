import { useEffect, useState } from "react";
import type { AppProps } from "next/app";
import { useRouter } from "next/router";
import "@coinbase/onchainkit/styles.css";
import { OnchainKitProvider } from "@coinbase/onchainkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { base } from "wagmi/chains";
import ThemeProvider from "components/Provider/ThemeProvider";
import Layout from "components/Layout";
import { useDirectionSetter } from "core/lib/hooks/use-directionSetter";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/next";
import { wagmiConfig } from "core/lib/wagmi";
import WalletStateSync from "components/walletConnect/WalletStateSync";
import { CoinDefs } from "components/TokenLogo";
import { captureReferralFromUrl } from "core/lib/billing/referralClient";
import "../styles/globals.css";
import "intro.js/introjs.css";

function MyApp({ Component, pageProps }: AppProps) {
  useDirectionSetter();
  const router = useRouter();
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  const [queryClient] = useState(() => new QueryClient());

  useEffect(() => {
    captureReferralFromUrl();
  }, [router.asPath]);

  return (
    <ThemeProvider>
      <WagmiProvider config={wagmiConfig} reconnectOnMount>
        <QueryClientProvider client={queryClient}>
          <OnchainKitProvider
            chain={base}
            apiKey={process.env.NEXT_PUBLIC_ONCHAINKIT_API_KEY}
            config={{
              appearance: {
                name: "BaseTree",
                logo: "/logos/logo.png",
                mode: "dark",
                theme: "base",
              },
              wallet: {
                display: "modal",
              },
            }}
          >
            <CoinDefs />
            <WalletStateSync />
            <Layout>
              <Component {...pageProps} />
              <Analytics />
              {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
            </Layout>
          </OnchainKitProvider>
        </QueryClientProvider>
      </WagmiProvider>
    </ThemeProvider>
  );
}

export default MyApp;

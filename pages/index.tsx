import type { NextPage } from "next";
import Head from "next/head";
import {
  SITE_DESCRIPTION,
  SITE_URL,
  SITE_TITLE,
  SITE_KEYWORDS,
} from "core/utils/constants";
import { Seo } from "components/Layout/Seo";
import HeroSection from "components/sections/HeroSection";
import FeaturesSection from "components/sections/FeaturesSection";
import { FAQ_SCHEMA_ITEMS } from "components/ui/FAQ";
import { buildHomeJsonLd } from "core/lib/ai/rootDiscovery";

const Home: NextPage = () => {
  const ogImage = `${SITE_URL}api/og?title=${encodeURIComponent(
    SITE_TITLE
  )}&subtitle=${encodeURIComponent(SITE_DESCRIPTION)}`;
  const jsonLdGraph = buildHomeJsonLd(SITE_URL, FAQ_SCHEMA_ITEMS);

  return (
    <>
      <Head>
        <meta name="description" content={SITE_DESCRIPTION} />
        <meta name="keywords" content={SITE_KEYWORDS} />
        <meta name="author" content="BaseTree" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={SITE_TITLE} />
        <meta name="twitter:description" content={SITE_DESCRIPTION} />
        <meta name="twitter:image" content={ogImage} />
        <link rel="icon" type="image/png" href="/logos/logo.png" />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png?v=0.0.2"
        />
        <link rel="shortcut icon" href="/favicon.ico?v=0.0.2" />
        <link rel="mask-icon" href="/safari-pinned-tab.svg" color="#007bff" />
        <meta name="apple-mobile-web-app-title" content="BaseTree" />
        <meta name="application-name" content="BaseTree" />
        <meta name="msapplication-TileColor" content="#007bff" />
        <meta name="theme-color" content="#007bff" />

        {/* farcaster frame */}
        <meta property="fc:frame" content="vNext" />
        <meta property="fc:frame:image" content={`${SITE_URL}frames/home.png`} />
        <meta name="fc:frame:button:1" content={`What is Basetree?`} />
        <meta name="fc:frame:button:1:action" content="link" />
        <meta name="fc:frame:button:1:target" content={SITE_URL} />
        <meta name="fc:frame:button:2" content={`Check My Basetree`} />
        <meta name="fc:frame:button:2:action" content="post" />
        <meta name="fc:frame:button:2:target" content={`${SITE_URL}api/frames`} />
        <meta name="fc:frame:button:3" content={`Manage My Basetrees`} />
        <meta name="fc:frame:button:3:action" content="link" />
        <meta name="fc:frame:button:3:target" content={`${SITE_URL}names`} />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdGraph) }}
        />
      </Head>
      <Seo />
      <HeroSection />
      <FeaturesSection />
    </>
  );
};

export default Home;

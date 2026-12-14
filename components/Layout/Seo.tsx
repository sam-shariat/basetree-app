import React from 'react';
import {
  SITE_DESCRIPTION,
  SITE_FULL_DESCRIPTION,
  SITE_TITLE,
  SITE_URL,
  SOCIAL_TWITTER,
} from 'core/utils/constants';
import { DefaultSeo } from 'next-seo';

interface Props {
  title?: string;
  description?: string;
}

export function Seo({title = SITE_TITLE,description = SITE_DESCRIPTION}: Props) {
  const origin = SITE_URL;
  const ogImage = `${SITE_URL}api/og?title=${encodeURIComponent(
    title
  )}&subtitle=${encodeURIComponent(description)}`;
  return (
    <DefaultSeo
      title={title}
      defaultTitle={title}
      titleTemplate={`%s | ${description}`}
      description={SITE_FULL_DESCRIPTION}
      canonical={origin}
      themeColor={'#080B10'}
      defaultOpenGraphImageWidth={1200}
      defaultOpenGraphImageHeight={630}
      openGraph={{
        type: 'website',
        siteName: SITE_TITLE,
        url: origin,
        description: SITE_FULL_DESCRIPTION,
        defaultImageHeight: 630,
        defaultImageWidth: 1200,
        title: SITE_TITLE,
        images: [
          {
            url: ogImage,
            alt: `${SITE_TITLE} Open Graph Image`,
            width: 1200,
            height: 630,
            secureUrl: ogImage,
            type: 'image/png'
          }
        ]
      }}
      twitter={{
        handle: `@${SOCIAL_TWITTER}`,
        site: `@${SOCIAL_TWITTER}`,
        cardType: 'summary_large_image',
      }}
      additionalLinkTags={[
        {
          rel: 'icon',
          href: `/logos/logo.png`,
        },
        {
          rel: 'apple-touch-icon',
          href: `/logos/logo.png`,
          sizes: '76x76',
        },
        {
          rel: 'manifest',
          href: '/manifest.json',
        }
      ]}
    />
  );
}

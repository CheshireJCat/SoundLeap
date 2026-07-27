import type { ReactNode } from "react";
import { Helmet, HelmetProvider } from "react-helmet-async";
import type { Language } from "@/i18n/config";

const SITE_URL = "https://toker.top";

export const PageMeta = ({
  title,
  description,
  language,
  path = "/",
  pageType = "game",
  indexable = true,
}: {
  title: string;
  description: string;
  language: Language;
  path?: string;
  pageType?: "website" | "article" | "game";
  indexable?: boolean;
}) => {
  const isEnglish = language === "en";
  const normalizedPath =
    path === "/"
      ? "/"
      : `${path.startsWith("/") ? path : `/${path}`}`.replace(/\/?$/, "/");
  const localizedPath = isEnglish
    ? normalizedPath === "/"
      ? "/en/"
      : `/en${normalizedPath}`
    : normalizedPath;
  const canonicalUrl = `${SITE_URL}${localizedPath}`;
  const chineseUrl = `${SITE_URL}${normalizedPath}`;
  const englishUrl = `${SITE_URL}${normalizedPath === "/" ? "/en/" : `/en${normalizedPath}`}`;
  const imageAlt = isEnglish
    ? "SoundLeap voice-powered platform adventure home screen"
    : "声跃奇境声音控制横版冒险游戏首页";
  const webPageType = pageType === "article" ? "Article" : "WebPage";
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "SoundLeap",
        alternateName: "声跃奇境",
        inLanguage: ["zh-CN", "en"],
      },
      ...(pageType === "game" || pageType === "website"
        ? [
            {
              "@type": ["VideoGame", "WebApplication"],
              "@id": `${SITE_URL}/#game`,
              url: `${SITE_URL}/play/`,
              name: isEnglish ? "SoundLeap" : "声跃奇境 SoundLeap",
              alternateName: isEnglish ? "声跃奇境" : "SoundLeap",
              description,
              inLanguage: language,
              applicationCategory: "GameApplication",
              applicationSubCategory: "Platform game",
              operatingSystem: "Any operating system with a modern web browser",
              browserRequirements:
                "Requires JavaScript. Microphone input is optional; keyboard and touch controls are supported.",
              gamePlatform: "Web browser",
              playMode: "SinglePlayer",
              genre: ["Platform game", "Runner game", "Voice-controlled game"],
              isAccessibleForFree: true,
              image: `${SITE_URL}/og-cover.png`,
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "USD",
                availability: "https://schema.org/InStock",
              },
              featureList: isEnglish
                ? [
                    "Continuous voice-volume jump control",
                    "Keyboard and touch fallback controls",
                    "Three campaign acts",
                    "Endless challenge and leaderboard",
                    "Local-only microphone analysis",
                  ]
                : [
                    "连续声音音量控制跳跃",
                    "空格键和触摸备用操作",
                    "三幕剧情关卡",
                    "无尽挑战与排行榜",
                    "麦克风音频仅在本地分析",
                  ],
            },
          ]
        : []),
      {
        "@type": webPageType,
        "@id": `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: title,
        description,
        inLanguage: language,
        image: `${SITE_URL}/og-cover.png`,
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
    ],
  };

  return (
    <Helmet htmlAttributes={{ lang: language }}>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta
        name="robots"
        content={
          indexable
            ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
            : "noindex, follow"
        }
      />
      <meta name="application-name" content="SoundLeap" />
      <link rel="canonical" href={canonicalUrl} />
      <link rel="alternate" hrefLang="zh-CN" href={chineseUrl} />
      <link rel="alternate" hrefLang="en" href={englishUrl} />
      <link rel="alternate" hrefLang="x-default" href={chineseUrl} />
      <meta
        property="og:type"
        content={pageType === "article" ? "article" : "website"}
      />
      <meta property="og:site_name" content="SoundLeap" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:locale" content={isEnglish ? "en_US" : "zh_CN"} />
      <meta
        property="og:locale:alternate"
        content={isEnglish ? "zh_CN" : "en_US"}
      />
      <meta property="og:image" content={`${SITE_URL}/og-cover.png`} />
      <meta property="og:image:width" content="1440" />
      <meta property="og:image:height" content="900" />
      <meta property="og:image:alt" content={imageAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={`${SITE_URL}/og-cover.png`} />
      <script type="application/ld+json">
        {JSON.stringify(structuredData)}
      </script>
    </Helmet>
  );
};

export const AppWrapper = ({ children }: { children: ReactNode }) => (
  <HelmetProvider>{children}</HelmetProvider>
);

export default PageMeta;

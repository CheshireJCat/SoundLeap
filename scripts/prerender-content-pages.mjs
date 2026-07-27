import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const projectRoot = process.cwd();
const distDir = path.join(projectRoot, "dist");
const contentPath = path.join(projectRoot, "src/content/siteContent.json");
const content = JSON.parse(await readFile(contentPath, "utf8"));

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const basePath = (value) => {
  const normalized = value === "/" ? "/" : `/${value.replace(/^\/+|\/+$/g, "")}/`;
  return normalized;
};

const localizePath = (language, value) => {
  const normalized = basePath(value);
  if (language === "zh-CN") return normalized;
  return normalized === "/" ? "/en/" : `/en${normalized}`;
};

const absoluteUrl = (language, value) =>
  `https://toker.top${localizePath(language, value)}`;

const renderMark = () =>
  '<span class="site-mark" aria-hidden="true"><i></i><i></i><b></b></span>';

const renderHeader = (language, site, pagePath = "/", overlay = false) => {
  const nav = site.nav;
  const links = [
    [nav.guide, "/guide/how-to-play/"],
    [nav.levels, "/levels/windlisten-meadow/"],
    [nav.about, "/about/"],
  ];
  const otherLanguage = language === "zh-CN" ? "en" : "zh-CN";
  return `<header class="site-header${overlay ? " is-overlay" : ""}">
    <a class="site-brand" href="${localizePath(language, "/")}">${renderMark()}<span><strong>${escapeHtml(site.name)}</strong><small>${escapeHtml(site.alternateName)}</small></span></a>
    <nav class="site-nav" aria-label="${escapeHtml(nav.home)}">${links.map(([label, url]) => `<a href="${localizePath(language, url)}">${escapeHtml(label)}</a>`).join("")}</nav>
    <div class="site-header-actions"><a class="site-language" href="${localizePath(otherLanguage, pagePath)}">${escapeHtml(nav.language)}</a><a class="site-play-link" href="${localizePath(language, "/play/")}">${escapeHtml(nav.play)}</a></div>
  </header>`;
};

const renderFooter = (language, site) => `<footer class="content-footer">
  <div class="content-footer-brand">${renderMark()}<div><strong>${escapeHtml(site.name)}</strong><p>${escapeHtml(site.footer)}</p></div></div>
  <nav><a href="${localizePath(language, "/privacy/")}">${escapeHtml(site.nav.privacy)}</a><a href="${localizePath(language, "/contact/")}">${escapeHtml(site.nav.contact)}</a><a href="https://github.com/CheshireJCat/SoundLeap">GitHub</a></nav>
  <small>© ${new Date().getFullYear()} SoundLeap</small>
</footer>`;

const renderHome = (language) => {
  const site = content.site[language];
  const home = content.home[language];
  return `<div class="content-site landing-page">
    <section class="landing-hero" aria-labelledby="landing-title"><img src="/og-cover.png" alt=""><div class="landing-hero-shade" aria-hidden="true"></div>${renderHeader(language, site, "/", true)}
      <div class="landing-hero-copy"><p class="content-eyebrow">${escapeHtml(home.eyebrow)}</p><h1 id="landing-title">${escapeHtml(home.title)}</h1><p class="landing-lead">${escapeHtml(home.lead)}</p><div class="landing-actions"><a class="content-primary-action" href="${localizePath(language, "/play/")}">${escapeHtml(home.primaryCta)}</a><a class="content-secondary-action" href="${localizePath(language, "/guide/how-to-play/")}">${escapeHtml(home.secondaryCta)}</a></div></div>
    </section>
    <main>
      <section id="story" class="story-section content-section-shell"><div class="section-index">01</div><div class="section-heading"><p class="content-eyebrow">${escapeHtml(home.introEyebrow)}</p><h2>${escapeHtml(home.introTitle)}</h2></div><div class="story-copy">${home.introParagraphs.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}</div></section>
      <section class="rhythm-section"><div class="content-section-shell"><p class="content-eyebrow">${escapeHtml(home.stepsTitle)}</p><div class="rhythm-steps">${home.steps.map((step) => `<article><span>${escapeHtml(step.number)}</span><h3>${escapeHtml(step.title)}</h3><p>${escapeHtml(step.body)}</p></article>`).join("")}</div></div></section>
      <section class="levels-section content-section-shell"><div class="section-index">02</div><div class="section-heading is-wide"><p class="content-eyebrow">${escapeHtml(home.levelsEyebrow)}</p><h2>${escapeHtml(home.levelsTitle)}</h2></div><div class="level-editorial-list">${home.levels.map((level) => `<a href="${localizePath(language, level.path)}"><span class="level-editorial-number">${escapeHtml(level.number)}</span><span class="level-editorial-name"><strong>${escapeHtml(level.name)}</strong><small>${escapeHtml(level.subtitle)}</small></span><span class="level-editorial-body">${escapeHtml(level.body)}</span><span>→</span></a>`).join("")}</div></section>
      <section class="trust-section"><div class="content-section-shell trust-layout"><div class="trust-orbit" aria-hidden="true"><i></i><i></i><i></i></div><div><p class="content-eyebrow">${escapeHtml(home.trustEyebrow)}</p><h2>${escapeHtml(home.trustTitle)}</h2><p>${escapeHtml(home.trustBody)}</p><ul>${home.trustPoints.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul></div></div></section>
      <section class="guides-section content-section-shell"><div class="section-index">03</div><div class="section-heading is-wide"><p class="content-eyebrow">FIELD NOTES</p><h2>${escapeHtml(home.guidesTitle)}</h2></div><div class="guide-editorial-list">${home.guides.map((guide) => `<a href="${localizePath(language, guide.path)}"><small>${escapeHtml(guide.label)}</small><strong>${escapeHtml(guide.title)}</strong><span>${escapeHtml(guide.description)}</span><span>→</span></a>`).join("")}</div></section>
      <section class="landing-final"><div><p class="content-eyebrow">READY</p><h2>${escapeHtml(home.finalTitle)}</h2><p>${escapeHtml(home.finalBody)}</p><a class="content-primary-action" href="${localizePath(language, "/play/")}">${escapeHtml(home.finalCta)}</a></div></section>
    </main>${renderFooter(language, site)}
  </div>`;
};

const renderLinks = (language, links = []) =>
  links.length === 0
    ? ""
    : `<div class="article-links">${links
        .map((link) => {
          const target = /^https?:\/\//.test(link.url)
            ? link.url
            : localizePath(language, link.url);
          return `<a href="${escapeHtml(target)}">${escapeHtml(link.label)} →</a>`;
        })
        .join("")}</div>`;

const renderArticle = (definition, language) => {
  const site = content.site[language];
  const page = definition[language];
  const facts = page.facts
    ? `<dl class="article-facts">${page.facts.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>`
    : "";
  return `<div class="content-site article-page">${renderHeader(language, site, definition.path)}<main>
    <header class="article-hero"><div class="article-hero-image" aria-hidden="true"></div><div class="article-hero-inner"><a class="article-back" href="${localizePath(language, "/")}">← ${escapeHtml(site.nav.home)}</a><p class="content-eyebrow">${escapeHtml(page.category)}</p><h1>${escapeHtml(page.title)}</h1><p class="article-intro">${escapeHtml(page.intro)}</p><span class="article-reading-time">${escapeHtml(page.readingTime)}</span></div></header>
    <div class="article-layout"><aside class="article-toc"><span>CONTENTS</span>${page.sections.map((section, index) => `<a href="#section-${index + 1}"><small>${String(index + 1).padStart(2, "0")}</small>${escapeHtml(section.title)}</a>`).join("")}</aside>
    <article class="article-body">${facts}${page.sections.map((section, index) => `<section id="section-${index + 1}"><span class="article-section-number">${String(index + 1).padStart(2, "0")}</span><h2>${escapeHtml(section.title)}</h2>${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}${section.bullets ? `<ul>${section.bullets.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join("")}</ul>` : ""}${renderLinks(language, section.links)}</section>`).join("")}<div class="article-end"><p>${escapeHtml(site.tagline)}</p><a href="${localizePath(language, "/play/")}">${escapeHtml(site.nav.play)} →</a></div></article></div>
    </main>${renderFooter(language, site)}</div>`;
};

const renderPlay = (language) => {
  const site = content.site[language];
  const home = content.home[language];
  return `<div class="voice-game-page"><main class="opening-scene"><div class="title-lockup"><p class="opening-kicker">${escapeHtml(home.eyebrow)}</p><h1>${escapeHtml(site.name)}</h1><p class="opening-subtitle">${escapeHtml(site.tagline)}</p><p class="opening-summary">${escapeHtml(home.lead)}</p><p><a class="game-site-return" href="${localizePath(language, "/")}">${escapeHtml(site.nav.home)}</a></p></div></main></div>`;
};

const renderNotFound = (language) => {
  const site = content.site[language];
  const title = language === "en" ? "This path has gone quiet" : "这条路已经没有回声";
  const description = language === "en"
    ? "The page may have moved or never existed. Return to SoundLeap and choose another path."
    : "页面可能已经移动，或者从未存在。返回声跃奇境，重新选择一条路。";
  return `<div class="content-site not-found-page">${renderHeader(language, site, "/")}<main><p>404</p><h1>${escapeHtml(title)}</h1><span>${escapeHtml(description)}</span><a href="${localizePath(language, "/")}">← ${escapeHtml(site.nav.home)}</a></main>${renderFooter(language, site)}</div>`;
};

const replaceTag = (html, matcher, replacement) =>
  matcher.test(html) ? html.replace(matcher, replacement) : html;

const patchDocument = (template, options) => {
  const {
    language,
    path: pagePath,
    title,
    description,
    body,
    pageType = "website",
    indexable = true,
  } = options;
  const canonical = absoluteUrl(language, pagePath);
  const chinese = absoluteUrl("zh-CN", pagePath);
  const english = absoluteUrl("en", pagePath);
  const robots = indexable
    ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
    : "noindex, follow";
  let html = template.replace(/<html\s+lang="[^"]+">/, `<html lang="${language}">`);
  html = replaceTag(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = replaceTag(html, /<meta\s+name="description"[^>]*>/, `<meta name="description" content="${escapeHtml(description)}" />`);
  html = replaceTag(html, /<meta\s+name="robots"[^>]*>/, `<meta name="robots" content="${robots}" />`);
  html = replaceTag(html, /<meta\s+name="googlebot"[^>]*>/, `<meta name="googlebot" content="${robots}" />`);
  html = replaceTag(html, /<link\s+rel="canonical"[^>]*>/, `<link rel="canonical" href="${canonical}" />`);
  html = replaceTag(html, /<link\s+rel="alternate"\s+hreflang="zh-CN"[^>]*>/, `<link rel="alternate" hreflang="zh-CN" href="${chinese}" />`);
  html = replaceTag(html, /<link\s+rel="alternate"\s+hreflang="en"[^>]*>/, `<link rel="alternate" hreflang="en" href="${english}" />`);
  html = replaceTag(html, /<link\s+rel="alternate"\s+hreflang="x-default"[^>]*>/, `<link rel="alternate" hreflang="x-default" href="${chinese}" />`);
  html = replaceTag(html, /<meta\s+property="og:type"[^>]*>/, `<meta property="og:type" content="${pageType === "article" ? "article" : "website"}" />`);
  html = replaceTag(html, /<meta\s+property="og:title"[^>]*>/, `<meta property="og:title" content="${escapeHtml(title)}" />`);
  html = replaceTag(html, /<meta\s+property="og:description"[^>]*>/, `<meta property="og:description" content="${escapeHtml(description)}" />`);
  html = replaceTag(html, /<meta\s+property="og:url"[^>]*>/, `<meta property="og:url" content="${canonical}" />`);
  html = replaceTag(html, /<meta\s+name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`);
  html = replaceTag(html, /<meta\s+name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${escapeHtml(description)}" />`);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://toker.top/#website",
        url: "https://toker.top/",
        name: "SoundLeap",
        alternateName: "声跃奇境",
        inLanguage: ["zh-CN", "en"],
      },
      {
        "@type": pageType === "article" ? "Article" : "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: title,
        description,
        inLanguage: language,
        image: "https://toker.top/og-cover.png",
        isPartOf: { "@id": "https://toker.top/#website" },
      },
    ],
  };
  html = html.replace(
    /\s*<script\s+type="application\/ld\+json"\s+data-static-seo="true">[\s\S]*?<\/script>/,
    "",
  );
  html = html.replace(
    "</head>",
    `  <script type="application/ld+json" data-static-seo="true">${JSON.stringify(structuredData).replaceAll("<", "\\u003c")}</script>\n  </head>`,
  );
  html = html.replace(
    /<!--app-static-start-->[\s\S]*?<!--app-static-end-->/,
    `<!--app-static-start-->${body}<!--app-static-end-->`,
  );
  return html;
};

const templates = {
  "zh-CN": await readFile(path.join(distDir, "index.html"), "utf8"),
  en: await readFile(path.join(distDir, "en/index.html"), "utf8"),
};

const writePage = async (language, pagePath, html) => {
  const localized = localizePath(language, pagePath);
  const directory = path.join(distDir, localized.replace(/^\/+|\/+$/g, ""));
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, "index.html"), html);
};

for (const language of ["zh-CN", "en"]) {
  const home = content.home[language];
  const homeHtml = patchDocument(templates[language], {
    language,
    path: "/",
    title: home.metaTitle,
    description: home.description,
    body: renderHome(language),
  });
  const homePath = language === "en" ? path.join(distDir, "en/index.html") : path.join(distDir, "index.html");
  await writeFile(homePath, homeHtml);

  for (const definition of content.pages) {
    const page = definition[language];
    const html = patchDocument(templates[language], {
      language,
      path: definition.path,
      title: `${page.title} · ${content.site[language].name}`,
      description: page.description,
      body: renderArticle(definition, language),
      pageType: "article",
    });
    await writePage(language, definition.path, html);
  }

  const playHtml = patchDocument(templates[language], {
    language,
    path: "/play/",
    title: language === "en" ? "Play SoundLeap" : "游玩声跃奇境",
    description: home.description,
    body: renderPlay(language),
    indexable: false,
  });
  await writePage(language, "/play/", playHtml);
}

const notFoundHtml = patchDocument(templates["zh-CN"], {
  language: "zh-CN",
  path: "/404/",
  title: "404 · 声跃奇境",
  description: "页面可能已经移动，或者从未存在。返回声跃奇境，重新选择一条路。",
  body: renderNotFound("zh-CN"),
  indexable: false,
});
await writeFile(path.join(distDir, "404.html"), notFoundHtml);

const sitemapPaths = ["/", ...content.pages.map((page) => page.path)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapPaths
  .flatMap((pagePath) =>
    ["zh-CN", "en"].map((language) => `  <url>
    <loc>${absoluteUrl(language, pagePath)}</loc>
    <lastmod>2026-07-27</lastmod>
    <xhtml:link rel="alternate" hreflang="zh-CN" href="${absoluteUrl("zh-CN", pagePath)}" />
    <xhtml:link rel="alternate" hreflang="en" href="${absoluteUrl("en", pagePath)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${absoluteUrl("zh-CN", pagePath)}" />
  </url>`),
  )
  .join("\n")}
</urlset>
`;
await writeFile(path.join(distDir, "sitemap.xml"), sitemap);

console.log(`Prerendered ${content.pages.length * 2 + 5} localized pages.`);

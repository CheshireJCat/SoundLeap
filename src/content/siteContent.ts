import rawContent from "./siteContent.json";
import type { Language } from "@/i18n/config";

export interface SiteNavigation {
  home: string;
  guide: string;
  levels: string;
  about: string;
  play: string;
  privacy: string;
  contact: string;
  language: string;
}

export interface SiteCopy {
  name: string;
  alternateName: string;
  tagline: string;
  nav: SiteNavigation;
  footer: string;
}

export interface HomeStep {
  number: string;
  title: string;
  body: string;
}

export interface HomeLevel {
  number: string;
  name: string;
  subtitle: string;
  body: string;
  path: string;
}

export interface HomeGuide {
  label: string;
  title: string;
  description: string;
  path: string;
}

export interface HomeCopy {
  metaTitle: string;
  description: string;
  eyebrow: string;
  title: string;
  lead: string;
  primaryCta: string;
  secondaryCta: string;
  introEyebrow: string;
  introTitle: string;
  introParagraphs: string[];
  stepsTitle: string;
  steps: HomeStep[];
  levelsEyebrow: string;
  levelsTitle: string;
  levels: HomeLevel[];
  trustEyebrow: string;
  trustTitle: string;
  trustBody: string;
  trustPoints: string[];
  guidesTitle: string;
  guides: HomeGuide[];
  finalTitle: string;
  finalBody: string;
  finalCta: string;
}

export interface ContentLink {
  label: string;
  url: string;
}

export interface ContentSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  links?: ContentLink[];
}

export interface ContentPageCopy {
  category: string;
  title: string;
  description: string;
  intro: string;
  readingTime: string;
  facts?: [string, string][];
  sections: ContentSection[];
}

export interface ContentPageDefinition {
  id: string;
  path: string;
  "zh-CN": ContentPageCopy;
  en: ContentPageCopy;
}

interface SiteContent {
  site: Record<Language, SiteCopy>;
  home: Record<Language, HomeCopy>;
  pages: ContentPageDefinition[];
}

export const siteContent = rawContent as SiteContent;

export const getSiteCopy = (language: Language) => siteContent.site[language];

export const getHomeCopy = (language: Language) => siteContent.home[language];

export const getContentPage = (id: string) =>
  siteContent.pages.find((page) => page.id === id);

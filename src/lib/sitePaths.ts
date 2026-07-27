import type { Language } from "@/i18n/config";

const normalizeBasePath = (path: string) => {
  const withoutEnglishPrefix = path.replace(/^\/en(?=\/|$)/i, "") || "/";
  const withLeadingSlash = withoutEnglishPrefix.startsWith("/")
    ? withoutEnglishPrefix
    : `/${withoutEnglishPrefix}`;
  if (withLeadingSlash === "/") return "/";
  return withLeadingSlash.endsWith("/")
    ? withLeadingSlash
    : `${withLeadingSlash}/`;
};

export const localizePath = (language: Language, path: string) => {
  const basePath = normalizeBasePath(path);
  if (language === "zh-CN") return basePath;
  return basePath === "/" ? "/en/" : `/en${basePath}`;
};

export const pathForLanguageSwitch = (pathname: string, language: Language) =>
  localizePath(language, pathname);

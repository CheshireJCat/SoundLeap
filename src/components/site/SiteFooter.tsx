import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { getSiteCopy } from "@/content/siteContent";
import { useI18n } from "@/i18n/I18nProvider";
import { localizePath } from "@/lib/sitePaths";
import { SiteMark } from "./SiteHeader";

const SiteFooter = () => {
  const { language } = useI18n();
  const copy = getSiteCopy(language);

  return (
    <footer className="content-footer">
      <div className="content-footer-brand">
        <SiteMark />
        <div>
          <strong>{copy.name}</strong>
          <p>{copy.footer}</p>
        </div>
      </div>
      <nav aria-label={copy.nav.home}>
        <Link to={localizePath(language, "/privacy/")}>{copy.nav.privacy}</Link>
        <Link to={localizePath(language, "/contact/")}>{copy.nav.contact}</Link>
        <a
          href="https://github.com/CheshireJCat/SoundLeap"
          target="_blank"
          rel="noreferrer"
        >
          GitHub <ArrowUpRight size={13} />
        </a>
      </nav>
      <small>© {new Date().getFullYear()} SoundLeap</small>
    </footer>
  );
};

export default SiteFooter;

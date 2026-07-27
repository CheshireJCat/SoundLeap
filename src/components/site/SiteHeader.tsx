import { Languages, Menu, Volume2, X } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { getSiteCopy } from "@/content/siteContent";
import { useI18n } from "@/i18n/I18nProvider";
import { localizePath } from "@/lib/sitePaths";

export const SiteMark = () => (
  <span className="site-mark" aria-hidden="true">
    <i />
    <i />
    <b />
  </span>
);

const SiteHeader = ({ overlay = false }: { overlay?: boolean }) => {
  const { language, setLanguage } = useI18n();
  const location = useLocation();
  const copy = getSiteCopy(language);
  const [menuOpen, setMenuOpen] = useState(false);
  const otherLanguage = language === "zh-CN" ? "en" : "zh-CN";
  const navItems = [
    [copy.nav.guide, "/guide/how-to-play/"],
    [copy.nav.levels, "/levels/windlisten-meadow/"],
    [copy.nav.about, "/about/"],
  ] as const;

  const closeMenu = () => setMenuOpen(false);
  const switchLanguage = () => {
    closeMenu();
    setLanguage(otherLanguage);
  };

  return (
    <header className={`site-header ${overlay ? "is-overlay" : ""}`}>
      <Link
        className="site-brand"
        to={localizePath(language, "/")}
        onClick={closeMenu}
      >
        <SiteMark />
        <span>
          <strong>{copy.name}</strong>
          <small>{copy.alternateName}</small>
        </span>
      </Link>

      <nav className="site-nav" aria-label={copy.nav.home}>
        {navItems.map(([label, path]) => (
          <Link
            key={path}
            className={
              location.pathname.includes(path.replace(/\/$/, ""))
                ? "is-active"
                : undefined
            }
            to={localizePath(language, path)}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="site-header-actions">
        <button
          type="button"
          className="site-language"
          onClick={switchLanguage}
          aria-label={copy.nav.language}
        >
          <Languages size={15} />
          {copy.nav.language}
        </button>
        <Link className="site-play-link" to={localizePath(language, "/play/")}>
          <Volume2 size={16} />
          {copy.nav.play}
        </Link>
        <button
          type="button"
          className="site-menu-button"
          aria-label={copy.nav.home}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((current) => !current)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {menuOpen && (
        <nav className="site-mobile-menu" aria-label={copy.nav.home}>
          <Link to={localizePath(language, "/")} onClick={closeMenu}>
            {copy.nav.home}
          </Link>
          {navItems.map(([label, path]) => (
            <Link
              key={path}
              to={localizePath(language, path)}
              onClick={closeMenu}
            >
              {label}
            </Link>
          ))}
          <Link to={localizePath(language, "/privacy/")} onClick={closeMenu}>
            {copy.nav.privacy}
          </Link>
          <Link to={localizePath(language, "/contact/")} onClick={closeMenu}>
            {copy.nav.contact}
          </Link>
          <Link
            className="site-mobile-play"
            to={localizePath(language, "/play/")}
            onClick={closeMenu}
          >
            {copy.nav.play}
          </Link>
        </nav>
      )}
    </header>
  );
};

export default SiteHeader;

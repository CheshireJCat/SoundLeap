import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Volume2,
} from "lucide-react";
import { Link } from "react-router-dom";
import PageMeta from "@/components/common/PageMeta";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { getContentPage, getSiteCopy } from "@/content/siteContent";
import { useI18n } from "@/i18n/I18nProvider";
import { localizePath } from "@/lib/sitePaths";
import "./ContentSite.css";

const ContentPage = ({ pageId }: { pageId?: string }) => {
  const { language } = useI18n();
  const site = getSiteCopy(language);
  const definition = pageId ? getContentPage(pageId) : undefined;

  if (!definition) return null;
  const copy = definition[language];

  return (
    <div className="content-site article-page">
      <PageMeta
        title={`${copy.title} · ${site.name}`}
        description={copy.description}
        language={language}
        path={definition.path}
        pageType="article"
      />
      <SiteHeader />
      <main>
        <header className="article-hero">
          <div className="article-hero-image" aria-hidden="true" />
          <div className="article-hero-inner">
            <Link className="article-back" to={localizePath(language, "/")}>
              <ArrowLeft size={15} /> {site.nav.home}
            </Link>
            <p className="content-eyebrow">{copy.category}</p>
            <h1>{copy.title}</h1>
            <p className="article-intro">{copy.intro}</p>
            <span className="article-reading-time">
              <Clock3 size={14} /> {copy.readingTime}
            </span>
          </div>
        </header>

        <div className="article-layout">
          <aside className="article-toc" aria-label={copy.category}>
            <span>CONTENTS</span>
            {copy.sections.map((section, index) => (
              <a key={section.title} href={`#section-${index + 1}`}>
                <small>{String(index + 1).padStart(2, "0")}</small>
                {section.title}
              </a>
            ))}
          </aside>

          <article className="article-body">
            {copy.facts && (
              <dl className="article-facts">
                {copy.facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {copy.sections.map((section, index) => (
              <section id={`section-${index + 1}`} key={section.title}>
                <span className="article-section-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2>{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.bullets && (
                  <ul>
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
                {section.links && (
                  <div className="article-links">
                    {section.links.map((item) => {
                      const isExternal = /^https?:\/\//.test(item.url);
                      const child = (
                        <>
                          {item.label}
                          {isExternal ? (
                            <ArrowUpRight size={16} />
                          ) : (
                            <ArrowRight size={16} />
                          )}
                        </>
                      );
                      return isExternal ? (
                        <a
                          key={item.url}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {child}
                        </a>
                      ) : (
                        <Link
                          key={item.url}
                          to={localizePath(language, item.url)}
                        >
                          {child}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}

            <div className="article-end">
              <Volume2 size={25} />
              <p>{site.tagline}</p>
              <Link to={localizePath(language, "/play/")}>
                {site.nav.play} <ArrowRight size={17} />
              </Link>
            </div>
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default ContentPage;

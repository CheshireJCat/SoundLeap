import { ArrowDown, ArrowRight, ShieldCheck, Volume2 } from "lucide-react";
import { Link } from "react-router-dom";
import heroImage from "../../preview.png";
import PageMeta from "@/components/common/PageMeta";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { getHomeCopy } from "@/content/siteContent";
import { useI18n } from "@/i18n/I18nProvider";
import { localizePath } from "@/lib/sitePaths";
import "./ContentSite.css";

const LandingPage = () => {
  const { language } = useI18n();
  const copy = getHomeCopy(language);

  return (
    <div className="content-site landing-page">
      <PageMeta
        title={copy.metaTitle}
        description={copy.description}
        language={language}
        path="/"
        pageType="website"
      />
      <section className="landing-hero" aria-labelledby="landing-title">
        <img src={heroImage} alt="" aria-hidden="true" />
        <div className="landing-hero-shade" aria-hidden="true" />
        <SiteHeader overlay />
        <div className="landing-hero-copy">
          <p className="content-eyebrow">{copy.eyebrow}</p>
          <h1 id="landing-title">{copy.title}</h1>
          <p className="landing-lead">{copy.lead}</p>
          <div className="landing-actions">
            <Link
              className="content-primary-action"
              to={localizePath(language, "/play/")}
            >
              <Volume2 size={19} />
              {copy.primaryCta}
            </Link>
            <Link
              className="content-secondary-action"
              to={localizePath(language, "/guide/how-to-play/")}
            >
              {copy.secondaryCta}
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
        <a
          className="landing-scroll"
          href="#story"
          aria-label={copy.introTitle}
        >
          <span>SCROLL</span>
          <ArrowDown size={15} />
        </a>
      </section>

      <main>
        <section id="story" className="story-section content-section-shell">
          <div className="section-index">01</div>
          <div className="section-heading">
            <p className="content-eyebrow">{copy.introEyebrow}</p>
            <h2>{copy.introTitle}</h2>
          </div>
          <div className="story-copy">
            {copy.introParagraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>

        <section className="rhythm-section">
          <div className="content-section-shell">
            <p className="content-eyebrow">{copy.stepsTitle}</p>
            <div className="rhythm-steps">
              {copy.steps.map((step) => (
                <article key={step.number}>
                  <span>{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="levels-section content-section-shell">
          <div className="section-index">02</div>
          <div className="section-heading is-wide">
            <p className="content-eyebrow">{copy.levelsEyebrow}</p>
            <h2>{copy.levelsTitle}</h2>
          </div>
          <div className="level-editorial-list">
            {copy.levels.map((level) => (
              <Link key={level.number} to={localizePath(language, level.path)}>
                <span className="level-editorial-number">{level.number}</span>
                <span className="level-editorial-name">
                  <strong>{level.name}</strong>
                  <small>{level.subtitle}</small>
                </span>
                <span className="level-editorial-body">{level.body}</span>
                <ArrowRight size={20} />
              </Link>
            ))}
          </div>
        </section>

        <section className="trust-section">
          <div className="content-section-shell trust-layout">
            <div className="trust-orbit" aria-hidden="true">
              <i />
              <i />
              <i />
              <Volume2 />
            </div>
            <div>
              <p className="content-eyebrow">{copy.trustEyebrow}</p>
              <h2>{copy.trustTitle}</h2>
              <p>{copy.trustBody}</p>
              <ul>
                {copy.trustPoints.map((point) => (
                  <li key={point}>
                    <ShieldCheck size={17} /> {point}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="guides-section content-section-shell">
          <div className="section-index">03</div>
          <div className="section-heading is-wide">
            <p className="content-eyebrow">FIELD NOTES</p>
            <h2>{copy.guidesTitle}</h2>
          </div>
          <div className="guide-editorial-list">
            {copy.guides.map((guide) => (
              <Link key={guide.path} to={localizePath(language, guide.path)}>
                <small>{guide.label}</small>
                <strong>{guide.title}</strong>
                <span>{guide.description}</span>
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        </section>

        <section className="landing-final">
          <div>
            <p className="content-eyebrow">READY</p>
            <h2>{copy.finalTitle}</h2>
            <p>{copy.finalBody}</p>
            <Link
              className="content-primary-action"
              to={localizePath(language, "/play/")}
            >
              <Volume2 size={19} />
              {copy.finalCta}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
};

export default LandingPage;

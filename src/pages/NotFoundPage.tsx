import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import PageMeta from "@/components/common/PageMeta";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { getSiteCopy } from "@/content/siteContent";
import { useI18n } from "@/i18n/I18nProvider";
import { localizePath } from "@/lib/sitePaths";
import "./ContentSite.css";

const NotFoundPage = () => {
  const { language } = useI18n();
  const site = getSiteCopy(language);
  const isEnglish = language === "en";
  const title = isEnglish ? "This path has gone quiet" : "这条路已经没有回声";
  const description = isEnglish
    ? "The page may have moved or never existed. Return to SoundLeap and choose another path."
    : "页面可能已经移动，或者从未存在。返回声跃奇境，重新选择一条路。";

  return (
    <div className="content-site not-found-page">
      <PageMeta
        title={`404 · ${site.name}`}
        description={description}
        language={language}
        path="/404/"
        indexable={false}
      />
      <SiteHeader />
      <main>
        <p>404</p>
        <h1>{title}</h1>
        <span>{description}</span>
        <Link to={localizePath(language, "/")}>
          <ArrowLeft size={16} /> {site.nav.home}
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
};

export default NotFoundPage;

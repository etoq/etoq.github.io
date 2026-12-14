import { notFound } from "next/navigation";
import { Contents } from "@/components/ReaderControls";
import { Icon, ReportMeta } from "@/components/SiteLinks";
import { articlePath, reports, type Report } from "@/lib/content";
import { localPath } from "@/lib/config";
import { pageMetadata } from "@/lib/metadata";
import staticReport from "@/articles/rekoobe-static";
import dynamicReport from "@/articles/rekoobe-dynamic";
import "./article.css";

const articles = {
  "rekoobe-static": staticReport,
  "rekoobe-dynamic": dynamicReport,
} satisfies Record<Report["slug"], typeof staticReport>;

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return reports.map(({ slug }) => ({ slug }));
}

async function getReport({ params }: Props) {
  const { slug } = await params;
  return reports.find(report => report.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  return pageMetadata("ru", await getReport(props));
}

export default async function ReportPage(props: Props) {
  const report = await getReport(props);
  const article = articles[report.slug];
  const other = reports.find(item => item !== report)!;
  const headings = article.sections.map(({ id, title }) => ({ id, title }));

  return (
    <>
      <header className="site-header reader-nav">
        <a className="skip-link" href="#top">Перейти к статье</a>
        <a className="wordmark" href={localPath("/#about")}>eto</a>
        <a className="nav-link" href={localPath("/#articles")}><Icon name="left" size={18} />Все статьи</a>
        <a className="nav-link pdf" download href={localPath(`/rekoobe/${report.slug}.pdf`)} aria-label="Скачать PDF">
          <Icon name="download" size={18} /><span>Скачать</span> PDF
        </a>
      </header>
      <main className="reader" id="top">
        <article>
          <header className="article-lead">
            <div>
              <ReportMeta report={report} locale="ru" />
              <h1>{article.title}</h1>
              {article.intro}
            </div>
            <picture>
              <source media="(min-width: 961px)" srcSet={localPath(`/rekoobe/${report.slug}.svg`)} />
              <img src={localPath("/favicon.svg")} alt="" width="384" height="224" decoding="async" />
            </picture>
          </header>
          <div className="article-layout">
            <Contents headings={headings} />
            <div className="prose">
              {article.sections.map(({ id, title, body }) => (
                <section key={id} id={id} aria-labelledby={`${id}-heading`}>
                  <h2 id={`${id}-heading`}><a href={`#${id}`}>{title}</a></h2>
                  {body}
                </section>
              ))}
              <a className="related" href={localPath(articlePath(other))}>
                <span>{other.part > report.part ? "Следующая статья" : "Первая часть"}</span>
                {other.ru.title}
                <Icon name="right" size={26} />
              </a>
            </div>
          </div>
        </article>
        <footer className="footer">
          <a href={localPath("/#articles")}><Icon name="left" size={16} /> Все статьи</a>
          <a href="#top">Наверх <Icon name="up" size={16} /></a>
        </footer>
      </main>
    </>
  );
}

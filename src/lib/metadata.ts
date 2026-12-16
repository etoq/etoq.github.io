import type { Metadata } from "next";
import { articlePath, content, homeCover, type Locale, type Report } from "./content";
import { absoluteUrl, localPath } from "./config";

export function pageMetadata(locale: Locale, report?: Report): Metadata {
  const copy = report ? { title: report.ru.title + " - eto", description: report.ru.summary } : content[locale].metadata;
  const cover = report ? `/rekoobe/${report.slug}.jpg` : homeCover(locale);
  const path = report ? articlePath(report) : locale === "ru" ? "/" : "/en/";
  return {
    title: copy.title,
    description: copy.description,
    other: { "page-type": "software", "site-kind": "software" },
    alternates: {
      canonical: absoluteUrl(path),
      languages: report ? undefined : { ru: absoluteUrl("/"), en: absoluteUrl("/en/"), "x-default": absoluteUrl("/") },
    },
    icons: { icon: { url: localPath("/favicon.svg"), type: "image/svg+xml" } },
    openGraph: {
      type: report ? "article" : "website",
      title: copy.title,
      description: copy.description,
      url: absoluteUrl(path),
      siteName: "eto",
      locale: locale === "ru" ? "ru_RU" : "en_US",
      alternateLocale: report ? undefined : locale === "ru" ? "en_US" : "ru_RU",
      images: [{ url: absoluteUrl(cover), width: 1200, height: 630, alt: copy.title }],
    },
    twitter: { card: "summary_large_image", title: copy.title, description: copy.description, images: [absoluteUrl(cover)] },
  };
}

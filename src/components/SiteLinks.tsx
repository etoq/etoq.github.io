import { content, type Locale, type Report } from "@/lib/content";

const paths = {
  down: "M12 3v17m-7-7 7 7 7-7",
  up: "M12 21V4m-7 7 7-7 7 7",
  right: "M3 12h17m-7-7 7 7-7 7",
  left: "M21 12H4m7-7-7 7 7 7",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  external: "M5 19 19 5M6 5h13v13",
  time: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  contents: "M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2",
  copy: "M9 9h11v12H9zM15 5V3H4v12h1",
  check: "m4 12 5 5L20 6",
  close: "M5 5l14 14m0-14L5 19",
  zoom: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6",
};

export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

export function ReportMeta({ report, locale, inSeries = false }: {
  report: Report;
  locale: Locale;
  inSeries?: boolean;
}) {
  return (
    <div className="report-meta">
      {inSeries
        ? <span>{content[locale].part} {report.part}</span>
        : <time dateTime="2026-12-14">{content[locale].date}</time>}
      <span className="reading-time">
        <Icon name="time" size={16} />
        {report.minutes} {content[locale].minutes}
      </span>
      {locale === "en" && <span>In Russian</span>}
    </div>
  );
}

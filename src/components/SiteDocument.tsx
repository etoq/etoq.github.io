import localFont from "next/font/local";
import { localPath, monoFontPath } from "@/lib/config";
import type { ReactNode } from "react";
import { preload } from "react-dom";
import type { Locale } from "@/lib/content";
import "@/app/globals.css";

const geologica = localFont({
  src: "../../public/fonts/geologica.woff2",
  variable: "--font-display",
  weight: "100 900",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
});

export default function SiteDocument({ children, locale }: { children: ReactNode; locale: Locale }) {
  preload(monoFontPath, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang={locale} data-type="software" suppressHydrationWarning className={geologica.variable}>
      <head>
        <meta name="theme-color" content="#020708" />
        <style>{`@font-face{font-family:ElfMono;src:url("${monoFontPath}") format("woff2");font-weight:400;font-display:swap}`}</style>
        <link rel="stylesheet" href={localPath("/assets/motion/motion.css")} />
        <script dangerouslySetInnerHTML={{ __html:
          "document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)"
        }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

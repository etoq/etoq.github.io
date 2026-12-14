import localFont from "next/font/local";
import { localPath } from "@/lib/config";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/content";
import "@/app/globals.css";

const geologica = localFont({
  src: "../../public/fonts/geologica.woff2",
  variable: "--font-display",
  weight: "100 900",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
});

const mono = localFont({
  src: "../../public/fonts/ibm-plex-mono-regular.woff2",
  weight: "400",
  variable: "--font-mono",
  display: "swap",
  fallback: ["monospace"],
});

export default function SiteDocument({ children, locale }: { children: ReactNode; locale: Locale }) {
  return (
    <html lang={locale} data-type="software" suppressHydrationWarning className={`${geologica.variable} ${mono.variable}`}>
      <head>
        <meta name="theme-color" content="#020708" />
        <link rel="stylesheet" href={localPath("/assets/motion/motion.css")} />
        <script dangerouslySetInnerHTML={{ __html:
          "document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)"
        }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

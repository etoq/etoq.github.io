"use client";

import Script from "next/script";
import { useCallback, useEffect, useState } from "react";
import { articlePath, content, elfContent, homeCover, profileUrl, reports, type Locale } from "@/lib/content";
import { absoluteUrl, localPath } from "@/lib/config";
import { articleNames, type GraphicsQuality } from "@/lib/elf";
import type { SceneState } from "@/lib/scene-state";
import { SECTION_IDS, SHOW_PROJECTS, PROJECTS, initialSelection, locations } from "@/lib/sections";
import ElfBackdrop from "./ElfBackdrop";
import AnalysisConsole from "./AnalysisConsole";
import MotionController from "./MotionController";
import ProjectConsole from "./ProjectConsole";
import { Icon, ReportMeta } from "./SiteLinks";
import SignatureMark from "./SignatureMark";
import GraphicsControl from "./GraphicsControl";
import EmailContact from "./EmailContact";
import IntroSequence from "./IntroSequence";

export default function Portfolio({ locale: initialLocale }: { locale: Locale }) {
  const [locale, setLocale] = useState(initialLocale);
  const copy = content[locale];
  const sceneCopy = elfContent[locale];
  const [selected, setSelected] = useState(initialSelection);
  const [graphics, setGraphics] = useState<GraphicsQuality>("full");
  const journal = sceneCopy.journal[selected[0]];
  const selectItem = useCallback((scene: number, item: number) => {
    setSelected((previous) => previous[scene] === item
      ? previous
      : previous.map((value, index) => index === scene ? item : value));
  }, []);
  const selectProject = useCallback((item: number) => selectItem(PROJECTS, item), [selectItem]);
  const restoreState = useCallback((state: SceneState) => {
    setLocale(state.locale);
    setSelected(state.selected);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = content[locale].metadata.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", content[locale].metadata.description);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", content[locale].metadata.description);
    document.querySelector('meta[name="twitter:description"]')?.setAttribute("content", content[locale].metadata.description);
    document.querySelector('meta[property="og:locale"]')?.setAttribute("content", locale === "ru" ? "ru_RU" : "en_US");
    document.querySelector('meta[property="og:locale:alternate"]')?.setAttribute("content", locale === "ru" ? "en_US" : "ru_RU");
    const cover = absoluteUrl(homeCover(locale));
    document.querySelector('meta[property="og:image"]')?.setAttribute("content", cover);
    document.querySelector('meta[name="twitter:image"]')?.setAttribute("content", cover);
    const canonical = absoluteUrl(locale === "ru" ? "/" : "/en/");
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonical);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonical);
  }, [locale]);

  return (
    <div id="portfolio" className="portfolio" data-locale={locale} data-graphics={graphics}>
      <IntroSequence />
      <a className="skip-link" href="#main">{copy.skip}</a>
      <span id="top" className="top-anchor" aria-hidden="true" />
      <div className="reading-progress" aria-hidden="true" />
      <header className="site-header nav">
        <a className="wordmark nav__logo" href="#about" aria-label="eto">eto</a>
        <nav className="nav__links" aria-label={locale === "ru" ? "Разделы сайта" : "Site sections"}>
          {SECTION_IDS.map((id) => <a key={id} href={`#${id}`} data-section-link>{copy.navigation[id]}</a>)}
        </nav>
        <div className="header-controls nav__actions">
          <GraphicsControl locale={locale} onChange={setGraphics} />
          <a className="language-switch" href={localPath(locale === "ru" ? "/en/" : "/")} hrefLang={locale === "ru" ? "en" : "ru"} aria-label={copy.language} data-language-link>
            {locale === "ru" ? "EN" : "RU"}
          </a>
        </div>
      </header>

      <main id="main" className="story-track">
        {SECTION_IDS.map((id, scene) => (
          <section id={id} className={`story-scene ${id}-scene${id === "about" ? " hero" : ""}`}
            data-enter={id === "about" ? "off" : undefined}
            data-moment={id === "articles" ? "letters-assemble" : undefined}
            data-moment-opts={id === "articles" ? '{"spread":0.4,"from":1.05,"to":0.8}' : undefined}
            data-selected={selected[scene]} aria-labelledby={`${id}-title`} key={id}>
            <div className="scene-panel wrap">
              <div className="scene-copy-window">
                <div className="scene-content">
                  {id === "about" && (
                    <>
                      <p className="elf-operation">{sceneCopy.operations[scene]}</p>
                      <h1 id="about-title" className="scene-title identity-title"><span className="sr-only">{copy.metadata.title}</span><SignatureMark /></h1>
                      <p className="scene-intro hero__lead">{sceneCopy.intro}</p>
                      <a className="articles-jump btn btn--secondary" href={localPath(articlePath(reports[0]))} hrefLang="ru">
                        {copy.read}<Icon name="right" size={19} />
                      </a>
                      <div className="elf-symbols" role="group" aria-label={sceneCopy.choose}>
                        {["linux", "reverse", "ctf"].map((label, item) => (
                          <button type="button" key={label} aria-pressed={selected[0] === item} onClick={() => selectItem(0, item)}>{label}</button>
                        ))}
                      </div>
                      <div className="elf-record" aria-live="polite">
                        <strong>{journal.title}</strong><p>{journal.body}</p>
                      </div>
                      <div className="about-actions">
                        <details className="focus-console" id="learning">
                          <summary>{sceneCopy.console}</summary>
                          <div aria-label={sceneCopy.consoleHint}><AnalysisConsole copy={copy} /></div>
                          <p className="practice-note">{copy.about.practice}</p>
                        </details>
                      </div>
                    </>
                  )}
                  {SHOW_PROJECTS && id === "projects" && (
                    <>
                      <h2 className="scene-title" id="projects-title">{copy.projects}</h2>
                      <ProjectConsole locale={locale} selected={selected[scene]} onSelect={selectProject} />
                    </>
                  )}
                  {id === "articles" && (
                    <>
                      <p className="elf-operation">{copy.articles.toLowerCase()} / <time dateTime="2026-12-14">{copy.date}</time></p>
                      <h2 className="scene-title" id="articles-title" aria-label={copy.series}>{copy.series}</h2>
                      <div className="report-list">
                        {reports.map((report, index) => (
                          <a key={report.slug} className="report-row" href={localPath(articlePath(report))} hrefLang="ru"
                            data-current={selected[scene] === index} onFocus={() => selectItem(scene, index)}
                            onPointerEnter={event => { if (event.pointerType === "mouse") selectItem(scene, index); }}>
                            <ReportMeta report={report} locale={locale} inSeries />
                            <h3>{articleNames[locale][index]}</h3>
                            <p>{report[locale].summary}</p>
                            <Icon name="right" />
                          </a>
                        ))}
                      </div>
                    </>
                  )}
                  {id === "contact" && (
                    <>
                      <p className="elf-operation">{sceneCopy.operations[scene]}</p>
                      <h2 className="scene-title" id="contact-title">{copy.contact}</h2>
                      <div className="contact-links">
                        <a className="btn btn--secondary" href={profileUrl} data-current={selected[scene] === 0}
                          onFocus={() => selectItem(scene, 0)}
                          onPointerEnter={event => { if (event.pointerType === "mouse") selectItem(scene, 0); }}>
                          <span>GitHub</span><span>@etoq</span><Icon name="external" size={17} />
                        </a>
                        <EmailContact copy={copy} active={selected[scene] === 1} onSelect={() => selectItem(scene, 1)} />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
        ))}
      </main>
      <ElfBackdrop locale={locale} onSelect={selectItem} />
      <footer className="site-footer">
        <span>{sceneCopy.sampleLabel}</span>
        <span className="sample-location" aria-hidden="true">eto.elf / <span data-sample-location>{locations[0]}</span></span>
        <a href="#about">{copy.top}</a>
      </footer>
      <MotionController onRestore={restoreState} />
      <Script src={localPath("/assets/motion/motion.js")} type="module" />
      <Script src={localPath("/assets/moments/moments.js")} type="module" />
    </div>
  );
}

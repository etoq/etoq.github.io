"use client";

import { useEffect, useRef, useState } from "react";
import { localPath, monoFontPath } from "@/lib/config";
import { ARTICLES, PROJECTS, initialSelection, sceneValues } from "@/lib/sections";
import { articlePath, reports, type Locale } from "@/lib/content";
import {
  ELF_FRAME_EVENT, materialNames, profileNames,
  type ElfFrame, type SceneRequest, type SceneResponse, type SceneSize, type WorkerInput,
} from "@/lib/elf";
import type { createElfRenderer } from "@/lib/elf-renderer";

const groups = {
  ru: sceneValues(["Обо мне в схеме ELF", "Материалы образца", "Статьи о Rekoobe", "Контакты"]),
  en: sceneValues(["About me in the ELF scene", "Sample materials", "Rekoobe articles", "Contact"]),
};

export default function ElfBackdrop({ locale, onSelect }: { locale: Locale; onSelect: (scene: number, item: number) => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const localeRef = useRef(locale);
  const latestFrame = useRef<ElfFrame | null>(null);
  const [fallback, setFallback] = useState(false);
  localeRef.current = locale;

  useEffect(() => {
    const host = hostRef.current;
    const surface = surfaceRef.current;
    const controls = controlsRef.current;
    if (!host || !surface || !controls) return;
    const buttons = Array.from(controls.querySelectorAll("button"));
    const articleLinks = Array.from(controls.querySelectorAll("a"));
    const items = [...buttons, ...articleLinks];
    const transforms = new WeakMap<HTMLElement, string>();
    const scenes = Array.from(document.querySelectorAll<HTMLElement>(".story-scene"));
    const controller = new AbortController();
    const { signal } = controller;

    let worker: Worker | undefined;
    let renderer: ReturnType<typeof createElfRenderer> | undefined;
    let available = false;
    let busy = false;
    let changed = true;
    let needsGeometry = true;
    let visible = false;
    let focus = -1;
    let hover = -1;
    let previousKey = "";
    let frame: ElfFrame = latestFrame.current ?? {
      phase: 0, time: 0, pointerX: 0, pointerY: 0, reduced: false,
      selected: initialSelection(), quality: "full",
    };

    const measure = (): SceneSize | null => {
      const { width, height } = host.getBoundingClientRect();
      const canvasHeight = surface.clientHeight;
      if (!width || !height || !canvasHeight) return null;
      // Measure against the panel, so a resize mid-transition doesn't bake its
      // animated translation into the connector endpoints.
      const bounds = scenes.map(scene => scene.querySelector(".scene-panel")!.getBoundingClientRect());
      const record = document.querySelector(".about-scene .elf-record")?.getBoundingClientRect();
      return {
        width, height, canvasHeight,
        pixelRatio: Math.min(devicePixelRatio || 1, frame.quality === "lite" ? 1 : 1.5,
          Math.sqrt(2_500_000 / (width * canvasHeight))),
        headerBottom: document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 96,
        footerHeight: document.querySelector(".site-footer")?.getBoundingClientRect().height ?? 65,
        copyTops: scenes.map(scene => parseFloat(getComputedStyle(scene.querySelector(".scene-panel")!).paddingTop)),
        copyRights: scenes.map((scene, i) => scene.querySelector(".scene-copy-window")!.getBoundingClientRect().right - bounds[i].left),
        recordTop: (record?.top ?? 0) - bounds[0].top,
        recordRight: (record?.right ?? 0) - bounds[0].left,
      };
    };

    const syncButtons = ({ stage, targets }: SceneResponse) => {
      if (!host.dataset.ready) host.dataset.ready = "true";
      const next = targets.length > 0;
      if (next !== visible) {
        controls.hidden = !next;
        visible = next;
        if (!next) {
          hover = focus = -1;
          previousKey = "";
          delete host.dataset.interactionStage;
        }
      }
      if (!visible) return;
      const lang = localeRef.current;
      const isArticle = stage === ARTICLES;
      const targetsForStage = isArticle ? articleLinks : buttons;
      const key = `${stage}:${lang}:${frame.selected[stage]}`;
      if (key !== previousKey) {
        host.dataset.interactionStage = String(stage);
        controls.dataset.elfScene = String(stage);
        controls.setAttribute("aria-label", groups[lang][stage]);
        const labels = stage === PROJECTS ? [".text", ".rodata", ".data"] : profileNames;
        articleLinks.forEach(link => { link.hidden = !isArticle; });
        buttons.forEach((button, index) => {
          button.hidden = isArticle || !targets[index];
          if (button.hidden) return;
          button.dataset.labelVisible = String(stage === PROJECTS);
          button.dataset.elfScene = String(stage);
          button.setAttribute("aria-label", stage === PROJECTS ? `${labels[index]} / ${materialNames[index]}` : labels[index]);
          button.setAttribute("aria-pressed", String(frame.selected[stage] === index));
          button.querySelector(".elf-hit-label")!.textContent = labels[index];
        });
        previousKey = key;
      }
      targets.forEach(({ x, y, width, height }, index) => {
        const item = targetsForStage[index];
        const { style } = item;
        const transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
        if (transforms.get(item) !== transform) {
          transforms.set(item, transform);
          style.transform = transform;
        }
        const w = Math.ceil(width) + "px", h = Math.ceil(height) + "px";
        if (style.width !== w) style.width = w;
        if (style.height !== h) style.height = h;
      });
    };

    // One in-flight frame and a single latest state. Never queue obsolete positions.
    const submit = () => {
      if (!available || busy || !changed || document.hidden || signal.aborted) return;
      const geometry = needsGeometry ? measure() : undefined;
      if (geometry === null) return;
      const request: SceneRequest = {
        frame, geometry, locale: localeRef.current, preview: focus >= 0 ? focus : hover,
      };
      needsGeometry = changed = false;
      if (worker) {
        busy = true;
        worker.postMessage(request);
      } else if (renderer) {
        syncButtons(renderer.render(request));
      }
    };
    const refresh = () => { changed = true; submit(); };
    const resize = () => { needsGeometry = true; refresh(); };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    document.querySelectorAll(".scene-copy-window, .site-header").forEach(node => observer.observe(node));
    window.addEventListener(ELF_FRAME_EVENT, event => {
      const next = (event as CustomEvent<ElfFrame>).detail;
      if (next.quality !== frame.quality) needsGeometry = true;
      latestFrame.current = frame = next;
      refresh();
    }, { signal });
    document.addEventListener("visibilitychange", resize, { signal });
    items.forEach(button => {
      const index = Number(button.dataset.elfItem);
      button.addEventListener("pointerenter", () => { hover = index; refresh(); }, { signal });
      button.addEventListener("pointerleave", () => { hover = -1; refresh(); }, { signal });
      button.addEventListener("focus", () => {
        focus = button.matches(":focus-visible") ? index : -1;
        refresh();
      }, { signal });
      button.addEventListener("blur", () => { focus = -1; refresh(); }, { signal });
    });

    const ready = () => {
      host.dataset.renderer = worker ? "worker" : "main";
      available = true;
      resize();
    };
    const recover = () => {
      if (!signal.aborted) setFallback(true);
    };
    if (!fallback && typeof Worker !== "undefined" && surface.transferControlToOffscreen) {
      try {
        const thread = new Worker(new URL("./elf.worker.ts", import.meta.url), { type: "module" });
        worker = thread;
        thread.onerror = recover;
        thread.onmessageerror = recover;
        thread.onmessage = ({ data }: MessageEvent<SceneResponse | "loaded" | "ready" | "fallback">) => {
          if (signal.aborted) return;
          if (data === "loaded") {
            try {
              const canvas = surface.transferControlToOffscreen();
              const fontUrl = new URL(monoFontPath, location.origin).href;
              thread.postMessage({ canvas, fontUrl } satisfies WorkerInput, [canvas]);
            } catch { recover(); }
          } else if (data === "fallback") {
            recover();
          } else if (data === "ready") {
            ready();
          } else {
            busy = false;
            syncButtons(data);
            submit();
          }
        };
      } catch { recover(); }
    } else {
      Promise.all([import("../lib/elf-renderer"), document.fonts.ready]).then(([module]) => {
        if (signal.aborted) return;
        const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim();
        renderer = module.createElfRenderer(surface, mono || "monospace");
        ready();
      });
    }
    return () => {
      controller.abort();
      observer.disconnect();
      worker?.terminate();
      renderer?.dispose();
      controls.hidden = true;
      delete host.dataset.ready;
    };
  }, [fallback]);

  return (
    <div className="elf-backdrop" ref={hostRef}>
      <canvas key={fallback ? "main" : "thread"} ref={surfaceRef} data-elf-canvas aria-hidden="true" />
      <pre className="elf-fallback" aria-hidden="true">{"7f 45 4c 46\n.text\n.rodata\n.data"}</pre>
      <div className="elf-interactions" ref={controlsRef} role="group" aria-label="ELF" hidden>
        {profileNames.map((name, index) => (
          <button type="button" className="elf-hit-target" data-elf-item={index} key={name}
            aria-label={name} onClick={() => {
              const stage = Number(hostRef.current?.dataset.interactionStage);
              if (Number.isInteger(stage) && stage >= 0 && stage < ARTICLES) onSelect(stage, index);
            }}>
            <span className="elf-hit-label">{name}</span>
          </button>
        ))}
        {reports.map((report, index) => (
          <a key={report.slug} className="elf-hit-target elf-report-link" hidden data-elf-item={index}
            href={localPath(articlePath(report))} hrefLang="ru" aria-label={report[locale].title}
            onFocus={() => onSelect(ARTICLES, index)}
            onPointerEnter={event => { if (event.pointerType === "mouse") onSelect(ARTICLES, index); }} />
        ))}
      </div>
    </div>
  );
}

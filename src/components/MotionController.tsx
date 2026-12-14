"use client";

import { useEffect } from "react";
import { ELF_FRAME_EVENT, type ElfFrame } from "@/lib/elf";
import { readSceneState, sceneUrl, sectionForHash, type SceneState } from "@/lib/scene-state";

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const locations = [".rodata", "sections", "trace", ".dynsym"];

export default function MotionController({ onRestore }: { onRestore: (state: SceneState) => void }) {
  useEffect(() => {
    const portfolio = document.getElementById("portfolio");
    if (!portfolio) return;
    const root = portfolio;
    const scenes = Array.from(root.querySelectorAll<HTMLElement>(".story-scene"));
    const nav = Array.from(root.querySelectorAll<HTMLAnchorElement>("[data-section-link]"));
    const language = root.querySelector<HTMLAnchorElement>("[data-language-link]");
    const layer = root.querySelector<HTMLElement>(".elf-motion");
    const bar = root.querySelector<HTMLElement>(".reading-progress");
    const footer = root.querySelector<HTMLElement>("[data-sample-location]");
    const panel = root.querySelector<HTMLDetailsElement>(".focus-console");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const controller = new AbortController();
    const { signal } = controller;

    let starts: number[] = [];
    let limit = 0;
    let active = -1;
    let frameId = 0;
    let previousPhase = -1;
    let pointerX = 0, pointerY = 0;
    let pointerChanged = false;
    let pendingUrl = 0;
    let navigating = false;
    let previousUrl = "";
    let historySection = readSceneState(new URL(location.href)).section;
    const previousRestoration = history.scrollRestoration;
    history.scrollRestoration = "manual";

    function updateBar() {
      if (bar) bar.style.transform = `scaleX(${limit ? clamp(scrollY / limit).toFixed(4) : 0})`;
    }

    // Read geometry on resize only. Text scrolls natively, independently of the canvas.
    function measure() {
      starts = scenes.map(scene => scene.offsetTop);
      limit = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      updateBar();
      invalidate();
    }

    function position() {
      const top = clamp(scrollY, 0, limit);
      const index = Math.max(0, starts.findLastIndex(start => start <= top + 0.5));
      const next = starts[index + 1] ?? limit;
      return index + clamp((top - starts[index]) / Math.max(1, next - starts[index]));
    }

    // Retain the current ELF view while reading a long section (e.g. the open study list).
    // Only the final viewport moves the camera to the next scene. URLs retain the full position.
    function cameraPhase(progress: number) {
      const index = Math.floor(progress);
      if (index >= scenes.length - 1) return scenes.length - 1;
      const distance = starts[index + 1] - starts[index];
      const remaining = (index + 1 - progress) * distance;
      return index + clamp(1 - remaining / Math.max(1, Math.min(distance, innerHeight)));
    }

    function snapshot(): SceneState {
      const progress = position();
      return {
        locale: root.dataset.locale === "en" ? "en" : "ru",
        selected: scenes.map(scene => Number(scene.dataset.selected) || 0),
        section: Math.round(cameraPhase(progress)), progress, focus: panel?.open ?? false,
      };
    }

    function writeState(state: SceneState, push = false) {
      const current = new URL(location.href);
      const path = sceneUrl(current, state);
      if (current.pathname + current.search + current.hash !== path) {
        history[push ? "pushState" : "replaceState"](history.state, "", path);
      }
      historySection = state.section;
      previousUrl = location.href;
      nav.forEach((link, section) => {
        link.href = sceneUrl(current, { ...state, section, progress: section });
      });
      if (language) language.href = sceneUrl(current, { ...state, locale: state.locale === "ru" ? "en" : "ru" });
    }

    function scheduleUrl() {
      clearTimeout(pendingUrl);
      pendingUrl = window.setTimeout(() => {
        const state = snapshot();
        writeState(state, !navigating && state.section !== historySection);
        navigating = false;
      }, 180);
    }

    function requestFrame() {
      if (!frameId && !document.hidden && !signal.aborted) frameId = requestAnimationFrame(update);
    }

    function invalidate() {
      previousPhase = -1;
      pointerChanged = true;
      requestFrame();
    }

    function update() {
      frameId = 0;
      const camera = cameraPhase(position());
      const stage = Math.round(camera);
      const lite = root.dataset.graphics === "lite";
      const still = reduced.matches;
      if (pointerChanged && layer) {
        pointerChanged = false;
        layer.style.transform = lite || still || (!pointerX && !pointerY) ? ""
          : `translate3d(${(pointerX * 9).toFixed(1)}px, ${(pointerY * 6).toFixed(1)}px, 0)`;
      }
      if (stage !== active) {
        active = stage;
        root.dataset.activeSection = scenes[stage].id;
        nav.forEach((link, index) => {
          if (index === stage) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
        if (footer) footer.textContent = locations[stage];
      }
      const phase = still || lite ? stage : camera;
      if (phase === previousPhase) return;
      previousPhase = phase;
      const detail: ElfFrame = {
        phase, reduced: still, quality: lite ? "lite" : "full",
        selected: scenes.map(scene => Number(scene.dataset.selected) || 0),
      };
      dispatchEvent(new CustomEvent<ElfFrame>(ELF_FRAME_EVENT, { detail }));
    }

    function onScroll() {
      updateBar();
      requestFrame();
      scheduleUrl();
    }

    function goTo(section: number) {
      const index = clamp(section, 0, scenes.length - 1);
      const state = snapshot();
      writeState(state);
      writeState({ ...state, section: index, progress: index }, true);
      navigating = true;
      scrollTo({ top: starts[index], behavior: reduced.matches ? "instant" : "smooth" });
      scheduleUrl();
    }

    function restore(state: SceneState) {
      clearTimeout(pendingUrl);
      previousUrl = location.href;
      historySection = state.section;
      navigating = true;
      if (panel) panel.open = state.focus;
      onRestore(state);
      measure();
      const index = Math.min(scenes.length - 1, Math.floor(state.progress));
      const end = starts[index + 1] ?? limit;
      scrollTo({ top: starts[index] + (state.progress - index) * (end - starts[index]), behavior: "instant" });
      onScroll();
    }

    function onHistory() {
      if (location.href !== previousUrl) restore(readSceneState(new URL(location.href)));
    }

    root.addEventListener("click", event => {
      if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const link = (event.target as Element).closest("a");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link === language) {
        event.preventDefault();
        const state = snapshot();
        writeState(state);
        const next: SceneState = { ...state, locale: state.locale === "ru" ? "en" : "ru" };
        writeState(next, true);
        restore(next);
        return;
      }
      if (!nav.includes(link) && !link.getAttribute("href")?.startsWith("#")) return;
      const index = sectionForHash(link.hash);
      if (index < 0) return;
      event.preventDefault();
      goTo(index);
      if (link.hash === "#main" || link.closest(".story-track")) {
        const heading = scenes[index].querySelector<HTMLElement>("h1,h2");
        if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
      }
    }, { signal });
    window.addEventListener("keydown", event => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented) return;
      if ((event.target as Element).closest("input,textarea,select,button,summary,[contenteditable]")) return;
      const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (delta) { event.preventDefault(); goTo(active + delta); }
    }, { signal });
    window.addEventListener("pointermove", event => {
      if (!fine.matches || reduced.matches || root.dataset.graphics === "lite" || event.pointerType === "touch") return;
      pointerChanged = true;
      pointerX = clamp(event.clientX / innerWidth * 2 - 1, -1, 1);
      pointerY = clamp(event.clientY / innerHeight * 2 - 1, -1, 1);
      requestFrame();
    }, { signal, passive: true });
    document.addEventListener("pointerleave", () => { pointerX = pointerY = 0; pointerChanged = true; requestFrame(); }, { signal });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      } else measure();
    }, { signal });
    window.addEventListener("scroll", onScroll, { signal, passive: true });
    window.addEventListener("resize", measure, { signal, passive: true });
    window.addEventListener("popstate", onHistory, { signal });
    window.addEventListener("hashchange", onHistory, { signal });
    panel?.addEventListener("toggle", scheduleUrl, { signal });
    reduced.addEventListener("change", invalidate, { signal });
    const resize = new ResizeObserver(measure);
    scenes.forEach(scene => resize.observe(scene));
    const changes = new MutationObserver(() => {
      invalidate();
      scheduleUrl();
    });
    changes.observe(root, { subtree: true, attributes: true, attributeFilter: ["data-selected", "data-graphics", "data-locale"] });
    root.dataset.motionReady = "true";
    restore(readSceneState(new URL(location.href)));

    return () => {
      controller.abort();
      cancelAnimationFrame(frameId);
      clearTimeout(pendingUrl);
      resize.disconnect();
      changes.disconnect();
      history.scrollRestoration = previousRestoration;
      delete root.dataset.motionReady;
    };
  }, [onRestore]);
  return null;
}

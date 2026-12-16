"use client";

import { useEffect } from "react";
import { ELF_FRAME_EVENT, ELF_INTRO_DURATION, type ElfFrame } from "@/lib/elf";
import { locations } from "@/lib/sections";
import { readSceneState, sceneUrl, sectionForHash, type SceneState } from "@/lib/scene-state";

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export default function MotionController({ onRestore }: { onRestore: (state: SceneState) => void }) {
  useEffect(() => {
    const portfolio = document.getElementById("portfolio");
    if (!portfolio) return;
    const root = portfolio;
    const scenes = Array.from(root.querySelectorAll<HTMLElement>(".story-scene"));
    const nav = Array.from(root.querySelectorAll<HTMLAnchorElement>("[data-section-link]"));
    const language = root.querySelector<HTMLAnchorElement>("[data-language-link]");
    const bar = root.querySelector<HTMLElement>(".reading-progress");
    const footer = root.querySelector<HTMLElement>("[data-sample-location]");
    const panel = root.querySelector<HTMLDetailsElement>(".focus-console");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const scrollTimeline = CSS.supports("animation-timeline: view()") &&
      CSS.supports("animation-range: entry 0% exit 100%");
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const controller = new AbortController();
    const { signal } = controller;

    let starts: number[] = [];
    let limit = 0;
    let active = -1;
    let pinned = false;
    let focusOnArrival = -1;
    let beforeConsole = 0;
    let consoleClick = false;
    const isStill = () => reduced.matches || root.dataset.graphics === "paused";
    let frameId = 0;
    let phase = -1;
    let lastFrame = 0;
    let elapsed = 0;
    let targetX = 0, targetY = 0;
    let x = 0, y = 0;
    let velocity = 0, targetVelocity = 0;
    let lastScroll = 0, lastTop = scrollY;
    let selected = scenes.map(scene => Number(scene.dataset.selected) || 0);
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
      const next = scrollTimeline && !reduced.matches;
      if (pinned !== next) { pinned = next; active = -1; }
      starts = scenes.map(scene => scene.offsetTop);
      limit = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      updateBar();
      requestFrame();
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

    // The text, navigation and camera change subjects halfway through a viewport.
    function activeSection(camera: number) {
      return Math.round(camera);
    }

    // Keep the full flight through the assembly listings. Settle the camera
    // after a partial swipe so no resting view loses its interactive targets.
    function flightTarget(camera: number, stage: number, now: number) {
      const from = Math.floor(camera);
      const travel = from + clamp((camera - from - 0.18) / 0.64);
      const settle = clamp((now - lastScroll - 90) / 125);
      return travel + (stage - travel) * settle;
    }

    function snapshot(): SceneState {
      const progress = position();
      return {
        locale: root.dataset.locale === "en" ? "en" : "ru",
        selected: scenes.map(scene => Number(scene.dataset.selected) || 0),
        section: activeSection(cameraPhase(progress)), progress, focus: panel?.open ?? false,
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

    function update(now: number) {
      frameId = 0;
      if (document.hidden || signal.aborted) return;
      const camera = cameraPhase(position());
      const stage = activeSection(camera);
      const lite = root.dataset.graphics === "lite";
      const still = isStill();
      const delta = lastFrame ? clamp((now - lastFrame) / 1000, 0, 0.1) : 1 / 60;
      lastFrame = now;
      elapsed += delta;
      if (stage !== active) {
        const hadFocus = active >= 0 && scenes[active].contains(document.activeElement);
        active = stage;
        scenes.forEach((scene, index) => {
          if (pinned) scene.dataset.current = String(index === stage);
          else delete scene.dataset.current;
        });
        if (focusOnArrival === stage || (pinned && hadFocus && !navigating)) {
          focusHeading(stage);
          focusOnArrival = -1;
        }
        root.dataset.activeSection = scenes[stage].id;
        nav.forEach((link, index) => {
          if (index === stage) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
        if (footer) footer.textContent = locations[stage];
      }
      // Damping is time based, so a dropped frame never slows the camera or the pointer.
      const speed = targetVelocity * Math.exp(-Math.max(0, now - lastScroll) * 0.007);
      velocity += (speed - velocity) * (1 - Math.exp(-delta * 9));
      if (still || Math.abs(velocity) < 0.002) velocity = 0;
      const energy = Math.abs(velocity);
      const response = 1 - Math.exp(-delta * 12);
      x += (targetX - x) * response;
      y += (targetY - y) * response;
      if (still || lite) x = y = targetX = targetY = 0;
      const target = pinned ? flightTarget(camera, stage, now) : camera;
      if (still || phase < 0) phase = stage;
      else if (Math.abs(target - phase) < 0.0001) phase = target;
      else phase += (target - phase) * (1 - Math.exp(-delta * 18));
      const intro = !still && root.dataset.introState === "playing"
        ? clamp((now - Number(root.dataset.introStarted)) / ELF_INTRO_DURATION) : 1;
      const detail: ElfFrame = {
        phase, time: elapsed, pointerX: x, pointerY: y, reduced: still,
        selected, quality: root.dataset.graphics === "paused" ? "paused" : lite ? "lite" : "full", velocity, energy, intro,
        recordPan: pinned ? Math.min(scrollY, Math.max(0, starts[1] - innerHeight)) : scrollY,
      };
      dispatchEvent(new CustomEvent<ElfFrame>(ELF_FRAME_EVENT, { detail }));
      if (!still) requestFrame();
    }

    function onScroll() {
      const now = performance.now();
      const interval = clamp(now - lastScroll, 16, 120) / 1000;
      targetVelocity = clamp((scrollY - lastTop) / Math.max(1, innerHeight) / interval / 2.5, -1, 1);
      lastScroll = now;
      lastTop = scrollY;
      updateBar();
      requestFrame();
      scheduleUrl();
    }

    function focusHeading(index: number) {
      const heading = scenes[index].querySelector<HTMLElement>("h1,h2");
      if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    }

    function goTo(section: number, moveFocus = false) {
      focusOnArrival = moveFocus && section !== active ? section : -1;
      if (moveFocus && section === active) focusHeading(section);
      const index = clamp(section, 0, scenes.length - 1);
      const state = snapshot();
      writeState(state);
      writeState({ ...state, section: index, progress: index }, true);
      navigating = true;
      scrollTo({ top: starts[index], behavior: isStill() ? "instant" : "smooth" });
      scheduleUrl();
    }

    function showConsole(instant = false) {
      if (!panel) return;
      const container = panel.closest<HTMLElement>(".scene-panel")!;
      const top = panel.getBoundingClientRect().top - container.getBoundingClientRect().top;
      const inset = parseFloat(getComputedStyle(container).paddingTop);
      const available = Math.max(0, starts[1] - innerHeight);
      scrollTo({ top: clamp(top - inset - 2, 0, available), behavior: instant || isStill() ? "instant" : "smooth" });
    }

    function restore(state: SceneState) {
      clearTimeout(pendingUrl);
      focusOnArrival = -1;
      previousUrl = location.href;
      historySection = state.section;
      navigating = true;
      consoleClick = false;
      if (panel) panel.open = state.focus;
      onRestore(state);
      measure();
      const index = Math.min(scenes.length - 1, Math.floor(state.progress));
      const end = starts[index + 1] ?? limit;
      scrollTo({ top: starts[index] + (state.progress - index) * (end - starts[index]), behavior: "instant" });
      if (state.focus && location.hash === "#learning") showConsole(true);
      onScroll();
      phase = -1;
      velocity = targetVelocity = 0;
    }

    function onHistory() {
      if (location.href !== previousUrl) restore(readSceneState(new URL(location.href)));
    }

    root.addEventListener("click", event => {
      if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const link = (event.target as Element).closest("a");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.matches(".report-row, .elf-report-link, .articles-jump")) {
        // Persist the clicked part even when touch navigation beats the URL debounce.
        const state = snapshot();
        const rows = Array.from(scenes[state.section].querySelectorAll<HTMLAnchorElement>(".report-row"));
        const part = rows.findIndex(row => row.href === link.href);
        if (part >= 0) state.selected[state.section] = part;
        writeState(state);
        return;
      }
      if (link === language) {
        event.preventDefault();
        const state = snapshot();
        writeState(state);
        const next: SceneState = { ...state, locale: state.locale === "ru" ? "en" : "ru" };
        writeState(next, true);
        restore(next);
        if (!isStill()) {
          root.querySelectorAll(".scene-content, .site-header nav, .site-footer").forEach(element => {
            element.animate([{ opacity: 0.12 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
          });
        }
        return;
      }
      if (!nav.includes(link) && !link.getAttribute("href")?.startsWith("#")) return;
      const index = sectionForHash(link.hash);
      if (index < 0) return;
      event.preventDefault();
      goTo(index, link.hash === "#main" || Boolean(link.closest(".story-track")));
    }, { signal });
    // Keep every section searchable and reachable with Tab. Bring the incoming
    // scene into view when keyboard focus advances beyond the current one.
    root.addEventListener("focusin", event => {
      if (!pinned || !(event.target instanceof HTMLElement)) return;
      const scene = event.target.closest<HTMLElement>(".story-scene");
      if (!scene || scene.dataset.current !== "false") return;
      const index = scenes.indexOf(scene);
      if (index >= 0) scrollTo({ top: starts[index], behavior: "instant" });
    }, { signal });
    window.addEventListener("keydown", event => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented) return;
      if ((event.target as Element).closest("input,textarea,select,button,summary,[contenteditable]")) return;
      const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (delta) { event.preventDefault(); goTo(active + delta); }
    }, { signal });
    window.addEventListener("pointermove", event => {
      if (!fine.matches || isStill() || root.dataset.graphics === "lite" || event.pointerType === "touch") return;
      targetX = clamp(event.clientX / innerWidth * 2 - 1, -1, 1);
      targetY = clamp(event.clientY / innerHeight * 2 - 1, -1, 1);
      requestFrame();
    }, { signal, passive: true });
    document.addEventListener("pointerleave", () => { targetX = targetY = 0; requestFrame(); }, { signal });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(frameId);
        frameId = lastFrame = 0;
      } else measure();
    }, { signal });
    window.addEventListener("scroll", onScroll, { signal, passive: true });
    window.addEventListener("resize", measure, { signal, passive: true });
    window.addEventListener("popstate", onHistory, { signal });
    window.addEventListener("hashchange", onHistory, { signal });
    panel?.querySelector("summary")?.addEventListener("click", () => {
      consoleClick = true;
      if (!panel.open) beforeConsole = scrollY;
    }, { signal });
    panel?.addEventListener("toggle", () => {
      if (consoleClick) {
        consoleClick = false;
        measure();
        if (panel.open) showConsole();
        else scrollTo({ top: beforeConsole, behavior: isStill() ? "instant" : "smooth" });
      }
      scheduleUrl();
    }, { signal });
    reduced.addEventListener("change", measure, { signal });
    const resize = new ResizeObserver(measure);
    scenes.forEach(scene => resize.observe(scene));
    const changes = new MutationObserver(() => {
      selected = scenes.map(scene => Number(scene.dataset.selected) || 0);
      requestFrame();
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
      scenes.forEach(scene => { delete scene.dataset.current; });
      delete root.dataset.motionReady;
    };
  }, [onRestore]);
  return null;
}

import { localPath } from "./config";
import type { Locale } from "./content";
import { ARTICLES, CONTACT, PROJECTS, SECTION_IDS, initialSelection, sceneValues } from "./sections";

export type SceneState = {
  locale: Locale;
  selected: number[];
  section: number;
  progress: number;
  focus: boolean;
};

export function sectionForHash(hash: string) {
  const id = hash.replace(/^#/, "");
  if (id === "achievements" || (id === "projects" && PROJECTS < 0)) return ARTICLES;
  if (["top", "main", "learning"].includes(id)) return 0;
  return SECTION_IDS.findIndex((section) => section === id);
}

export function readSceneState(url: URL): SceneState {
  const section = Math.max(0, sectionForHash(url.hash));
  const selection = url.searchParams.get("s") ?? "";
  const position = url.searchParams.get("p") ?? "";
  let progress = /^\d(?:\.\d{1,6})?$/.test(position) && Number(position) <= SECTION_IDS.length
    ? Number(position) : section;
  // Existing bookmarks used four slots, including the now hidden projects section.
  let selected = initialSelection();
  if (/^[0-2]{4}$/.test(selection)) {
    const [about, projects, articles, contact] = Array.from(selection, Number);
    selected = sceneValues([about, projects, articles, contact]);
  } else if (/^[0-2]{3}$/.test(selection)) {
    const [about, articles, contact] = Array.from(selection, Number);
    selected = sceneValues([about, 0, articles, contact]);
  }
  selected[ARTICLES] = Math.min(1, selected[ARTICLES]);
  selected[CONTACT] = Math.min(1, selected[CONTACT]);
  if (PROJECTS < 0 && url.hash === "#projects") progress = ARTICLES;
  else if (PROJECTS < 0 && section >= ARTICLES && progress >= section + 1) progress -= 1;
  return {
    locale: url.pathname.replace(/\/$/, "") === localPath("/en") ? "en" : "ru",
    selected,
    section,
    progress,
    focus: url.searchParams.get("focus") === "1" || url.hash === "#learning",
  };
}

export function sceneUrl(current: URL, state: SceneState) {
  const url = new URL(current);
  url.pathname = localPath(state.locale === "en" ? "/en/" : "/");
  url.hash = SECTION_IDS[state.section];
  const selection = state.selected.join("");
  if (!state.selected.some(Boolean)) url.searchParams.delete("s");
  else url.searchParams.set("s", selection);
  const progress = Math.round(state.progress * 10000) / 10000;
  if (progress === state.section) url.searchParams.delete("p");
  else url.searchParams.set("p", String(progress));
  if (state.focus) url.searchParams.set("focus", "1");
  else url.searchParams.delete("focus");
  return `${url.pathname}${url.search}${url.hash}`;
}

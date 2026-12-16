// One switch controls the page, its navigation, saved links and the ELF camera.
export const SHOW_PROJECTS = false;
const allSections = ["about", "projects", "articles", "contact"] as const;

export const SECTION_IDS = allSections.filter(id => SHOW_PROJECTS || id !== "projects");
export const PROJECTS = SECTION_IDS.indexOf("projects");
export const ARTICLES = SECTION_IDS.indexOf("articles");
export const CONTACT = SECTION_IDS.indexOf("contact");

export function sceneValues<T>(values: readonly [T, T, T, T]): T[] {
  return SECTION_IDS.map(id => values[allSections.indexOf(id)]);
}

export const locations = sceneValues([".rodata", "sections", "trace", ".dynsym"]);
export const initialSelection = () => SECTION_IDS.map(() => 0);

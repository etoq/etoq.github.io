import { sceneValues } from "./sections";

export type GraphicsQuality = "full" | "lite" | "paused";
export const ELF_INTRO_DURATION = 1800;
export const sceneCenterX = sceneValues([0.68, 0.70, 0.72, 0.29]);
export const sceneCenterY = sceneValues([0.48, 0.44, 0.58, 0.46]);

export type ElfFrame = {
  phase: number;
  time: number;
  pointerX: number;
  pointerY: number;
  reduced: boolean;
  selected: readonly number[];
  quality?: GraphicsQuality;
  velocity?: number;
  energy?: number;
  intro?: number;
  recordPan?: number;
};

export const ELF_FRAME_EVENT = "eto:elf-frame";

export const elfInstructions = [
  { offset: 0, bytes: "48 8d 3d f9 1f 00 00", code: "lea rdi, [rel data]" },
  { offset: 7, bytes: "b9 03 00 00 00", code: "mov ecx, 3" },
  { offset: 12, bytes: "80 37 c8", code: "xor byte [rdi], 0xc8" },
  { offset: 15, bytes: "48 ff c7", code: "inc rdi" },
  { offset: 18, bytes: "ff c9", code: "dec ecx" },
  { offset: 20, bytes: "75 f6", code: "jnz decode" },
  { offset: 22, bytes: "c3", code: "ret" },
] as const;

export type SceneSize = {
  width: number;
  height: number;
  canvasHeight: number;
  pixelRatio: number;
  headerBottom: number;
  footerHeight: number;
  copyTops: number[];
  copyRights: number[];
  recordTop: number;
  recordRight: number;
};

export type SceneRequest = {
  frame: ElfFrame;
  geometry?: SceneSize;
  preview: number;
  locale: "ru" | "en";
};

export type SceneResponse = {
  stage: number;
  targets: { x: number; y: number; width: number; height: number }[];
};

export type WorkerInput = { canvas: OffscreenCanvas; fontUrl: string } | SceneRequest;
export const materialNames = ["analyze.py", "notes.md", "rule.yar"];
export const profileNames = ["linux", "reverse", "ctf"];
export const articleNames = {
  ru: ["Статический анализ", "Динамический анализ"],
  en: ["Static analysis", "Dynamic analysis"],
};

import { createElfRenderer } from "../lib/elf-renderer";
import type { WorkerInput } from "../lib/elf";

let renderer: ReturnType<typeof createElfRenderer> | undefined;

self.onmessage = async ({ data }: MessageEvent<WorkerInput>) => {
  try {
    if ("canvas" in data) {
      // A worker has its own FontFaceSet, separate from the page.
      const font = new FontFace("ElfMono", `url("${data.fontUrl}")`, { weight: "400" });
      (self as typeof self & { fonts: FontFaceSet }).fonts.add(await font.load());
      renderer = createElfRenderer(data.canvas, '"ElfMono", monospace');
      self.postMessage("ready");
    } else if (renderer) {
      self.postMessage(renderer.render(data));
    }
  } catch {
    // The host can recreate the canvas and run the very same renderer on the main thread.
    self.postMessage("fallback");
  }
};
self.postMessage("loaded");

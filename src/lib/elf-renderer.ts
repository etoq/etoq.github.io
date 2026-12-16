import { ARTICLES, CONTACT, PROJECTS, SECTION_IDS, initialSelection, sceneValues } from "./sections";
import { createAssemblyWorld } from "./assembly-world";
import { createTexture, type DrawingSurface } from "./canvas";
import {
  articleNames, elfInstructions, materialNames, profileNames, sceneCenterX, sceneCenterY,
  type ElfFrame, type SceneRequest, type SceneResponse, type SceneSize,
} from "./elf";

type Point = readonly [number, number, number];
type ScreenPoint = { x: number; y: number; z: number };
type Camera = {
  cosYaw: number;
  sinYaw: number;
  cosPitch: number;
  sinPitch: number;
  separation: number;
  cx: number;
  cy: number;
  scale: number;
};
type FocusTransition = { from: number[]; to: number[]; startedAt: number };
type HitTarget = { x: number; y: number; width: number; height: number; point: ScreenPoint };
type RectangleGlow = { image: DrawingSurface; width: number; height: number; padding: number };

const cameraStops = {
  extent: sceneValues([4.3, 6.2, 4.1, 4.1]),
  span: sceneValues([13, 13, 14, 15]),
  yaw: sceneValues([-0.4, -0.63, 0.28, -0.22]),
  pitch: sceneValues([-0.29, -0.43, -0.15, -0.2]),
  separation: sceneValues([0.33, 1.35, 0.25, 0.45]),
};

// All labels, highlights, connectors and hit targets share this strip in texture space.
const strip = { x: 15, y: 176, width: 690, height: 80 };
const cellWidth = strip.width / profileNames.length;
const profiles = profileNames.map((label, index) => {
  const left = strip.x + index * cellWidth;
  const center = left + cellWidth / 2;
  return { label, left, center, pin: center - label.length * 7.5 - 14 };
});
const planeNames = ["ELF header", ".text", ".rodata", ".data"];
const stopRows = [2, 5];
const decoderSteps = [0, 1, 2, 3, 4, 5, 2, 3, 4, 5, 2, 3, 4, 5, 6];
const initialFrame: ElfFrame = {
  phase: 0,
  time: 0,
  pointerX: 0,
  pointerY: 0,
  reduced: false,
  selected: initialSelection(),
};

function clamp(value: number, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, value));
}

function smooth(value: number) {
  const bounded = clamp(value);
  return bounded * bounded * (3 - 2 * bounded);
}

function mix(from: number, to: number, fraction: number) {
  return from + (to - from) * fraction;
}

function interpolate(values: readonly number[], phase: number) {
  const index = Math.min(values.length - 2, Math.floor(phase));
  return mix(values[index], values[index + 1], smooth(phase - index));
}

function instructionY(row: number) {
  return -1.66 + (111 + row * 35) / 400 * 3.32;
}

function spaceRows(positions: number[], minimumGap: number) {
  const spaced = [...positions];
  for (let index = 1; index < spaced.length; index++) {
    spaced[index] = Math.max(spaced[index], spaced[index - 1] + minimumGap);
  }
  const shift = (positions.reduce((sum, value) => sum + value, 0) - spaced.reduce((sum, value) => sum + value, 0)) / positions.length;
  return spaced.map((position) => position + shift);
}

// Both rendering paths use this exact painter. All DOM measurements arrive in SceneSize.
export function createElfRenderer(surface: DrawingSurface, typeface: string) {
  const context = surface.getContext("2d", { alpha: false, desynchronized: true });
  if (!context) throw new Error("2D drawing context is unavailable");
  const drawing = context;
  const assemblyWorld = createAssemblyWorld();
  const textures: DrawingSurface[] = [];
  let locale: "ru" | "en" = "ru";
  let preview = -1;
  let targets: HitTarget[] = [];
  let frame = initialFrame;
  let width = 0;
  let height = 0;
  let headerBottom = 96;
  let footerHeight = 65;
  let copyTop = 320;
  let copyRight = 0;
  let copyTops = SECTION_IDS.map(() => 320);
  let copyRights = SECTION_IDS.map(() => 0);
  let compactTrace = false;
  let pixelRatio = 1;
  const mono = typeface;
  let texturesReady = false;
  let recordTop = 0;
  let recordRight = 0;
  let activeStage = 0;
  let selection = initialSelection();
  let flightStartedAt = -1;
  let lineFlight = 1;
  let projectFocus = [1, 0, 0];
  let focusTransition: FocusTransition | null = null;
  function createRectangleGlow(glowWidth: number, glowHeight: number, color: string, fill: string, stroke?: string): RectangleGlow {
    const padding = 64;
    const image = createTexture();
    image.width = glowWidth + padding * 2;
    image.height = glowHeight + padding * 2;
    const ink = image.getContext("2d");
    if (ink) {
      ink.shadowColor = color;
      ink.shadowBlur = 28;
      ink.fillStyle = fill;
      ink.fillRect(padding, padding, glowWidth, glowHeight);
      if (stroke) {
        ink.strokeStyle = stroke;
        ink.strokeRect(padding, padding, glowWidth, glowHeight);
      }
      ink.clearRect(padding - 2, padding - 2, glowWidth + 4, glowHeight + 4);
    }
    return { image, width: glowWidth, height: glowHeight, padding };
  }

  // Rasterize large soft shadows once. Repainting their blur on every frame
  // makes Canvas rendering expensive even when the JavaScript work is small.
  const planeGlow = createRectangleGlow(720, 400, "#0abab529", "#061714f2");
  const profileLight = createTexture();
  profileLight.width = cellWidth;
  profileLight.height = strip.height;
  const beam = profileLight.getContext("2d")!;
  const tint = beam.createLinearGradient(0, 0, cellWidth, 0);
  tint.addColorStop(0, "#0abab500");
  tint.addColorStop(0.5, "#0abab54d");
  tint.addColorStop(1, "#0abab500");
  beam.fillStyle = tint;
  beam.fillRect(0, 0, cellWidth, strip.height);
  const materialGlow = createRectangleGlow(720, 400, "#0abab5", "#0abab508", "#9cf5e6a8");

  function createPointGlow(radius: number, ring = false) {
    const image = createTexture();
    image.width = image.height = 80;
    const ink = image.getContext("2d");
    if (ink) {
      ink.shadowColor = "#0abab5";
      ink.shadowBlur = ring ? 18 : 20;
      ink.fillStyle = ink.strokeStyle = "#d6fff1";
      ink.beginPath();
      ink.arc(40, 40, radius, 0, Math.PI * 2);
      if (ring) ink.stroke();
      else ink.fill();
      ink.shadowBlur = 0;
      ink.globalCompositeOperation = "destination-out";
      if (ring) { ink.lineWidth = 2; ink.stroke(); }
      else ink.fill();
    }
    return image;
  }

  const flightGlow = createPointGlow(2.5);
  const traceGlow = createPointGlow(3);
  const breakpointGlow = createPointGlow(5);
  const ringGlow = createPointGlow(10, true);

  function drawPointGlow(x: number, y: number, glow: DrawingSurface) {
    drawing.drawImage(glow, x - glow.width / 2, y - glow.height / 2);
  }

  function createTextures() {
    textures.length = 0;
    for (let plane = 0; plane < planeNames.length; plane++) {
      const texture = createTexture();
      // The soft halo and the printed plate share exactly the same projection.
      // Keep them in a single texture with transparent padding.
      const { image, padding } = planeGlow;
      texture.width = image.width;
      texture.height = image.height;
      const ink = texture.getContext("2d");
      if (!ink) continue;
      ink.drawImage(image, 0, 0);
      ink.translate(padding, padding);
      ink.fillStyle = "#061614";
      ink.fillRect(0, 0, 720, 400);
      ink.strokeStyle = "#27554c";
      ink.lineWidth = 1;
      ink.strokeRect(0.5, 0.5, 719, 399);
      ink.fillStyle = "#9ce6db";
      ink.font = `400 23px ${mono}`;
      ink.fillText(planeNames[plane], 24, 36);
      ink.fillStyle = "#568f83";
      ink.font = `400 14px ${mono}`;
      ink.fillText(["7f 45 4c 46 / ELF64", "00401000 / r-x", "00402000 / r--", "00403000 / rw-"][plane], 24, 62);
      ink.strokeStyle = "#1b3d35";
      ink.beginPath();
      ink.moveTo(22, 79);
      ink.lineTo(698, 79);
      ink.stroke();
      if (plane === 1) {
        elfInstructions.forEach((instruction, row) => {
          const y = 117 + row * 35;
          ink.font = `400 17px ${mono}`;
          ink.fillStyle = "#4d7e70";
          ink.fillText((0x401000 + instruction.offset).toString(16), 25, y);
          ink.fillStyle = "#70a997";
          ink.fillText(instruction.bytes, 134, y);
          ink.fillStyle = "#bbdfd3";
          ink.fillText(instruction.code, 350, y);
        });
      } else {
        const payloads = [
          [0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          [],
          Array.from(new TextEncoder().encode("linux\0reverse\0ctf\0")),
          [0xad, 0xbc, 0xa7, 0, 0, 0, 0, 0],
        ];
        const payload = payloads[plane];
        ink.font = `400 16px ${mono}`;
        for (let row = 0; row < 8; row++) {
          for (let column = 0; column < 15; column++) {
            const value = payload[(row * 15 + column) % payload.length];
            ink.fillStyle = (column + row) % 5 === 0 ? "#79b7a5" : "#366e5e";
            ink.fillText(value.toString(16).padStart(2, "0"), 25 + column * 45, 112 + row * 31);
          }
        }
        if (plane === 2) {
          ink.fillStyle = "#082a22";
          ink.fillRect(strip.x, strip.y, strip.width, strip.height);
          ink.fillStyle = "#a2f2de";
          ink.font = `400 25px ${mono}`;
          ink.textAlign = "center";
          ink.textBaseline = "middle";
          profiles.forEach(({ label, center }) => ink.fillText(label, center, strip.y + strip.height / 2));
        }
        if (plane === 3) {
          ink.fillStyle = "#092a23";
          ink.fillRect(15, 301, 690, 71);
          ink.fillStyle = "#a1eddb";
          ink.font = `400 25px ${mono}`;
          ink.fillText("ad bc a7  xor c8  65 74 6f", 30, 346);
        }
      }
      textures.push(texture);
    }
  }

  function camera(world: ReturnType<typeof assemblyWorld.draw>): Camera {
    const mobile = width < 760;
    copyTop = interpolate(copyTops, frame.phase);
    copyRight = interpolate(copyRights, frame.phase);
    const energy = frame.reduced ? 0 : (frame.energy ?? 0) * (frame.quality === "lite" ? 0.4 : 1);
    const velocity = frame.reduced ? 0 : (frame.velocity ?? 0) * (frame.quality === "lite" ? 0.4 : 1);
    const regionTop = headerBottom + (mobile ? 14 : 24);
    const regionBottom = mobile ? copyTop - 18 : height - footerHeight - 40;
    const availableHeight = Math.max(80, regionBottom - regionTop);
    const verticalExtent = interpolate(cameraStops.extent, frame.phase);
    const horizontalScale = mobile ? width / 8.65 : width / interpolate(cameraStops.span, frame.phase);
    const scale = Math.min(horizontalScale, availableHeight / verticalExtent, mobile ? 52 : 104);
    const preferredCenter = mobile ? Math.min(258, Math.max(205, height * 0.34)) : height * interpolate(sceneCenterY, frame.phase);
    const halfExtent = scale * verticalExtent / 2;
    const arrival = smooth((world.arrival - 0.1) / 0.9);
    // The same rotation projects every vertex, connector and target this frame.
    const yaw = interpolate(cameraStops.yaw, frame.phase) + frame.pointerX * 0.085 + (1 - arrival) * 0.2 + velocity * 0.04;
    const pitch = interpolate(cameraStops.pitch, frame.phase) + frame.pointerY * 0.055 - (1 - arrival) * 0.12 + energy * 0.025;
    return {
      cosYaw: Math.cos(yaw), sinYaw: Math.sin(yaw),
      cosPitch: Math.cos(pitch), sinPitch: Math.sin(pitch),
      separation: interpolate(cameraStops.separation, frame.phase) * (1 + energy * 0.12),
      cx: mix(world.focusX, width * (mobile ? 0.5 : interpolate(sceneCenterX, frame.phase)), arrival),
      cy: mix(world.focusY, clamp(preferredCenter, regionTop + halfExtent, regionBottom - halfExtent), arrival),
      scale: scale * (0.14 + 0.86 * arrival) * (1 - energy * 0.07),
    };
  }

  function project(point: Point, view: Camera): ScreenPoint {
    const x = point[0] * view.cosYaw + point[2] * view.sinYaw;
    const depth = -point[0] * view.sinYaw + point[2] * view.cosYaw;
    const y = point[1] * view.cosPitch - depth * view.sinPitch;
    const z = point[1] * view.sinPitch + depth * view.cosPitch;
    return { x: view.cx + x * view.scale, y: view.cy + y * view.scale, z };
  }

  function path(points: readonly Point[], view: Camera, stroke: string, lineWidth = 1) {
    drawing.beginPath();
    points.forEach((point, index) => {
      const transformed = project(point, view);
      if (index === 0) drawing.moveTo(transformed.x, transformed.y);
      else drawing.lineTo(transformed.x, transformed.y);
    });
    drawing.strokeStyle = stroke;
    drawing.lineWidth = lineWidth;
    drawing.stroke();
  }

  function polygon(points: readonly Point[], view: Camera, fill: string, stroke?: string) {
    drawing.beginPath();
    points.forEach((point, index) => {
      const transformed = project(point, view);
      if (index === 0) drawing.moveTo(transformed.x, transformed.y);
      else drawing.lineTo(transformed.x, transformed.y);
    });
    drawing.closePath();
    drawing.fillStyle = fill;
    drawing.fill();
    if (stroke) {
      drawing.strokeStyle = stroke;
      drawing.lineWidth = 1;
      drawing.stroke();
    }
  }

  function drawRectangleGlow(points: readonly Point[], view: Camera, glow: RectangleGlow) {
    if (frame.quality === "lite") return;
    const origin = project(points[0], view);
    const horizontal = project(points[1], view);
    const vertical = project(points[3], view);
    drawing.save();
    drawing.transform(
      (horizontal.x - origin.x) / glow.width, (horizontal.y - origin.y) / glow.width,
      (vertical.x - origin.x) / glow.height, (vertical.y - origin.y) / glow.height,
      origin.x, origin.y,
    );
    drawing.drawImage(glow.image, -glow.padding, -glow.padding);
    drawing.restore();
  }

  function focusWeight(index: number) {
    const profile = index === 2 ? 1 - smooth(frame.phase) : 0;
    const material = PROJECTS >= 0 && index > 0 ? projectFocus[index - 1] * smooth(1 - Math.abs(frame.phase - PROJECTS)) : 0;
    const execution = index === 1 ? smooth(1 - Math.abs(frame.phase - ARTICLES)) : 0;
    return clamp(profile + material + execution);
  }

  function planeZ(index: number, view: Camera) {
    const base = (index - 1.5) * view.separation;
    return mix(base, -1.5 * view.separation - 0.38, focusWeight(index));
  }

  function planeOffset(index: number) {
    if (PROJECTS < 0) return 0;
    return (index - 1.5) * 0.13 * smooth(1 - Math.abs(frame.phase - PROJECTS));
  }

  function planeCorners(index: number, view: Camera): Point[] {
    const x = planeOffset(index);
    const z = planeZ(index, view);
    return [[-3 + x, -1.66, z], [3 + x, -1.66, z], [3 + x, 1.66, z], [-3 + x, 1.66, z]];
  }

  function profilePoint(x: number, y: number, view: Camera): Point {
    return [-3 + planeOffset(2) + x * 6 / 720, -1.66 + y * 3.32 / 400, planeZ(2, view)];
  }

  function profileCorners(index: number, view: Camera): Point[] {
    const left = profiles[index].left;
    const right = left + cellWidth;
    const bottom = strip.y + strip.height;
    return [
      profilePoint(left, strip.y, view), profilePoint(right, strip.y, view),
      profilePoint(right, bottom, view), profilePoint(left, bottom, view),
    ];
  }

  function traceMarkers(view: Camera) {
    const z = planeZ(1, view);
    const minimumX = width < 760 ? 24 : copyRight + 26;
    const sources = stopRows.map((row) => project([-3.22 + planeOffset(1), instructionY(row), z], view));
    const positions = spaceRows(sources.map((source) => source.y), 46);
    return sources.map((source, index) => ({
      source,
      x: Math.max(minimumX, source.x - (compactTrace ? 24 : 0)),
      y: compactTrace ? positions[index] : source.y,
      hitY: positions[index],
    }));
  }

  function hitTargets(view: Camera, stage: number): HitTarget[] {
    if (stage === 0) {
      return profileNames.map((_, index) => {
        const points = profileCorners(index, view).map((point) => project(point, view));
        const left = Math.min(...points.map((point) => point.x));
        const right = Math.max(...points.map((point) => point.x));
        const top = Math.min(...points.map((point) => point.y));
        const bottom = Math.max(...points.map((point) => point.y));
        const targetWidth = Math.max(44, right - left);
        const targetHeight = Math.max(44, bottom - top);
        const point = { x: (left + right) / 2, y: (top + bottom) / 2, z: 0 };
        return { x: point.x - targetWidth / 2, y: point.y - targetHeight / 2, width: targetWidth, height: targetHeight, point };
      });
    }
    if (stage === PROJECTS) {
      const mobile = width < 760;
      const targetWidth = mobile ? Math.min(96, (width - 48) / 3) : 98;
      const gap = mobile ? 8 : 14;
      const railWidth = targetWidth * 3 + gap * 2;
      const start = clamp(view.cx - railWidth / 2, mobile ? 16 : copyRight + 26, width - railWidth - 16);
      const y = mobile ? copyTop - 34 : Math.min(height - footerHeight - 38, view.cy + view.scale * 3.5);
      return [0, 1, 2].map((index) => ({
        x: start + index * (targetWidth + gap), y: y - 22, width: targetWidth, height: 44,
        point: project([-2.65 + planeOffset(index + 1), -1.45, planeZ(index + 1, view)], view),
      }));
    }
    if (stage === ARTICLES) {
      return traceMarkers(view).map((point) => ({
        x: point.x - 22, y: point.hitY - 22, width: 44, height: 44,
        point: { x: point.x, y: point.y, z: 0 },
      }));
    }

    return [];
  }

  function drawInteractions(view: Camera, objectVisibility: number) {
    const stage = activeStage;
    const available = objectVisibility > 0.6 && Math.abs(frame.phase - stage) < 0.14 && (frame.intro ?? 1) >= 0.995;
    targets = available ? hitTargets(view, stage) : [];
    if (targets.length === 0) return;
    if (stage === PROJECTS) {
      drawing.save();
      targets.forEach((target, index) => {
        drawing.beginPath();
        drawing.moveTo(target.point.x, target.point.y);
        drawing.lineTo(target.x + target.width / 2, target.y + 4);
        drawing.strokeStyle = index === selection[stage] ? "#73cbb47a" : "#40837450";
        drawing.lineWidth = 0.75;
        drawing.stroke();
      });
      drawing.restore();
    }
    if (stage === 0 || preview < 0 || !targets[preview]) return;
    drawing.save();
    if (stage === PROJECTS) {
      const corners = planeCorners(preview + 1, view);
      drawRectangleGlow(corners, view, materialGlow);
      polygon(corners, view, "#0abab508", "#9cf5e6a8");
    }
    if (stage === ARTICLES) {
      const target = targets[preview];
      drawPointGlow(target.point.x, target.point.y, ringGlow);
      drawing.beginPath();
      drawing.arc(target.point.x, target.point.y, 10, 0, Math.PI * 2);
      drawing.strokeStyle = "#b0ffec";
      drawing.lineWidth = 1;
      drawing.stroke();
      drawing.fillStyle = "#b0ffec";
      drawing.font = `400 11px ${mono}`;
      const label = articleNames[locale][preview];
      drawing.fillText(label, clamp(target.point.x + 14, 16, width - drawing.measureText(label).width - 16), target.point.y - 12);
    }
    drawing.restore();
  }

  function drawPlanes(view: Camera, opacity: number) {
    const planes = planeNames.map((_, index) => {
      const z = planeZ(index, view);
      return { index, depth: project([0, 0, z], view).z };
    }).sort((first, second) => second.depth - first.depth);
    drawing.save();
    drawing.globalAlpha *= opacity;
    for (const plane of planes) {
      const corners = planeCorners(plane.index, view);
      const origin = project(corners[0], view);
      const horizontal = project(corners[1], view);
      const vertical = project(corners[3], view);
      drawing.save();
      drawing.globalAlpha *= mix(0.4, 1, focusWeight(plane.index));
      polygon(corners, view, "#061714f2", plane.index === 2 ? "#68bdab" : "#2c6858");
      drawing.transform((horizontal.x - origin.x) / 720, (horizontal.y - origin.y) / 720, (vertical.x - origin.x) / 400, (vertical.y - origin.y) / 400, origin.x, origin.y);
      const { padding } = planeGlow;
      if (frame.quality === "lite") {
        drawing.drawImage(textures[plane.index], padding, padding, 720, 400, 0, 0, 720, 400);
      } else {
        drawing.drawImage(textures[plane.index], -padding, -padding);
      }
      if (plane.index === 2) {
        // Paint once in the plate's own transform, including during pointer motion.
        const hovered = activeStage === 0 && preview >= 0 && Boolean(profiles[preview]);
        const active = profiles[selection[0]];
        const highlight = hovered ? profiles[preview] : active;
        drawing.drawImage(profileLight, highlight.left, strip.y);
        drawing.fillStyle = "#9cf5e6";
        drawing.beginPath();
        drawing.arc(active.pin, strip.y + strip.height / 2, 3.2, 0, Math.PI * 2);
        drawing.fill();
        if (hovered) {
          drawing.fillStyle = "#e1fff7";
          drawing.textAlign = "center";
          drawing.textBaseline = "middle";
          drawing.font = '400 25px ' + mono;
          drawing.fillText(highlight.label, highlight.center, strip.y + strip.height / 2);
        }
      }
      if (plane.index === 1) {
        const traceOpacity = smooth(1 - Math.abs(frame.phase - ARTICLES));
        const row = stopRows[selection[ARTICLES]];
        drawing.save();
        drawing.globalAlpha *= traceOpacity;
        drawing.fillStyle = "#0abab536";
        drawing.fillRect(18, 94 + row * 35, 684, 34);
        drawing.fillStyle = "#9cf5e6";
        drawing.fillRect(18, 94 + row * 35, 3, 34);
        drawing.restore();
        const cycle = frame.reduced || frame.phase >= ARTICLES - 0.5 ? -1 : (frame.time % 8) / 0.38;
        if (cycle >= 0 && cycle < decoderSteps.length) {
          const activeRow = decoderSteps[Math.floor(cycle)];
          drawing.fillStyle = "#0abab51e";
          drawing.fillRect(20, 95 + activeRow * 35, 680, 32);
          drawing.fillStyle = "#9cf5e6aa";
          drawing.fillRect(20, 95 + activeRow * 35, 2, 32);
        }
      }
      if (!frame.reduced && frame.phase < ARTICLES - 0.5) {
        const cycle = frame.time % 7;
        if (cycle < 4.8) {
          const beam = -100 + cycle / 4.8 * 920;
          const glare = drawing.createLinearGradient(beam - 95, 0, beam + 12, 0);
          glare.addColorStop(0, "#0abab500");
          glare.addColorStop(0.88, "#9cf5e648");
          glare.addColorStop(1, "#9cf5e600");
          drawing.fillStyle = glare;
          // Only the moving highlight can extend outside the plate.
          const left = Math.max(0, beam - 95);
          const right = Math.min(720, beam + 12);
          if (left < right) drawing.fillRect(left, 0, right - left, 400);
        }
      }
      drawing.restore();
    }
    for (const x of [-3, 3]) {
      for (const y of [-1.66, 1.66]) {
        path([[x, y, -1.5 * view.separation], [x, y, 1.5 * view.separation]], view, "#5baf9652");
      }
    }
    drawing.restore();
  }

  function drawMaterialLabel(view: Camera, opacity: number) {
    drawing.save();
    drawing.globalAlpha *= opacity;
    const index = selection[PROJECTS];
    const z = planeZ(index + 1, view);
    const x = planeOffset(index + 1);
    const end: Point = [3.4 + x, 0.7 - index * 0.6, z];
    path([[2.8 + x, end[1], z], end], view, "#9cf5e6");
    const point = project(end, view);
    const name = materialNames[index];
    drawing.fillStyle = "#c7ffec";
    drawing.font = `400 ${width < 760 ? 11 : 12}px ${mono}`;
    const textWidth = drawing.measureText(name).width;
    const rightAligned = point.x + textWidth + 10 > width - 18;
    drawing.textAlign = rightAligned ? "right" : "left";
    drawing.fillText(name, rightAligned ? Math.min(point.x - 7, width - 18) : point.x + 7, point.y + 4);
    drawing.restore();
  }

  function drawExtraction(view: Camera, opacity: number) {
    const top = recordTop - (frame.recordPan ?? 0);
    if (top < headerBottom || top > height - footerHeight) return;
    drawing.save();
    drawing.globalAlpha *= opacity;
    const selected = selection[0];
    const source = project(profilePoint(profiles[selected].pin, strip.y + strip.height / 2, view), view);
    const end = { x: Math.min(recordRight + 8, width - 90), y: top + 6 };
    const controlA = { x: source.x - 90, y: source.y };
    const controlB = { x: end.x + 85, y: end.y };
    drawing.beginPath();
    drawing.moveTo(source.x, source.y);
    drawing.bezierCurveTo(controlA.x, controlA.y, controlB.x, controlB.y, end.x, end.y);
    drawing.strokeStyle = "#65bfa155";
    drawing.lineWidth = 1;
    drawing.stroke();
    const t = lineFlight;
    const u = 1 - t;
    const x = u * u * u * source.x + 3 * u * u * t * controlA.x + 3 * u * t * t * controlB.x + t * t * t * end.x;
    const y = u * u * u * source.y + 3 * u * u * t * controlA.y + 3 * u * t * t * controlB.y + t * t * t * end.y;
    drawPointGlow(x, y, flightGlow);
    drawing.beginPath();
    drawing.arc(x, y, 2.5, 0, Math.PI * 2);
    drawing.fillStyle = "#d6fff1";
    drawing.fill();
    drawing.fillStyle = "#a1eedc";
    drawing.font = `400 11px ${mono}`;
    const word = t < 0.5 ? ["6c 69 6e 75 78", "72 65 76", "63 74 66"][selected] : profileNames[selected];
    drawing.fillText(word, clamp(x + 8, 18, width - drawing.measureText(word).width - 18), y + 4);
    drawing.restore();
  }

  function drawTrace(view: Camera, opacity: number) {
    drawing.save();
    drawing.globalAlpha *= opacity;
    const z = planeZ(1, view);
    const offset = planeOffset(1);
    const rail = -3.22 + offset;
    const selected = selection[ARTICLES];
    path([[rail, instructionY(0), z], [rail, instructionY(6), z]], view, "#4baf98");
    path([[2.95 + offset, instructionY(5), z], [3.25 + offset, instructionY(5), z], [3.25 + offset, instructionY(2), z], [2.95 + offset, instructionY(2), z]], view, "#0abab5");
    polygon([[3.04 + offset, instructionY(2) - 0.055, z], [2.94 + offset, instructionY(2), z], [3.04 + offset, instructionY(2) + 0.055, z]], view, "#9cf5e6");
    const markers = traceMarkers(view);
    stopRows.forEach((row, index) => {
      const point = markers[index];
      const active = index === selected;
      path([[rail, instructionY(row), z], [-2.86 + offset, instructionY(row), z]], view, active ? "#9cf5e6" : "#376f60");
      drawing.beginPath();
      drawing.moveTo(point.source.x, point.source.y);
      drawing.lineTo(point.x, point.y);
      drawing.strokeStyle = active ? "#9cf5e6a8" : "#376f6080";
      drawing.lineWidth = 1;
      drawing.stroke();
      drawing.beginPath();
      drawing.arc(point.x, point.y, active ? 5 : 3, 0, Math.PI * 2);
      drawing.fillStyle = active ? "#9cf5e6" : "#09251f";
      drawing.strokeStyle = active ? "#c0fff0" : "#4baf98";
      if (active) drawPointGlow(point.x, point.y, breakpointGlow);
      drawing.fill();
      drawing.stroke();
    });
    const selectedRow = stopRows[selected];
    const marker = markers[selected];
    const railPoint = project([rail, mix(instructionY(0), instructionY(selectedRow), Math.min(1, lineFlight / 0.8)), z], view);
    const markerFlight = smooth((lineFlight - 0.8) / 0.2);
    const point = { x: mix(railPoint.x, marker.x, markerFlight), y: mix(railPoint.y, marker.y, markerFlight) };
    drawing.beginPath();
    drawing.arc(point.x, point.y, 3, 0, Math.PI * 2);
    drawing.fillStyle = "#d7fff2";
    drawPointGlow(point.x, point.y, traceGlow);
    drawing.fill();
    const tag = project([-2.8 + offset, -1.92, z], view);
    drawing.font = `400 12px ${mono}`;
    drawing.fillStyle = "#b9f8e8";
    drawing.fillText(`break *0x${(0x401000 + elfInstructions[selectedRow].offset).toString(16)}`, Math.max(18, tag.x), tag.y);
    drawing.restore();
  }

  function drawSymbols(view: Camera, opacity: number) {
    drawing.save();
    drawing.globalAlpha *= opacity;
    const z = -0.8;
    polygon([[-3, -1.32, z], [0.1, -1.32, z], [0.1, 1.3, z], [-3, 1.3, z]], view, "#061714f5", "#387d6e");
    polygon([[0.8, -1.32, -0.15], [3.35, -1.32, -0.15], [3.35, 1.3, -0.15], [0.8, 1.3, -0.15]], view, "#061714f5", "#387d6e");
    const textSize = Math.min(width < 760 ? 11 : 14, Math.max(8, view.scale * 0.32));
    drawing.font = '400 ' + textSize + 'px ' + mono;
    drawing.fillStyle = "#9cf5e6";
    const origin = project([-2.78, -0.88, z], view);
    const got = project([1, -0.88, -0.15], view);
    drawing.fillText(".dynsym", origin.x, origin.y);
    drawing.fillText(".got", got.x, got.y);
    const selected = selection[CONTACT];
    drawing.textBaseline = "middle";
    for (let i = 0; i < 2; i++) {
      const y = -0.2 + i * 0.82;
      const active = selected === i;
      if (active) {
        polygon([[-2.9, y - 0.28, z], [0, y - 0.28, z], [0, y + 0.28, z], [-2.9, y + 0.28, z]], view, "#0abab52a");
      }
      path([[-0.05, y, z], [0.8, y, -0.15], [1.05, y, -0.15]], view, active ? "#9cf5e6" : "#35796f");
      const symbol = project([-2.75, y, z], view);
      const binding = project([1.05, y, -0.15], view);
      drawing.fillStyle = active ? "#d0fff1" : "#81bcae";
      drawing.fillText(i === 0 ? "GitHub" : "email", symbol.x, symbol.y);
      drawing.fillText(i === 0 ? "@etoq" : "proton.me", binding.x + 6, binding.y, view.scale * 2 - 5);
      if (!active) continue;
      const t = smooth(lineFlight);
      const point = project([mix(-0.05, 1.05, t), y, mix(z, -0.15, t)], view);
      drawPointGlow(point.x, point.y, flightGlow);
      drawing.beginPath();
      drawing.arc(point.x, point.y, 2.5, 0, Math.PI * 2);
      drawing.fill();
    }
    drawing.restore();
  }

  // A fixed falloff, translated with the camera. Energy only changes its opacity.
  const halo = createTexture();
  halo.width = halo.height = 1024;
  const light = halo.getContext("2d")!;
  const falloff = light.createRadialGradient(512, 512, 0, 512, 512, 512);
  falloff.addColorStop(0, "#0abab5");
  falloff.addColorStop(1, "#0abab500");
  light.fillStyle = falloff;
  light.fillRect(0, 0, 1024, 1024);

  function draw() {
    drawing.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    drawing.fillStyle = "#020708";
    drawing.fillRect(0, 0, width, height);
    const world = assemblyWorld.draw(drawing, width, height, frame);
    const view = camera(world);
    const entrance = smooth(((frame.intro ?? 1) - 0.5) / 0.5);
    const objectVisibility = smooth((world.arrival - 0.28) / 0.72) * entrance;
    const energy = frame.reduced ? 0 : (frame.energy ?? 0) * (frame.quality === "lite" ? 0.4 : 1);
    const radius = width * 0.58;
    drawing.globalAlpha = 0.078 + energy * 0.16;
    drawing.drawImage(halo, view.cx - radius, view.cy - radius, radius * 2, radius * 2);
    drawing.globalAlpha = 1;
    const traceOpacity = smooth(1 - Math.abs(frame.phase - ARTICLES));
    const symbolOpacity = smooth(1 - Math.abs(frame.phase - CONTACT));
    drawing.save();
    drawing.globalAlpha = objectVisibility;
    if (objectVisibility > 0) drawPlanes(view, 1 - symbolOpacity * 0.82);
    if (PROJECTS >= 0 && objectVisibility > 0 && frame.phase > 0 && frame.phase < ARTICLES) drawMaterialLabel(view, smooth(1 - Math.abs(frame.phase - PROJECTS)));
    if (objectVisibility > 0 && traceOpacity > 0) drawTrace(view, traceOpacity);
    if (objectVisibility > 0 && symbolOpacity > 0) drawSymbols(view, symbolOpacity);
    drawing.restore();
    if (width >= 760) {
      const rightCopy = smooth(frame.phase - ARTICLES);
      const shade = drawing.createLinearGradient(0, 0, width, 0);
      shade.addColorStop(0, `rgba(2, 7, 8, ${0.92 * (1 - rightCopy)})`);
      shade.addColorStop(0.34, `rgba(2, 7, 8, ${0.69 * (1 - rightCopy)})`);
      shade.addColorStop(0.52, "#02070800");
      shade.addColorStop(0.68, `rgba(2, 7, 8, ${0.6 * rightCopy})`);
      shade.addColorStop(1, `rgba(2, 7, 8, ${0.94 * rightCopy})`);
      drawing.fillStyle = shade;
      const left = rightCopy === 1 ? width * 0.52 : 0;
      const right = rightCopy === 0 ? width * 0.52 : width;
      drawing.fillRect(left, 0, right - left, height);
    }
    if (width < 760) {
      const shade = drawing.createLinearGradient(0, copyTop - 45, 0, copyTop + 40);
      shade.addColorStop(0, "#02070800");
      shade.addColorStop(1, "#020708f0");
      drawing.fillStyle = shade;
      drawing.fillRect(0, copyTop - 45, width, height - copyTop + 45);
    }
    if (width >= 760 && frame.phase < 0.75 && objectVisibility > 0) drawExtraction(view, (1 - smooth((frame.phase - 0.35) / 0.4)) * objectVisibility);
    drawInteractions(view, objectVisibility);
  }

  function resize(size: SceneSize) {
    ({ width, height, headerBottom, footerHeight, copyTops, copyRights, recordTop, recordRight } = size);
    const traceHeight = Math.max(80, height - headerBottom - footerHeight - 64);
    const traceScale = Math.min(width / 14, traceHeight / 4.1, 104);
    compactTrace = width < 760 || traceScale * 3.32 * 35 / 400 < 24;
    const rebuild = !texturesReady || Math.abs(pixelRatio - size.pixelRatio) > 0.05;
    pixelRatio = size.pixelRatio;
    const w = Math.round(width * pixelRatio);
    const h = Math.round(size.canvasHeight * pixelRatio);
    if (surface.width !== w) surface.width = w;
    if (surface.height !== h) surface.height = h;
    if (rebuild) {
      assemblyWorld.rebuild(mono, pixelRatio);
      createTextures();
      texturesReady = true;
    }
  }

  function render(request: SceneRequest): SceneResponse {
    if (request.geometry) resize(request.geometry);
    ({ locale, preview } = request);
    const next = request.frame;
    const nextStage = Math.round(clamp(next.phase, 0, CONTACT));
    const nextSelection = selection.map((_, index) => clamp(Math.round(next.selected[index] ?? 0), 0, index < ARTICLES ? 2 : 1));
    const changed = nextSelection.some((value, index) => value !== selection[index]);
    if (nextStage !== activeStage || changed) flightStartedAt = next.time;
    if (PROJECTS >= 0 && nextSelection[PROJECTS] !== selection[PROJECTS]) {
      const target = [0, 1, 2].map((index) => Number(index === nextSelection[PROJECTS]));
      focusTransition = { from: [...projectFocus], to: target, startedAt: next.time };
    }
    selection = nextSelection;
    activeStage = nextStage;
    frame = { ...next, phase: clamp(next.phase, 0, CONTACT) };
    lineFlight = next.reduced || flightStartedAt < 0 ? 1 : clamp((next.time - flightStartedAt) / 0.9);
    if (focusTransition) {
      const transition = focusTransition;
      const fraction = next.reduced ? 1 : smooth((next.time - transition.startedAt) / 0.65);
      projectFocus = transition.from.map((value, index) => mix(value, transition.to[index], fraction));
      if (fraction === 1) focusTransition = null;
    }
    draw();
    return { stage: activeStage, targets };
  }

  return { render, dispose: () => { assemblyWorld.dispose(); textures.length = 0; } };
}

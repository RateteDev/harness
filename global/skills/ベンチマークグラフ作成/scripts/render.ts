#!/usr/bin/env bun

import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";

type ChartType = "scatter" | "bar";
type ThemeMode = "dark" | "light";
type BadgeMode = "none" | "light" | "dark";
type CueCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

interface AxisFormat {
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

interface CueConfig {
  text: string;
  corner?: CueCorner;
  color?: string;
}

interface LegendItem {
  label: string;
  color: string;
  darkColor?: string;
  shape?: "dot" | "square";
}

interface ScatterPointInput {
  label: string;
  x: number;
  y: number;
  icon: string;
  color?: string;
  badge?: BadgeMode;
  invertOnDark?: boolean;
  highlight?: boolean;
}

interface BarItemInput {
  label: string;
  value: number;
  secondaryValue?: number;
  icon: string;
  color?: string;
  darkColor?: string;
  badge?: BadgeMode;
  invertOnDark?: boolean;
}

interface ChartInput {
  type: ChartType;
  title: string;
  subtitle?: string;
  theme?: ThemeMode;
  xLabel?: string;
  yLabel?: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  xTicks?: number[];
  yTicks?: number[];
  xFormat?: AxisFormat;
  yFormat?: AxisFormat;
  valueFormat?: AxisFormat;
  cue?: CueConfig;
  legend?: LegendItem[];
  width?: number;
  height?: number;
  scale?: number;
  points?: ScatterPointInput[];
  items?: BarItemInput[];
}

interface ResolvedPoint {
  label: string;
  x: number;
  y: number;
  iconUri: string;
  color: string;
  badge: BadgeMode;
  invertOnDark: boolean;
  highlight: boolean;
}

interface ResolvedBarItem {
  label: string;
  value: number;
  secondaryValue?: number;
  iconUri: string;
  color: string;
  badge: BadgeMode;
  invertOnDark: boolean;
}

interface ThemePalette {
  bg: string;
  title: string;
  subtitle: string;
  grid: string;
  axis: string;
  tick: string;
  axisLabel: string;
  label: string;
  cue: string;
  secondaryBar: string;
  haloOpacity: number;
  defaultColors: string[];
}

const THEMES: Record<ThemeMode, ThemePalette> = {
  dark: {
    bg: "#0d0f12",
    title: "#f3f4f6",
    subtitle: "#8b93a1",
    grid: "#232832",
    axis: "#303642",
    tick: "#8b93a1",
    axisLabel: "#9ca3af",
    label: "#e5e7eb",
    cue: "#34d399",
    secondaryBar: "#272d38",
    haloOpacity: 0.2,
    defaultColors: [
      "#34a853",
      "#d4835f",
      "#4f8cff",
      "#52525b",
      "#0ea5e9",
      "#f97316",
      "#2dd4bf",
      "#a78bfa",
    ],
  },
  light: {
    bg: "#ffffff",
    title: "#111827",
    subtitle: "#6b7280",
    grid: "#e5e7eb",
    axis: "#d1d5db",
    tick: "#6b7280",
    axisLabel: "#4b5563",
    label: "#1f2937",
    cue: "#16a34a",
    secondaryBar: "#e5e7eb",
    haloOpacity: 0.16,
    defaultColors: [
      "#2e9e51",
      "#c87a58",
      "#2563eb",
      "#18181b",
      "#0284c7",
      "#ea580c",
      "#0d9488",
      "#7c3aed",
    ],
  },
};

const DEFAULT_WIDTH = 680;
const DEFAULT_SCATTER_HEIGHT = 480;
const DEFAULT_SCALE = 2;
const FETCH_TIMEOUT_MS = 15_000;

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

const USAGE = `render.ts - Generate editorial benchmark charts (2D scatter or horizontal bar) in dark or light theme.

Usage:
  bun run scripts/render.ts --input <data.json> --output <out.png> [options]

Options:
  -i, --input <path>      Input JSON file path (or "-" for stdin) [required]
  -o, --output <path>     Output PNG file path [required]
  -t, --theme <mode>      Theme: "dark" or "light" (overrides JSON theme; default: "dark")
      --html-out <path>   Optional path to also save the rendered HTML
      --width <px>        CSS canvas width (default: ${DEFAULT_WIDTH})
      --height <px>       CSS canvas height (scatter default: ${DEFAULT_SCATTER_HEIGHT}; bar default: auto)
      --scale <factor>    Device scale factor for PNG output (default: ${DEFAULT_SCALE})
  -h, --help              Show this help

Scatter JSON example (type: "scatter", default when "points" is present):
{
  "type": "scatter",
  "title": "軽量モデルの性能 vs 1セッション費用",
  "subtitle": "20.00M 換算 / Artificial Analysis Intelligence Index v5.0",
  "theme": "dark",
  "xFormat": { "prefix": "$", "decimals": 2 },
  "yFormat": { "decimals": 0 },
  "cue": { "text": "↖ 安くて賢い", "corner": "top-left" },
  "points": [
    {
      "label": "Gemini Flash",
      "x": 0.12,
      "y": 42,
      "icon": "https://example.com/gemini.svg",
      "color": "#34a853",
      "highlight": true
    },
    {
      "label": "GPT-6 Luna",
      "x": 0.27,
      "y": 28,
      "icon": "https://openai.com/favicon.ico",
      "invertOnDark": true
    }
  ]
}

Horizontal bar JSON example (type: "bar", default when "items" is present):
{
  "type": "bar",
  "title": "モデル別スコア比較",
  "subtitle": "Artificial Analysis Intelligence Index v5.0",
  "theme": "light",
  "xFormat": { "suffix": "%", "decimals": 0 },
  "valueFormat": { "suffix": "%", "decimals": 1 },
  "legend": [
    { "label": "Anthropic", "color": "#c87a58" },
    { "label": "OpenAI", "color": "#27272a", "darkColor": "#71717a" }
  ],
  "items": [
    {
      "label": "Claude Opus 5.5",
      "value": 58,
      "secondaryValue": 64,
      "icon": "https://claude.ai/apple-touch-icon.png",
      "color": "#c87a58"
    },
    {
      "label": "GPT-6 Astra",
      "value": 57,
      "icon": "https://openai.com/favicon.ico",
      "color": "#27272a",
      "darkColor": "#71717a",
      "invertOnDark": true
    }
  ]
}

Common optional fields:
  subtitle, theme ("dark"|"light"), xLabel, yLabel, xDomain ([min,max]), yDomain ([min,max]),
  xTicks (number[]), yTicks (number[]), xFormat, yFormat, valueFormat, width, height, scale
Scatter-only optional fields:
  cue: { text, corner?: "top-left"|"top-right"|"bottom-left"|"bottom-right", color? }
  points[].highlight (bool): draw a subtle translucent circular halo behind the icon to emphasize a focal point
Bar-only optional fields:
  legend: [{ label, color, darkColor?, shape?: "dot"|"square" }] (optional color key when bars are grouped by provider/category)
  items[].secondaryValue (number): draw a muted background bar behind the main bar (e.g. mid-run peak)
  items[].darkColor (hex): override bar color on dark theme (useful for dark brand colors like #27272a)
Icon options per point/item:
  icon (local path or https:// URL, required), badge ("none"|"light"|"dark"),
  invertOnDark (bool): invert fixed dark monochrome icons on dark theme (unnecessary for prefers-color-scheme SVGs)`;

function fail(message: string, code = 1): never {
  process.stderr.write(`error: ${message}\n`);
  process.exit(code);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function parsePositiveNumber(raw: string, name: string): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    fail(`${name} must be a positive number`, 2);
  }
  return num;
}

function parseArgs(argv: string[]): {
  input: string;
  output: string;
  theme?: ThemeMode;
  htmlOut?: string;
  width?: number;
  height?: number;
  scale?: number;
} {
  let input = "";
  let output = "";
  let theme: ThemeMode | undefined;
  let htmlOut: string | undefined;
  let width: number | undefined;
  let height: number | undefined;
  let scale: number | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      process.stdout.write(`${USAGE}\n`);
      process.exit(0);
    }
    const next = argv[i + 1];
    if (arg === "-i" || arg === "--input") {
      if (!next) fail("--input requires a value", 2);
      input = next;
      i += 1;
    } else if (arg === "-o" || arg === "--output") {
      if (!next) fail("--output requires a value", 2);
      output = next;
      i += 1;
    } else if (arg === "-t" || arg === "--theme") {
      if (next !== "dark" && next !== "light") fail('--theme must be "dark" or "light"', 2);
      theme = next;
      i += 1;
    } else if (arg === "--html-out") {
      if (!next) fail("--html-out requires a value", 2);
      htmlOut = next;
      i += 1;
    } else if (arg === "--width") {
      if (!next) fail("--width requires a value", 2);
      width = parsePositiveNumber(next, "--width");
      i += 1;
    } else if (arg === "--height") {
      if (!next) fail("--height requires a value", 2);
      height = parsePositiveNumber(next, "--height");
      i += 1;
    } else if (arg === "--scale") {
      if (!next) fail("--scale requires a value", 2);
      scale = parsePositiveNumber(next, "--scale");
      i += 1;
    } else {
      fail(`unknown option: ${arg}`, 2);
    }
  }

  if (!input || !output) {
    fail("--input and --output are required (use --help for usage)", 2);
  }
  return { input, output, theme, htmlOut, width, height, scale };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateDomain(raw: unknown, name: string): [number, number] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw) || raw.length !== 2) fail(`${name} must be a [min, max] array`, 2);
  const [min, max] = raw;
  if (typeof min !== "number" || typeof max !== "number" || !Number.isFinite(min) || !Number.isFinite(max)) {
    fail(`${name} values must be finite numbers`, 2);
  }
  if (min >= max) fail(`${name}[0] must be smaller than ${name}[1]`, 2);
  return [min, max];
}

function validateTicks(raw: unknown, name: string): number[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw) || raw.length === 0) fail(`${name} must be a non-empty number array`, 2);
  for (const item of raw) {
    if (typeof item !== "number" || !Number.isFinite(item)) fail(`${name} must contain only finite numbers`, 2);
  }
  return raw;
}

function validateColor(raw: unknown, field: string): string | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== "string" || !/^#[0-9a-fA-F]{3,8}$/.test(raw)) {
    fail(`${field} must be a hex color like #34a853`, 2);
  }
  return raw;
}

function validateBadge(raw: unknown, field: string): BadgeMode {
  const badge = raw ?? "none";
  if (badge !== "none" && badge !== "light" && badge !== "dark") {
    fail(`${field} must be "none", "light", or "dark"`, 2);
  }
  return badge;
}

function validateInput(raw: unknown): ChartInput {
  if (!isRecord(raw)) fail("input JSON must be an object", 2);
  if (typeof raw.title !== "string" || raw.title.trim() === "") {
    fail("title is required and must be a non-empty string", 2);
  }
  if (raw.theme !== undefined && raw.theme !== "dark" && raw.theme !== "light") {
    fail('theme must be "dark" or "light"', 2);
  }

  let type: ChartType;
  if (raw.type !== undefined) {
    if (raw.type !== "scatter" && raw.type !== "bar") fail('type must be "scatter" or "bar"', 2);
    type = raw.type;
  } else if (Array.isArray(raw.items)) {
    type = "bar";
  } else {
    type = "scatter";
  }

  let points: ScatterPointInput[] | undefined;
  let items: BarItemInput[] | undefined;

  if (type === "scatter") {
    if (!Array.isArray(raw.points) || raw.points.length === 0) {
      fail('points is required and must be a non-empty array for type="scatter"', 2);
    }
    points = raw.points.map((item, idx) => {
      if (!isRecord(item)) fail(`points[${idx}] must be an object`, 2);
      if (typeof item.label !== "string" || item.label.trim() === "") fail(`points[${idx}].label is required`, 2);
      if (typeof item.x !== "number" || !Number.isFinite(item.x)) fail(`points[${idx}].x must be a finite number`, 2);
      if (typeof item.y !== "number" || !Number.isFinite(item.y)) fail(`points[${idx}].y must be a finite number`, 2);
      if (typeof item.icon !== "string" || item.icon.trim() === "") fail(`points[${idx}].icon is required`, 2);
      return {
        label: item.label.trim(),
        x: item.x,
        y: item.y,
        icon: item.icon.trim(),
        color: validateColor(item.color, `points[${idx}].color`),
        badge: validateBadge(item.badge, `points[${idx}].badge`),
        invertOnDark: Boolean(item.invertOnDark),
        highlight: Boolean(item.highlight),
      };
    });
  } else {
    if (!Array.isArray(raw.items) || raw.items.length === 0) {
      fail('items is required and must be a non-empty array for type="bar"', 2);
    }
    items = raw.items.map((item, idx) => {
      if (!isRecord(item)) fail(`items[${idx}] must be an object`, 2);
      if (typeof item.label !== "string" || item.label.trim() === "") fail(`items[${idx}].label is required`, 2);
      if (typeof item.value !== "number" || !Number.isFinite(item.value) || item.value < 0) {
        fail(`items[${idx}].value must be a non-negative finite number`, 2);
      }
      if (
        item.secondaryValue !== undefined &&
        (typeof item.secondaryValue !== "number" || !Number.isFinite(item.secondaryValue) || item.secondaryValue < 0)
      ) {
        fail(`items[${idx}].secondaryValue must be a non-negative finite number`, 2);
      }
      if (typeof item.icon !== "string" || item.icon.trim() === "") fail(`items[${idx}].icon is required`, 2);
      return {
        label: item.label.trim(),
        value: item.value,
        secondaryValue: item.secondaryValue as number | undefined,
        icon: item.icon.trim(),
        color: validateColor(item.color, `items[${idx}].color`),
        darkColor: validateColor(item.darkColor, `items[${idx}].darkColor`),
        badge: validateBadge(item.badge, `items[${idx}].badge`),
        invertOnDark: Boolean(item.invertOnDark),
      };
    });
  }

  let legend: LegendItem[] | undefined;
  if (raw.legend !== undefined) {
    if (!Array.isArray(raw.legend)) fail("legend must be an array", 2);
    legend = raw.legend.map((entry, idx) => {
      if (!isRecord(entry) || typeof entry.label !== "string" || entry.label.trim() === "") {
        fail(`legend[${idx}].label is required`, 2);
      }
      const color = validateColor(entry.color, `legend[${idx}].color`);
      if (!color) fail(`legend[${idx}].color is required`, 2);
      const shape = entry.shape ?? "dot";
      if (shape !== "dot" && shape !== "square") fail(`legend[${idx}].shape must be "dot" or "square"`, 2);
      return {
        label: entry.label.trim(),
        color,
        darkColor: validateColor(entry.darkColor, `legend[${idx}].darkColor`),
        shape,
      };
    });
  }

  return {
    type,
    title: raw.title.trim(),
    subtitle: typeof raw.subtitle === "string" ? raw.subtitle.trim() : undefined,
    theme: raw.theme as ThemeMode | undefined,
    xLabel: typeof raw.xLabel === "string" ? raw.xLabel.trim() : undefined,
    yLabel: typeof raw.yLabel === "string" ? raw.yLabel.trim() : undefined,
    xDomain: validateDomain(raw.xDomain, "xDomain"),
    yDomain: validateDomain(raw.yDomain, "yDomain"),
    xTicks: validateTicks(raw.xTicks, "xTicks"),
    yTicks: validateTicks(raw.yTicks, "yTicks"),
    xFormat: isRecord(raw.xFormat) ? (raw.xFormat as AxisFormat) : undefined,
    yFormat: isRecord(raw.yFormat) ? (raw.yFormat as AxisFormat) : undefined,
    valueFormat: isRecord(raw.valueFormat) ? (raw.valueFormat as AxisFormat) : undefined,
    cue: isRecord(raw.cue) ? (raw.cue as unknown as CueConfig) : undefined,
    legend,
    width: typeof raw.width === "number" ? parsePositiveNumber(String(raw.width), "width") : undefined,
    height: typeof raw.height === "number" ? parsePositiveNumber(String(raw.height), "height") : undefined,
    scale: typeof raw.scale === "number" ? parsePositiveNumber(String(raw.scale), "scale") : undefined,
    points,
    items,
  };
}

function detectMimeFromBytes(bytes: Uint8Array, fallbackExt: string): string | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (bytes.length >= 4 && bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) {
    return "image/x-icon";
  }
  const head = new TextDecoder().decode(bytes.subarray(0, 256)).trimStart();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) {
    return "image/svg+xml";
  }
  return MIME_BY_EXT[fallbackExt.toLowerCase()] ?? null;
}

function safeUrlLabel(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  parsed.username = "";
  parsed.password = "";
  parsed.search = "";
  parsed.hash = "";
  return parsed.href;
}

async function resolveIconToDataUri(icon: string, baseDir: string, label: string): Promise<string> {
  if (icon.startsWith("https://")) {
    const labelUrl = safeUrlLabel(icon);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(icon, {
        signal: controller.signal,
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      if (!res.ok) fail(`failed to fetch icon for "${label}" (${labelUrl}): HTTP ${res.status}`);
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.length === 0) fail(`empty icon response for "${label}" (${labelUrl})`);
      const headerMime = (res.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
      const ext = extname(new URL(icon).pathname);
      const detected = detectMimeFromBytes(buf, ext);
      const mime = headerMime.startsWith("image/") ? headerMime : detected;
      if (!mime || !mime.startsWith("image/")) fail(`icon URL for "${label}" (${labelUrl}) did not return an image`);
      return `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        fail(`timed out fetching icon for "${label}" (${labelUrl})`);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  if (icon.startsWith("http://")) fail(`icon URL for "${label}" must use https://`);
  const filePath = resolve(baseDir, icon);
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await readFile(filePath));
  } catch {
    fail(`icon file not found for "${label}": ${filePath}`);
  }
  if (bytes.length === 0) fail(`icon file is empty for "${label}": ${filePath}`);
  const mime = detectMimeFromBytes(bytes, extname(filePath));
  if (!mime) fail(`unsupported icon format for "${label}": ${filePath}`);
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

function niceStep(range: number, targetTicks: number): number {
  const safeRange = range > 0 ? range : 1;
  const rough = safeRange / Math.max(2, targetTicks);
  const exponent = Math.floor(Math.log10(rough));
  const power = 10 ** exponent;
  const fraction = rough / power;
  let niceFraction = 1;
  if (fraction <= 1.2) niceFraction = 1;
  else if (fraction <= 2.2) niceFraction = 2;
  else if (fraction <= 3.0) niceFraction = 2.5;
  else if (fraction <= 5.5) niceFraction = 5;
  else niceFraction = 10;
  return niceFraction * power;
}

function generateTicks(min: number, max: number, step: number): number[] {
  const ticks: number[] = [];
  const start = Math.ceil((min - 1e-12) / step) * step;
  for (let v = start; v <= max + 1e-12; v += step) {
    const rounded = Number(v.toPrecision(12));
    if (rounded >= min - 1e-12 && rounded <= max + 1e-12) {
      ticks.push(Object.is(rounded, -0) ? 0 : rounded);
    }
  }
  return ticks;
}

function estimateTextPx(label: string, latinPx: number, cjkPx: number): number {
  let width = 0;
  for (const ch of label) {
    width += ch.charCodeAt(0) > 0x7f ? cjkPx : latinPx;
  }
  return width;
}

function estimateScatterLabelWidthPx(label: string): number {
  return 12 + estimateTextPx(label, 7.0, 12) + 10;
}

function computeAutoXDomain(
  points: ResolvedPoint[],
  plotWidth: number
): { domain: [number, number]; ticks: number[] } {
  const xs = points.map((p) => p.x);
  const rawMin = Math.min(...xs);
  const rawMax = Math.max(...xs);
  const span = rawMax - rawMin || Math.abs(rawMax) * 0.4 || 1;
  let xMin = rawMin >= 0 ? Math.max(0, rawMin - span * 0.16) : rawMin - span * 0.16;
  let xMax = rawMax + span * 0.3;

  for (let iter = 0; iter < 5; iter += 1) {
    let requiredMax = xMax;
    for (const p of points) {
      const labelPx = estimateScatterLabelWidthPx(p.label);
      const maxRatio = Math.max(0.25, (plotWidth - labelPx) / plotWidth);
      const candidateMax = xMin + (p.x - xMin) / maxRatio;
      if (candidateMax > requiredMax) requiredMax = candidateMax;
    }
    xMax = requiredMax;
  }

  const step = niceStep(xMax - xMin, 4);
  if (rawMin >= 0 && xMin < step * 0.6) xMin = Math.max(0, rawMin - step * 0.45);
  const snappedMax = Math.ceil((xMax - 1e-12) / step) * step;
  return { domain: [xMin, snappedMax], ticks: generateTicks(xMin, snappedMax, step) };
}

function computeAutoYDomain(points: ResolvedPoint[]): { domain: [number, number]; ticks: number[] } {
  const ys = points.map((p) => p.y);
  const rawMin = Math.min(...ys);
  const rawMax = Math.max(...ys);
  const span = rawMax - rawMin || Math.abs(rawMax) * 0.4 || 1;
  const paddedMin = rawMin - span * 0.22;
  const paddedMax = rawMax + span * 0.28;
  const step = niceStep(paddedMax - paddedMin, 4);
  const snappedMin = Math.floor((paddedMin + 1e-12) / step) * step;
  const snappedMax = Math.ceil((paddedMax - 1e-12) / step) * step;
  return { domain: [snappedMin, snappedMax], ticks: generateTicks(snappedMin, snappedMax, step) };
}

function formatTick(value: number, fmt?: AxisFormat, step?: number): string {
  const prefix = fmt?.prefix ?? "";
  const suffix = fmt?.suffix ?? "";
  let decimals = fmt?.decimals;
  if (decimals === undefined) {
    if (step !== undefined && step < 1) decimals = Math.min(4, Math.ceil(-Math.log10(step)));
    else if (Number.isInteger(value)) decimals = 0;
    else decimals = 2;
  }
  return `${prefix}${value.toFixed(decimals)}${suffix}`;
}

function isLightHexColor(hex: string): boolean {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.slice(0, 6);
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65;
}

function buildScatterHtml(
  chart: ChartInput,
  points: ResolvedPoint[],
  theme: ThemeMode,
  width: number,
  height: number
): string {
  const palette = THEMES[theme];
  const plotLeft = chart.yLabel ? 78 : 60;
  const plotRight = width - 28;
  const plotTop = chart.subtitle ? 84 : 64;
  const plotBottom = chart.xLabel ? height - 62 : height - 46;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  const autoX = computeAutoXDomain(points, plotWidth);
  const autoY = computeAutoYDomain(points);
  const xDomain = chart.xDomain ?? autoX.domain;
  const yDomain = chart.yDomain ?? autoY.domain;
  const xStep = niceStep(xDomain[1] - xDomain[0], 4);
  const yStep = niceStep(yDomain[1] - yDomain[0], 4);
  const xTicks = chart.xTicks ?? (chart.xDomain ? generateTicks(xDomain[0], xDomain[1], xStep) : autoX.ticks);
  const yTicks = chart.yTicks ?? (chart.yDomain ? generateTicks(yDomain[0], yDomain[1], yStep) : autoY.ticks);

  const mapX = (x: number): number => plotLeft + ((x - xDomain[0]) / (xDomain[1] - xDomain[0])) * plotWidth;
  const mapY = (y: number): number => plotBottom - ((y - yDomain[0]) / (yDomain[1] - yDomain[0])) * plotHeight;

  for (const p of points) {
    if (p.x < xDomain[0] || p.x > xDomain[1] || p.y < yDomain[0] || p.y > yDomain[1]) {
      fail(`point "${p.label}" (${p.x}, ${p.y}) lies outside xDomain/yDomain`, 2);
    }
    const rightEdge = mapX(p.x) + estimateScatterLabelWidthPx(p.label);
    if (chart.xDomain && rightEdge > plotRight + 4) {
      fail(`upper-right label for "${p.label}" overflows xDomain; widen xDomain[1] or omit xDomain`, 2);
    }
  }

  const gridVertical = xTicks
    .map((tick) => {
      const x = mapX(tick).toFixed(2);
      return `<line x1="${x}" y1="${plotTop}" x2="${x}" y2="${plotBottom}" stroke="${palette.grid}" stroke-width="1" stroke-dasharray="2 3"/>`;
    })
    .join("");

  const gridHorizontal = yTicks
    .map((tick) => {
      const y = mapY(tick);
      if (Math.abs(y - plotBottom) < 0.5) return "";
      return `<line x1="${plotLeft}" y1="${y.toFixed(2)}" x2="${plotRight}" y2="${y.toFixed(2)}" stroke="${palette.grid}" stroke-width="1" stroke-dasharray="2 3"/>`;
    })
    .join("");

  const xTickLabels = xTicks
    .map((tick) => `<text x="${mapX(tick).toFixed(2)}" y="${plotBottom + 20}" text-anchor="middle" fill="${palette.tick}" font-size="11.5">${escapeHtml(formatTick(tick, chart.xFormat, xStep))}</text>`)
    .join("");

  const yTickLabels = yTicks
    .map((tick) => `<text x="${plotLeft - 10}" y="${(mapY(tick) + 4).toFixed(2)}" text-anchor="end" fill="${palette.tick}" font-size="11.5">${escapeHtml(formatTick(tick, chart.yFormat, yStep))}</text>`)
    .join("");

  let cueHtml = "";
  if (chart.cue) {
    const corner = chart.cue.corner ?? "top-left";
    const color = chart.cue.color ?? palette.cue;
    const style =
      corner === "top-left"
        ? `left:${plotLeft + 10}px;top:${plotTop + 8}px;`
        : corner === "top-right"
          ? `right:${width - plotRight + 10}px;top:${plotTop + 8}px;`
          : corner === "bottom-left"
            ? `left:${plotLeft + 10}px;bottom:${height - plotBottom + 8}px;`
            : `right:${width - plotRight + 10}px;bottom:${height - plotBottom + 8}px;`;
    cueHtml = `<div class="cue" style="${style}color:${escapeHtml(color)};">${escapeHtml(chart.cue.text)}</div>`;
  }

  const halosSvg = points
    .map((p) => {
      if (!p.highlight) return "";
      return `<circle cx="${mapX(p.x).toFixed(2)}" cy="${mapY(p.y).toFixed(2)}" r="14.5" fill="${p.color}" fill-opacity="${palette.haloOpacity}"/>`;
    })
    .join("");

  const pointsHtml = points
    .map((p) => {
      const cx = mapX(p.x);
      const cy = mapY(p.y);
      const imgClass = theme === "dark" && p.invertOnDark ? ' class="invert-dark"' : "";
      return `<span class="point-icon badge-${p.badge}" style="left:${(cx - 9).toFixed(2)}px;top:${(cy - 9).toFixed(2)}px;"><img src="${p.iconUri}"${imgClass} alt=""/></span><span class="model-name" style="left:${(cx + 11.5).toFixed(2)}px;top:${(cy - 14.5).toFixed(2)}px;">${escapeHtml(p.label)}</span>`;
    })
    .join("");

  const subtitleHtml = chart.subtitle ? `<div class="subtitle">${escapeHtml(chart.subtitle)}</div>` : "";
  const xAxisTitle = chart.xLabel
    ? `<text x="${((plotLeft + plotRight) / 2).toFixed(2)}" y="${height - 12}" text-anchor="middle" fill="${palette.axisLabel}" font-size="11.5" font-weight="500">${escapeHtml(chart.xLabel)}</text>`
    : "";
  const yAxisTitle = chart.yLabel
    ? `<text x="16" y="${((plotTop + plotBottom) / 2).toFixed(2)}" text-anchor="middle" fill="${palette.axisLabel}" font-size="11.5" font-weight="500" transform="rotate(-90 16 ${((plotTop + plotBottom) / 2).toFixed(2)})">${escapeHtml(chart.yLabel)}</text>`
    : "";

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${width}px; height: ${height}px; overflow: hidden;
    background: ${palette.bg}; color: ${palette.title};
    font-family: "Inter", "Noto Sans CJK JP", "Hiragino Sans", "Yu Gothic UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .canvas { position: relative; width: ${width}px; height: ${height}px; background: ${palette.bg}; }
  .header { position: absolute; left: 26px; right: 28px; top: 20px; display: flex; flex-direction: column; gap: 4px; }
  .title { font-size: 18px; font-weight: 600; letter-spacing: -0.015em; color: ${palette.title}; line-height: 1.25; }
  .subtitle { font-size: 12px; font-weight: 400; color: ${palette.subtitle}; line-height: 1.3; }
  svg.chart { position: absolute; left: 0; top: 0; width: ${width}px; height: ${height}px; display: block; }
  .cue { position: absolute; font-size: 11.5px; font-weight: 500; pointer-events: none; }
  .point-icon {
    position: absolute; width: 18px; height: 18px; border-radius: 4px;
    display: inline-flex; align-items: center; justify-content: center; overflow: hidden; pointer-events: none;
  }
  .badge-light { background: #ffffff; padding: 2px; }
  .badge-dark { background: #1f242c; padding: 2px; }
  .badge-none { background: transparent; padding: 0; }
  .point-icon img { width: 100%; height: 100%; object-fit: contain; display: block; }
  .point-icon img.invert-dark { filter: invert(1) brightness(1.05); }
  .model-name {
    position: absolute; font-size: 12px; font-weight: 500; color: ${palette.label};
    line-height: 1; white-space: nowrap; letter-spacing: -0.005em; pointer-events: none;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="header"><div class="title">${escapeHtml(chart.title)}</div>${subtitleHtml}</div>
    <svg class="chart" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      ${gridVertical}
      ${gridHorizontal}
      <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" stroke="${palette.axis}" stroke-width="1"/>
      ${xTickLabels}
      ${yTickLabels}
      ${xAxisTitle}
      ${yAxisTitle}
      ${halosSvg}
    </svg>
    ${cueHtml}
    ${pointsHtml}
  </div>
</body>
</html>`;
}

function buildBarHtml(
  chart: ChartInput,
  items: ResolvedBarItem[],
  theme: ThemeMode,
  width: number,
  explicitHeight?: number
): { html: string; height: number } {
  const palette = THEMES[theme];
  const rowHeight = 29;
  const barHeight = 18;
  const hasSubtitle = Boolean(chart.subtitle);
  const hasLegend = Boolean(chart.legend && chart.legend.length > 0);
  const plotTop = 20 + 24 + (hasSubtitle ? 20 : 0) + (hasLegend ? 26 : 0) + 14;
  const footerHeight = chart.xLabel ? 56 : 42;
  const height = explicitHeight ?? plotTop + items.length * rowHeight + footerHeight;
  const plotBottom = height - footerHeight;

  const maxLabelPx = Math.max(...items.map((item) => estimateTextPx(item.label, 7.1, 12)));
  const labelColLeft = 24;
  const plotLeft = Math.min(240, Math.max(145, Math.ceil(labelColLeft + 16 + 8 + maxLabelPx + 14)));
  const plotRight = width - 30;
  const plotWidth = plotRight - plotLeft;

  const maxRaw = Math.max(...items.flatMap((it) => (it.secondaryValue !== undefined ? [it.value, it.secondaryValue] : [it.value])));
  const xMin = chart.xDomain ? chart.xDomain[0] : 0;
  const step = niceStep((chart.xDomain ? chart.xDomain[1] : maxRaw) - xMin, 4);
  const xMax = chart.xDomain ? chart.xDomain[1] : Math.ceil(maxRaw / step) * step;
  const xTicks = chart.xTicks ?? generateTicks(xMin, xMax, step);
  const mapX = (v: number): number => plotLeft + ((v - xMin) / (xMax - xMin)) * plotWidth;

  const gridVertical = xTicks
    .map((tick) => {
      const x = mapX(tick).toFixed(2);
      return `<line x1="${x}" y1="${plotTop - 4}" x2="${x}" y2="${plotBottom}" stroke="${palette.grid}" stroke-width="1" stroke-dasharray="2 3"/>`;
    })
    .join("");

  const xTickLabels = xTicks
    .map((tick) => `<text x="${mapX(tick).toFixed(2)}" y="${plotBottom + 19}" text-anchor="middle" fill="${palette.tick}" font-size="11.5">${escapeHtml(formatTick(tick, chart.xFormat, step))}</text>`)
    .join("");

  const valueFmt = chart.valueFormat ?? chart.xFormat;
  const barsSvg = items
    .map((item, idx) => {
      const cy = plotTop + idx * rowHeight + rowHeight / 2;
      const barY = cy - barHeight / 2;
      const valX = mapX(item.value);
      const barW = Math.max(2, valX - plotLeft);
      const secondarySvg =
        item.secondaryValue !== undefined && item.secondaryValue > item.value
          ? `<rect x="${plotLeft}" y="${barY.toFixed(2)}" width="${Math.max(2, mapX(item.secondaryValue) - plotLeft).toFixed(2)}" height="${barHeight}" rx="3.5" fill="${palette.secondaryBar}"/>`
          : "";
      const valText = escapeHtml(formatTick(item.value, valueFmt, step));
      const estTextW = estimateTextPx(valText, 6.8, 11) + 14;
      const inside = barW >= estTextW;
      const textX = inside ? (valX - 7).toFixed(2) : (valX + 6).toFixed(2);
      const anchor = inside ? "end" : "start";
      const textFill = inside ? (isLightHexColor(item.color) ? "#111827" : "#ffffff") : palette.label;
      return `${secondarySvg}<rect x="${plotLeft}" y="${barY.toFixed(2)}" width="${barW.toFixed(2)}" height="${barHeight}" rx="3.5" fill="${item.color}"/><text x="${textX}" y="${(cy + 4).toFixed(2)}" text-anchor="${anchor}" fill="${textFill}" font-size="11" font-weight="600">${valText}</text>`;
    })
    .join("");

  const rowsHtml = items
    .map((item, idx) => {
      const top = plotTop + idx * rowHeight + (rowHeight - 18) / 2;
      const imgClass = theme === "dark" && item.invertOnDark ? ' class="invert-dark"' : "";
      return `<div class="row-label" style="left:${labelColLeft}px;top:${top.toFixed(2)}px;width:${plotLeft - labelColLeft - 10}px;"><span class="row-icon badge-${item.badge}"><img src="${item.iconUri}"${imgClass} alt=""/></span><span class="row-name">${escapeHtml(item.label)}</span></div>`;
    })
    .join("");

  const subtitleHtml = chart.subtitle ? `<div class="subtitle">${escapeHtml(chart.subtitle)}</div>` : "";
  const legendHtml =
    chart.legend && chart.legend.length > 0
      ? `<div class="legend">${chart.legend
          .map((l) => {
            const c = theme === "dark" ? (l.darkColor ?? l.color) : l.color;
            return `<span class="legend-item"><span class="legend-swatch ${l.shape === "square" ? "swatch-sq" : "swatch-dot"}" style="background:${c};"></span>${escapeHtml(l.label)}</span>`;
          })
          .join("")}</div>`
      : "";
  const xAxisTitle = chart.xLabel
    ? `<text x="${((plotLeft + plotRight) / 2).toFixed(2)}" y="${height - 12}" text-anchor="middle" fill="${palette.axisLabel}" font-size="11.5" font-weight="500">${escapeHtml(chart.xLabel)}</text>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${width}px; height: ${height}px; overflow: hidden;
    background: ${palette.bg}; color: ${palette.title};
    font-family: "Inter", "Noto Sans CJK JP", "Hiragino Sans", "Yu Gothic UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .canvas { position: relative; width: ${width}px; height: ${height}px; background: ${palette.bg}; }
  .header { position: absolute; left: 24px; right: 28px; top: 20px; display: flex; flex-direction: column; gap: 4px; }
  .title { font-size: 18px; font-weight: 600; letter-spacing: -0.015em; color: ${palette.title}; line-height: 1.25; }
  .subtitle { font-size: 12px; font-weight: 400; color: ${palette.subtitle}; line-height: 1.3; }
  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 6px; }
  .legend-item { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: ${palette.subtitle}; }
  .legend-swatch { display: inline-block; width: 7px; height: 7px; flex-shrink: 0; }
  .swatch-dot { border-radius: 999px; }
  .swatch-sq { border-radius: 1.5px; }
  svg.chart { position: absolute; left: 0; top: 0; width: ${width}px; height: ${height}px; display: block; }
  .row-label {
    position: absolute; height: 18px; display: inline-flex; align-items: center; gap: 7px;
    overflow: hidden; white-space: nowrap; pointer-events: none;
  }
  .row-icon {
    width: 15px; height: 15px; border-radius: 3px;
    display: inline-flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0;
  }
  .badge-light { background: #ffffff; padding: 1.5px; }
  .badge-dark { background: #1f242c; padding: 1.5px; }
  .badge-none { background: transparent; padding: 0; }
  .row-icon img { width: 100%; height: 100%; object-fit: contain; display: block; }
  .row-icon img.invert-dark { filter: invert(1) brightness(1.05); }
  .row-name { font-size: 11.8px; font-weight: 500; color: ${palette.label}; overflow: hidden; text-overflow: ellipsis; }
</style>
</head>
<body>
  <div class="canvas">
    <div class="header"><div class="title">${escapeHtml(chart.title)}</div>${subtitleHtml}${legendHtml}</div>
    <svg class="chart" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      ${gridVertical}
      ${barsSvg}
      ${xTickLabels}
      ${xAxisTitle}
    </svg>
    ${rowsHtml}
  </div>
</body>
</html>`;

  return { html, height };
}

function runAgentBrowser(args: string[]): void {
  const proc = Bun.spawnSync(["agent-browser", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  if (proc.exitCode !== 0) {
    const errText = new TextDecoder().decode(proc.stderr).trim() || `exit code ${proc.exitCode}`;
    fail(`agent-browser failed (${args[0]}): ${errText}`);
  }
}

async function main(): Promise<void> {
  const cli = parseArgs(process.argv.slice(2));
  const rawText =
    cli.input === "-"
      ? await new Response(Bun.stdin.stream()).text()
      : await readFile(resolve(cli.input), "utf8").catch(() => fail(`input file not found: ${cli.input}`, 2));

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    fail("input is not valid JSON", 2);
  }

  const chart = validateInput(parsed);
  const theme: ThemeMode = cli.theme ?? chart.theme ?? "dark";
  const palette = THEMES[theme];
  const width = Math.round(cli.width ?? chart.width ?? DEFAULT_WIDTH);
  const scale = cli.scale ?? chart.scale ?? DEFAULT_SCALE;
  const baseDir = cli.input === "-" ? process.cwd() : resolve(cli.input, "..");

  let html: string;
  let height: number;

  if (chart.type === "scatter") {
    const src = chart.points ?? [];
    const resolvedPoints: ResolvedPoint[] = [];
    for (let i = 0; i < src.length; i += 1) {
      const p = src[i];
      resolvedPoints.push({
        label: p.label,
        x: p.x,
        y: p.y,
        iconUri: await resolveIconToDataUri(p.icon, baseDir, p.label),
        color: p.color ?? palette.defaultColors[i % palette.defaultColors.length],
        badge: p.badge ?? "none",
        invertOnDark: Boolean(p.invertOnDark),
        highlight: Boolean(p.highlight),
      });
    }
    height = Math.round(cli.height ?? chart.height ?? DEFAULT_SCATTER_HEIGHT);
    html = buildScatterHtml(chart, resolvedPoints, theme, width, height);
  } else {
    const src = chart.items ?? [];
    const resolvedItems: ResolvedBarItem[] = [];
    for (let i = 0; i < src.length; i += 1) {
      const it = src[i];
      resolvedItems.push({
        label: it.label,
        value: it.value,
        secondaryValue: it.secondaryValue,
        iconUri: await resolveIconToDataUri(it.icon, baseDir, it.label),
        color:
          theme === "dark"
            ? (it.darkColor ?? it.color ?? palette.defaultColors[i % palette.defaultColors.length])
            : (it.color ?? palette.defaultColors[i % palette.defaultColors.length]),
        badge: it.badge ?? "none",
        invertOnDark: Boolean(it.invertOnDark),
      });
    }
    const explicitHeight = cli.height ?? chart.height;
    const built = buildBarHtml(chart, resolvedItems, theme, width, explicitHeight ? Math.round(explicitHeight) : undefined);
    html = built.html;
    height = built.height;
  }

  const outputPath = resolve(cli.output);
  if (cli.htmlOut) await writeFile(resolve(cli.htmlOut), html, "utf8");

  const workDir = await mkdtemp(join(tmpdir(), "benchmark-chart-"));
  const htmlPath = join(workDir, "chart.html");
  const session = `chart-${process.pid}-${Date.now()}`;
  try {
    await writeFile(htmlPath, html, "utf8");
    runAgentBrowser(["--session", session, "set", "media", theme]);
    runAgentBrowser(["--session", session, "set", "viewport", String(width), String(height), String(scale)]);
    runAgentBrowser(["--session", session, "open", `file://${htmlPath}`]);
    runAgentBrowser(["--session", session, "screenshot", outputPath]);
  } finally {
    Bun.spawnSync(["agent-browser", "--session", session, "close"], { stdout: "ignore", stderr: "ignore" });
    await rm(workDir, { recursive: true, force: true });
  }

  const info = await stat(outputPath).catch(() => fail(`output PNG was not created: ${outputPath}`));
  if (info.size < 8) fail(`output PNG is unexpectedly small: ${outputPath}`);
  const header = new Uint8Array(await readFile(outputPath)).subarray(0, 8);
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  if (!isPng) fail(`output file is not a valid PNG: ${outputPath}`);

  process.stdout.write(`${outputPath}\n`);
}

await main();

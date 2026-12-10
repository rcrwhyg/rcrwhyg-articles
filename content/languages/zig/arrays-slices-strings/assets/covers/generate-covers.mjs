import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

const palette = {
  ink: "#18231e",
  inkSoft: "#4d5d53",
  paper: "#eaf0e8",
  paperDeep: "#d9e4da",
  mint: "#7ad3a1",
  mintDeep: "#1e7650",
  sky: "#a8c9dc",
  sun: "#f4cf72",
  line: "rgba(24,35,30,0.18)",
  lineStrong: "rgba(24,35,30,0.42)",
};

const displayFont =
  "Avenir Next, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif";
const bodyFont =
  "-apple-system, BlinkMacSystemFont, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif";
const monoFont =
  "SFMono-Regular, Cascadia Code, Liberation Mono, Menlo, monospace";

const variants = [
  { name: "web-1920x1080", width: 1920, height: 1080, layout: "landscape" },
  { name: "social-1200x630", width: 1200, height: 630, layout: "landscape" },
  { name: "wechat-900x383", width: 900, height: 383, layout: "wechat" },
  { name: "wechat-1080x460", width: 1080, height: 460, layout: "wechat" },
  { name: "square-1080x1080", width: 1080, height: 1080, layout: "stacked" },
  { name: "portrait-1080x1350", width: 1080, height: 1350, layout: "stacked" },
  { name: "xiaohongshu-1080x1440", width: 1080, height: 1440, layout: "stacked" },
];

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function text(x, y, value, options = {}) {
  const {
    size = 24,
    fill = palette.ink,
    family = bodyFont,
    weight = 400,
    anchor = "start",
    spacing = "0",
    opacity = 1,
  } = options;

  return `<text x="${x}" y="${y}" fill="${fill}" font-family="${family}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}" opacity="${opacity}">${escapeXml(value)}</text>`;
}

function background(width, height) {
  return `
    <rect width="${width}" height="${height}" fill="${palette.paper}"/>
    <defs>
      <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse">
        <path d="M 80 0 L 0 0 0 80" fill="none" stroke="${palette.line}" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#grid)" opacity="0.55"/>
    <rect x="${Math.round(width * 0.04)}" y="${Math.round(height * 0.05)}" width="${Math.round(width * 0.92)}" height="${Math.round(height * 0.9)}" fill="none" stroke="${palette.lineStrong}" stroke-width="2"/>
  `;
}

function brand(width, height, compact = false) {
  const marginX = Math.round(width * 0.05);
  const top = Math.round(height * 0.06);
  const mark = compact ? 36 : 48;
  const titleSize = compact ? 18 : 22;
  const smallSize = compact ? 9 : 10;

  return `
    <g>
      <g transform="translate(${marginX} ${top}) rotate(-5 ${mark / 2} ${mark / 2})">
        <rect width="${mark}" height="${mark}" fill="none" stroke="${palette.ink}" stroke-width="2"/>
        <text x="${mark / 2}" y="${mark * 0.69}" fill="${palette.ink}" font-family="${displayFont}" font-size="${mark * 0.6}" font-weight="700" text-anchor="middle">R</text>
      </g>
      ${text(marginX + mark + 18, top + mark * 0.53, "如春日午后阳光", {
        size: titleSize,
        family: displayFont,
        weight: 700,
      })}
      ${text(marginX + mark + 18, top + mark * 0.9, "FIELD NOTE / ZIG 0.17.1", {
        size: smallSize,
        family: monoFont,
        fill: palette.inkSoft,
        spacing: "1.8",
      })}
      ${text(width - marginX, top + mark * 0.62, "MEMORY TYPES / 001", {
        size: compact ? 9 : 11,
        family: monoFont,
        fill: palette.inkSoft,
        anchor: "end",
        spacing: "1.6",
      })}
    </g>
  `;
}

function memoryDiagram(x, y, scale) {
  const cell = 48;
  const gap = 8;
  const rowWidth = cell * 6 + gap * 5;
  const cellStart = 240;

  return `
    <g transform="translate(${x} ${y}) scale(${scale})">
      <line x1="0" y1="0" x2="0" y2="420" stroke="${palette.mintDeep}" stroke-width="4"/>
      ${text(24, 22, "TYPE / LENGTH / WRITE ACCESS", {
        size: 12,
        family: monoFont,
        fill: palette.inkSoft,
        spacing: "1.5",
      })}

      ${text(24, 68, "[N]T", { size: 24, family: monoFont, weight: 700 })}
      ${text(24, 92, "array value / len = N", {
        size: 13,
        family: monoFont,
        fill: palette.inkSoft,
      })}
      ${Array.from({ length: 5 }, (_, index) => {
        const fill = index === 4 ? palette.sun : palette.paperDeep;
        return `<rect x="${cellStart + index * (cell + gap)}" y="46" width="${cell}" height="${cell}" fill="${fill}" stroke="${palette.ink}" stroke-width="2"/>`;
      }).join("")}
      ${text(cellStart + 2 * (cell + gap) + cell / 2, 78, "T", {
        size: 24,
        family: monoFont,
        weight: 700,
        anchor: "middle",
      })}
      ${text(cellStart + 4 * (cell + gap), 118, "len = 5", {
        size: 13,
        family: monoFont,
        fill: palette.inkSoft,
      })}

      ${text(24, 168, "*T", { size: 24, family: monoFont, weight: 700 })}
      ${text(24, 192, "single-item pointer", {
        size: 13,
        family: monoFont,
        fill: palette.inkSoft,
      })}
      <rect x="${cellStart}" y="146" width="${cell}" height="${cell}" fill="${palette.mint}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(cellStart + cell / 2, 179, "T", { size: 24, family: monoFont, weight: 700, anchor: "middle" })}
      <path d="M 410 170 L 300 170" fill="none" stroke="${palette.ink}" stroke-width="3"/>
      <path d="M 300 170 L 316 160 L 316 180 Z" fill="${palette.ink}"/>
      ${text(440, 179, "one item", { size: 13, family: monoFont, fill: palette.inkSoft })}

      ${text(24, 268, "[*]T", { size: 24, family: monoFont, weight: 700 })}
      ${text(24, 292, "many-item pointer", {
        size: 13,
        family: monoFont,
        fill: palette.inkSoft,
      })}
      ${Array.from({ length: 6 }, (_, index) => {
        const visible = index < 4;
        return `<rect x="${cellStart + index * (cell + gap)}" y="246" width="${cell}" height="${cell}" fill="${visible ? palette.paperDeep : "none"}" stroke="${palette.ink}" stroke-width="2" opacity="${visible ? 1 : 0.48}"/>`;
      }).join("")}
      ${text(cellStart + 4 * (cell + gap) + cell / 2, 279, "...", {
        size: 22,
        family: monoFont,
        fill: palette.inkSoft,
        anchor: "middle",
      })}
      ${text(cellStart + 5 * (cell + gap), 322, "len unknown", {
        size: 13,
        family: monoFont,
        fill: palette.inkSoft,
      })}

      ${text(24, 368, "[]T", { size: 24, family: monoFont, weight: 700 })}
      ${text(24, 392, "slice = pointer + length", {
        size: 13,
        family: monoFont,
        fill: palette.inkSoft,
      })}
      <rect x="252" y="344" width="132" height="48" fill="${palette.sky}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(318, 375, "ptr", { size: 18, family: monoFont, weight: 700, anchor: "middle" })}
      <rect x="394" y="344" width="110" height="48" fill="${palette.paperDeep}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(449, 375, "len", { size: 18, family: monoFont, weight: 700, anchor: "middle" })}

      <rect x="170" y="320" width="${rowWidth - 120}" height="0" fill="none"/>
    </g>
  `;
}

function formula(x, y, size = 24, anchor = "start") {
  return `
    <g>
      <rect x="${anchor === "end" ? x - 500 : x - 12}" y="${y - size * 1.4}" width="512" height="${size * 2.5}" fill="${palette.mint}" opacity="0.28"/>
      ${text(x, y, "*const [N:0]u8", {
        size,
        family: monoFont,
        weight: 700,
        anchor,
      })}
      ${text(x, y + size * 0.95, "pointer to a sentinel-terminated array", {
        size: Math.max(12, size * 0.48),
        family: monoFont,
        fill: palette.inkSoft,
        anchor,
      })}
    </g>
  `;
}

function renderLandscape(width, height) {
  const compact = height < 700;
  const marginX = Math.round(width * 0.05);
  const titleSize = Math.round(height * (compact ? 0.105 : 0.095));
  const titleTop = Math.round(height * 0.27);
  const subtitleSize = Math.round(height * 0.032);
  const summarySize = Math.round(height * 0.024);
  const diagramScale = Math.min(1.22, (width * 0.37) / 600);
  const diagramX = Math.round(width * 0.56);
  const diagramY = Math.round(height * 0.25);

  return `${background(width, height)}
    ${brand(width, height, compact)}
    <g>
      ${text(marginX, titleTop, "Zig 数组、", {
        size: titleSize,
        family: displayFont,
        weight: 700,
      })}
      ${text(marginX, titleTop + titleSize * 1.06, "切片与字符串", {
        size: titleSize,
        family: displayFont,
        weight: 700,
      })}
      ${text(marginX, titleTop + titleSize * 1.6, "从 const 到单项指针与多项指针", {
        size: subtitleSize,
        family: bodyFont,
        weight: 600,
        fill: palette.mintDeep,
      })}
      ${text(marginX, titleTop + titleSize * 2.02, "类型不是语法装饰。它决定长度、边界和写权限。", {
        size: summarySize,
        family: bodyFont,
        fill: palette.inkSoft,
      })}
    </g>
    ${memoryDiagram(diagramX, diagramY, diagramScale)}
    ${formula(marginX, height - Math.round(height * 0.105), Math.round(height * 0.03))}
  `;
}

function renderWechat(width, height) {
  const marginX = Math.round(width * 0.05);
  const titleSize = Math.round(height * 0.105);
  const subtitleSize = Math.round(height * 0.04);
  const diagramScale = Math.min(0.76, (width * 0.39) / 600);

  return `${background(width, height)}
    ${brand(width, height, true)}
    <g>
      ${text(marginX, Math.round(height * 0.32), "Zig 数组、", {
        size: titleSize,
        family: displayFont,
        weight: 700,
      })}
      ${text(marginX, Math.round(height * 0.32) + titleSize * 1.02, "切片与字符串", {
        size: titleSize,
        family: displayFont,
        weight: 700,
      })}
      ${text(marginX, Math.round(height * 0.82), "从 const 到单项指针与多项指针", {
        size: subtitleSize,
        family: bodyFont,
        weight: 600,
        fill: palette.mintDeep,
      })}
    </g>
    ${memoryDiagram(Math.round(width * 0.56), Math.round(height * 0.2), diagramScale)}
  `;
}

function renderStacked(width, height) {
  const marginX = Math.round(width * 0.06);
  const titleSize = Math.round(width * 0.078);
  const titleTop = Math.round(height * (height > width * 1.25 ? 0.2 : 0.22));
  const subtitleSize = Math.round(width * 0.026);
  const summarySize = Math.round(width * 0.019);
  const diagramScale = Math.min(1.2, (width * 0.68) / 600);
  const diagramY = Math.round(height * (height > width * 1.25 ? 0.46 : 0.42));

  return `${background(width, height)}
    ${brand(width, height, false)}
    <g>
      ${text(marginX, titleTop, "Zig 数组、", {
        size: titleSize,
        family: displayFont,
        weight: 700,
      })}
      ${text(marginX, titleTop + titleSize * 1.04, "切片与字符串", {
        size: titleSize,
        family: displayFont,
        weight: 700,
      })}
      ${text(marginX, titleTop + titleSize * 1.58, "从 const 到单项指针与多项指针", {
        size: subtitleSize,
        family: bodyFont,
        weight: 600,
        fill: palette.mintDeep,
      })}
      ${text(marginX, titleTop + titleSize * 1.98, "把长度、边界和写权限一次看清。", {
        size: summarySize,
        family: bodyFont,
        fill: palette.inkSoft,
      })}
    </g>
    ${memoryDiagram(marginX, diagramY, diagramScale)}
    ${formula(marginX, height - Math.round(height * 0.1), Math.round(width * 0.025))}
  `;
}

function render(variant) {
  const body =
    variant.layout === "landscape"
      ? renderLandscape(variant.width, variant.height)
      : variant.layout === "wechat"
        ? renderWechat(variant.width, variant.height)
        : renderStacked(variant.width, variant.height);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${variant.width}" height="${variant.height}" viewBox="0 0 ${variant.width} ${variant.height}" role="img" aria-label="Zig 数组、切片与字符串封面">
    <title>Zig 数组、切片与字符串：从 const 到单项指针与多项指针</title>
    ${body}
  </svg>`;
}

mkdirSync(here, { recursive: true });

for (const variant of variants) {
  writeFileSync(join(here, `${variant.name}.svg`), render(variant));
}

if (process.argv.includes("--png")) {
  const chrome =
    process.env.CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (!existsSync(chrome)) {
    throw new Error("Chrome was not found. Set CHROME_PATH before exporting PNG.");
  }

  for (const variant of variants) {
    const svgPath = join(here, `${variant.name}.svg`);
    execFileSync(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-first-run",
        `--user-data-dir=/tmp/chrome-cover-${variant.name}`,
        `--window-size=${variant.width},${variant.height}`,
        "--force-device-scale-factor=1",
        "--virtual-time-budget=1500",
        `--screenshot=${join(here, `${variant.name}.png`)}`,
        pathToFileURL(svgPath).href,
      ],
      { stdio: "ignore" },
    );
  }
}

console.log(
  variants.map((variant) => `${variant.name}.svg`).join("\n"),
);

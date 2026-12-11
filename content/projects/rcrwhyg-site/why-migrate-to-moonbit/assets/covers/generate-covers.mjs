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
  { name: "web-1920x1080", width: 1920, height: 1080, layout: "wide" },
  { name: "social-1200x630", width: 1200, height: 630, layout: "wide" },
  { name: "wechat-900x383", width: 900, height: 383, layout: "wide" },
  { name: "wechat-1080x460", width: 1080, height: 460, layout: "wide" },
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
  } = options;
  return `<text x="${x}" y="${y}" fill="${fill}" font-family="${family}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}">${escapeXml(value)}</text>`;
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
  const x = Math.round(width * 0.05);
  const y = Math.round(height * 0.06);
  const mark = compact ? 34 : 48;
  return `
    <g transform="translate(${x} ${y}) rotate(-5 ${mark / 2} ${mark / 2})">
      <rect width="${mark}" height="${mark}" fill="none" stroke="${palette.ink}" stroke-width="2"/>
      <text x="${mark / 2}" y="${mark * 0.69}" fill="${palette.ink}" font-family="${displayFont}" font-size="${mark * 0.58}" font-weight="700" text-anchor="middle">R</text>
    </g>
    ${text(x + mark + 18, y + mark * 0.5, "如春日午后阳光", {
      size: compact ? 17 : 22,
      family: displayFont,
      weight: 700,
    })}
    ${text(x + mark + 18, y + mark * 0.86, "FIELD NOTE / MOONBIT MIGRATION", {
      size: compact ? 8 : 10,
      family: monoFont,
      fill: palette.inkSoft,
      spacing: "1.6",
    })}
    ${text(width - x, y + mark * 0.62, "NATIVE / JS / WASM", {
      size: compact ? 8 : 10,
      family: monoFont,
      fill: palette.inkSoft,
      anchor: "end",
      spacing: "1.4",
    })}
  `;
}

function architecture(x, y, scale) {
  return `
    <g transform="translate(${x} ${y}) scale(${scale})">
      <line x1="0" y1="0" x2="0" y2="400" stroke="${palette.mintDeep}" stroke-width="4"/>
      ${text(24, 22, "ONE CODEBASE / THREE TARGETS", {
        size: 12,
        family: monoFont,
        fill: palette.inkSoft,
        spacing: "1.4",
      })}

      ${text(24, 64, "NATIVE", { size: 22, family: monoFont, weight: 700 })}
      <rect x="190" y="36" width="300" height="48" fill="${palette.mint}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(340, 67, "server + PostgreSQL", {
        size: 16,
        family: monoFont,
        weight: 700,
        anchor: "middle",
      })}

      ${text(24, 140, "JS", { size: 22, family: monoFont, weight: 700 })}
      <rect x="190" y="112" width="300" height="48" fill="${palette.sky}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(340, 143, "SSR + hydration", {
        size: 16,
        family: monoFont,
        weight: 700,
        anchor: "middle",
      })}

      ${text(24, 216, "WASM", { size: 22, family: monoFont, weight: 700 })}
      <rect x="190" y="188" width="300" height="48" fill="${palette.sun}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(340, 219, "reviewed browser tools", {
        size: 16,
        family: monoFont,
        weight: 700,
        anchor: "middle",
      })}

      ${text(24, 286, "MOONBIT", { size: 22, family: monoFont, weight: 700 })}
      <rect x="190" y="258" width="300" height="48" fill="${palette.paperDeep}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(340, 289, "types + toolchain", {
        size: 16,
        family: monoFont,
        weight: 700,
        anchor: "middle",
      })}

      ${text(24, 370, "Caddy", { size: 13, family: monoFont, fill: palette.inkSoft })}
      ${text(130, 370, "→ native server", { size: 13, family: monoFont, fill: palette.inkSoft })}
      ${text(320, 370, "→ PostgreSQL", { size: 13, family: monoFont, fill: palette.inkSoft })}
    </g>
  `;
}

function renderWide(width, height) {
  const marginX = Math.round(width * 0.05);
  const titleSize = Math.round(height * 0.085);
  const titleY = Math.round(height * 0.31);
  const compact = height < 500;
  return `${background(width, height)}
    ${brand(width, height, compact)}
    ${text(marginX, titleY, "为什么我把", {
      size: titleSize,
      family: displayFont,
      weight: 700,
    })}
    ${text(marginX, titleY + titleSize * 1.08, "个人网站迁移到", {
      size: titleSize,
      family: displayFont,
      weight: 700,
    })}
    ${text(marginX, titleY + titleSize * 2.2, "MoonBit", {
      size: titleSize * 1.22,
      family: displayFont,
      weight: 700,
      fill: palette.mintDeep,
    })}
    ${text(marginX, height - Math.round(height * 0.12), "一个内容工作台如何跨过 native、JS 和 WASM", {
      size: Math.round(height * 0.028),
      family: bodyFont,
      fill: palette.inkSoft,
    })}
    ${architecture(Math.round(width * 0.56), Math.round(height * 0.24), Math.min(1.1, (width * 0.37) / 600))}
  `;
}

function renderStacked(width, height) {
  const marginX = Math.round(width * 0.06);
  const titleSize = Math.round(width * 0.068);
  const titleY = Math.round(height * 0.19);
  return `${background(width, height)}
    ${brand(width, height, false)}
    ${text(marginX, titleY, "为什么我把", {
      size: titleSize,
      family: displayFont,
      weight: 700,
    })}
    ${text(marginX, titleY + titleSize * 1.08, "个人网站迁移到", {
      size: titleSize,
      family: displayFont,
      weight: 700,
    })}
    ${text(marginX, titleY + titleSize * 2.22, "MoonBit", {
      size: titleSize * 1.3,
      family: displayFont,
      weight: 700,
      fill: palette.mintDeep,
    })}
    ${text(marginX, titleY + titleSize * 3.05, "内容工作台 / native / JS / WASM", {
      size: Math.round(width * 0.023),
      family: bodyFont,
      fill: palette.inkSoft,
    })}
    ${architecture(marginX, Math.round(height * 0.46), Math.min(1.18, (width * 0.67) / 600))}
  `;
}

function render(variant) {
  const body =
    variant.layout === "wide"
      ? renderWide(variant.width, variant.height)
      : renderStacked(variant.width, variant.height);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${variant.width}" height="${variant.height}" viewBox="0 0 ${variant.width} ${variant.height}" role="img" aria-label="为什么我把个人网站迁移到 MoonBit">
    <title>为什么我把个人网站迁移到 MoonBit</title>
    ${body}
  </svg>`;
}

mkdirSync(here, { recursive: true });

for (const variant of variants) {
  writeFileSync(
    join(here, `${variant.name}.svg`),
    render(variant).replace(/[ \t]+$/gm, ""),
  );
}

if (process.argv.includes("--png")) {
  const chrome =
    process.env.CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (!existsSync(chrome)) {
    throw new Error("Chrome was not found. Set CHROME_PATH before exporting PNG.");
  }
  for (const variant of variants) {
    execFileSync(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-first-run",
        `--user-data-dir=/tmp/chrome-moonbit-cover-${variant.name}`,
        `--window-size=${variant.width},${variant.height}`,
        "--force-device-scale-factor=1",
        "--virtual-time-budget=1500",
        `--screenshot=${join(here, `${variant.name}.png`)}`,
        pathToFileURL(join(here, `${variant.name}.svg`)).href,
      ],
      { stdio: "ignore" },
    );
  }
}

console.log(variants.map((variant) => `${variant.name}.svg`).join("\n"));

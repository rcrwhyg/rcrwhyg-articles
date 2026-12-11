import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

const variants = [
  { name: "web-1920x1080", width: 1920, height: 1080, layout: "wide" },
  { name: "social-1200x630", width: 1200, height: 630, layout: "wide" },
  { name: "wechat-900x383", width: 900, height: 383, layout: "wide" },
  { name: "wechat-1080x460", width: 1080, height: 460, layout: "wide" },
  { name: "square-1080x1080", width: 1080, height: 1080, layout: "stacked" },
  { name: "portrait-1080x1350", width: 1080, height: 1350, layout: "stacked" },
  { name: "xiaohongshu-1080x1440", width: 1080, height: 1440, layout: "stacked" },
];

const displayFont =
  "Avenir Next, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif";
const bodyFont =
  "-apple-system, BlinkMacSystemFont, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif";
const monoFont =
  "SFMono-Regular, Cascadia Code, Liberation Mono, Menlo, monospace";

const deployPalette = {
  ink: "#17222d",
  inkSoft: "#506272",
  paper: "#e8f0f2",
  paperDeep: "#d5e3e7",
  blue: "#8ec7dc",
  blueDeep: "#216a83",
  green: "#80d19d",
  greenDeep: "#23714a",
  yellow: "#f2d47f",
  line: "rgba(23,34,45,0.16)",
  lineStrong: "rgba(23,34,45,0.42)",
};

const sandboxPalette = {
  ink: "#231f18",
  inkSoft: "#695e4c",
  paper: "#f4ecd9",
  paperDeep: "#e6d9bd",
  yellow: "#f1c95f",
  orange: "#dc8d58",
  blue: "#8bbbd3",
  blueDeep: "#245e77",
  green: "#89c99b",
  line: "rgba(35,31,24,0.16)",
  lineStrong: "rgba(35,31,24,0.42)",
};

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
    fill = "#17222d",
    family = bodyFont,
    weight = 400,
    anchor = "start",
    spacing = "0",
  } = options;
  return `<text x="${x}" y="${y}" fill="${fill}" font-family="${family}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}">${escapeXml(value)}</text>`;
}

function background(width, height, palette) {
  return `
    <rect width="${width}" height="${height}" fill="${palette.paper}"/>
    <defs>
      <pattern id="grid" width="72" height="72" patternUnits="userSpaceOnUse">
        <path d="M 72 0 L 0 0 0 72" fill="none" stroke="${palette.line}" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#grid)" opacity="0.56"/>
    <rect x="${Math.round(width * 0.04)}" y="${Math.round(height * 0.05)}" width="${Math.round(width * 0.92)}" height="${Math.round(height * 0.9)}" fill="none" stroke="${palette.lineStrong}" stroke-width="2"/>
  `;
}

function brand(width, height, palette, label, compact = false) {
  const x = Math.round(width * 0.05);
  const y = Math.round(height * 0.06);
  const mark = compact ? 34 : 48;
  return `
    <g transform="translate(${x} ${y}) rotate(-5 ${mark / 2} ${mark / 2})">
      <rect width="${mark}" height="${mark}" fill="none" stroke="${palette.ink}" stroke-width="2"/>
      ${text(mark / 2, mark * 0.69, "R", {
        size: mark * 0.58,
        fill: palette.ink,
        family: displayFont,
        weight: 700,
        anchor: "middle",
      })}
    </g>
    ${text(x + mark + 18, y + mark * 0.5, "如春日午后阳光", {
      size: compact ? 17 : 22,
      family: displayFont,
      weight: 700,
      fill: palette.ink,
    })}
    ${text(x + mark + 18, y + mark * 0.86, label, {
      size: compact ? 8 : 10,
      family: monoFont,
      fill: palette.inkSoft,
      spacing: "1.5",
    })}
    ${text(width - x, y + mark * 0.62, "FIELD NOTE / MOONBIT", {
      size: compact ? 8 : 10,
      family: monoFont,
      fill: palette.inkSoft,
      anchor: "end",
      spacing: "1.3",
    })}
  `;
}

function deployDiagram(x, y, scale, palette) {
  return `
    <g transform="translate(${x} ${y}) scale(${scale})">
      <line x1="0" y1="8" x2="0" y2="382" stroke="${palette.blueDeep}" stroke-width="4"/>
      ${text(22, 22, "LOCAL BUILD", {
        size: 12,
        family: monoFont,
        fill: palette.inkSoft,
        spacing: "1.2",
      })}
      <rect x="22" y="42" width="245" height="70" fill="${palette.blue}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(144, 72, "MoonBit + Zig", {
        size: 19,
        family: monoFont,
        weight: 700,
        fill: palette.ink,
        anchor: "middle",
      })}
      ${text(144, 94, "x86_64-linux-gnu", {
        size: 13,
        family: monoFont,
        fill: palette.inkSoft,
        anchor: "middle",
      })}
      ${text(287, 82, "→", { size: 30, fill: palette.ink })}
      <rect x="320" y="52" width="246" height="50" fill="${palette.paperDeep}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(443, 84, "release.tar.gz", {
        size: 18,
        family: monoFont,
        weight: 700,
        fill: palette.ink,
        anchor: "middle",
      })}

      ${text(22, 166, "SERVER RELEASES", {
        size: 12,
        family: monoFont,
        fill: palette.inkSoft,
        spacing: "1.2",
      })}
      <rect x="22" y="186" width="115" height="58" fill="${palette.green}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(79, 222, "new", { size: 17, family: monoFont, weight: 700, anchor: "middle" })}
      <rect x="158" y="186" width="115" height="58" fill="${palette.yellow}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(215, 222, "previous", { size: 15, family: monoFont, weight: 700, anchor: "middle" })}
      <rect x="294" y="186" width="272" height="58" fill="${palette.paperDeep}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(430, 221, "current → release", {
        size: 16,
        family: monoFont,
        weight: 700,
        anchor: "middle",
      })}

      ${text(22, 302, "HEALTH / ROLLBACK", {
        size: 12,
        family: monoFont,
        fill: palette.inkSoft,
        spacing: "1.2",
      })}
      ${text(22, 340, "/health ≤ 20s", { size: 18, family: monoFont, weight: 700 })}
      ${text(220, 340, "fail → previous", {
        size: 16,
        family: monoFont,
        fill: palette.greenDeep,
        weight: 700,
      })}

      <ellipse cx="474" cy="302" rx="90" ry="18" fill="${palette.yellow}" stroke="${palette.ink}" stroke-width="2"/>
      <path d="M384 302v54c0 10 40 18 90 18s90-8 90-18v-54" fill="${palette.yellow}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(474, 334, "site.dump", {
        size: 16,
        family: monoFont,
        weight: 700,
        anchor: "middle",
      })}
    </g>
  `;
}

function sandboxDiagram(x, y, scale, palette) {
  return `
    <g transform="translate(${x} ${y}) scale(${scale})">
      <line x1="0" y1="8" x2="0" y2="382" stroke="${palette.blueDeep}" stroke-width="4"/>
      ${text(22, 22, "HOST BOUNDARY", {
        size: 12,
        family: monoFont,
        fill: palette.inkSoft,
        spacing: "1.2",
      })}
      <rect x="22" y="44" width="492" height="62" fill="${palette.paperDeep}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(268, 82, "SSR page / same-origin script", {
        size: 18,
        family: monoFont,
        weight: 700,
        fill: palette.ink,
        anchor: "middle",
      })}
      ${text(268, 132, "postMessage", {
        size: 14,
        family: monoFont,
        fill: palette.inkSoft,
        anchor: "middle",
      })}
      ${text(268, 154, "↓", { size: 26, fill: palette.blueDeep, anchor: "middle" })}

      <rect x="22" y="168" width="492" height="82" fill="${palette.blue}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(268, 202, "Web Worker / 1800 ms", {
        size: 19,
        family: monoFont,
        weight: 700,
        fill: palette.ink,
        anchor: "middle",
      })}
      ${text(268, 228, "imports = 0 / fixed exports", {
        size: 14,
        family: monoFont,
        fill: palette.inkSoft,
        anchor: "middle",
      })}
      ${text(268, 276, "↓", { size: 26, fill: palette.blueDeep, anchor: "middle" })}

      <rect x="122" y="290" width="292" height="72" fill="${palette.yellow}" stroke="${palette.ink}" stroke-width="2"/>
      ${text(268, 320, "MoonBit WASM", {
        size: 21,
        family: monoFont,
        weight: 700,
        fill: palette.ink,
        anchor: "middle",
      })}
      ${text(268, 344, "chars / lines / utf8_bytes", {
        size: 14,
        family: monoFont,
        fill: palette.inkSoft,
        anchor: "middle",
      })}

      ${text(28, 392, "NO DOM / NO NETWORK IMPORT / NO EVAL", {
        size: 12,
        family: monoFont,
        fill: palette.inkSoft,
        spacing: "1.1",
      })}
    </g>
  `;
}

function renderDeployWide(width, height) {
  const m = Math.round(width * 0.05);
  const compact = height < 500;
  const titleSize = Math.round(height * (compact ? 0.088 : 0.078));
  const titleY = Math.round(height * 0.29);
  return `${background(width, height, deployPalette)}
    ${brand(width, height, deployPalette, "DEPLOYMENT / 2C2G", compact)}
    ${text(m, titleY, "2C2G 上的", {
      size: titleSize,
      fill: deployPalette.ink,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 1.08, "MoonBit 全栈站点", {
      size: titleSize,
      fill: deployPalette.blueDeep,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, height - Math.round(height * 0.12), "本机构建 / 自动回滚 / 单份备份", {
      size: Math.round(height * 0.03),
      fill: deployPalette.inkSoft,
      family: bodyFont,
    })}
    ${deployDiagram(
      Math.round(width * 0.55),
      Math.round(height * 0.23),
      Math.min(1.08, (width * 0.4) / 650),
      deployPalette,
    )}
  `;
}

function renderDeployStacked(width, height) {
  const m = Math.round(width * 0.06);
  const titleSize = Math.round(width * 0.07);
  const titleY = Math.round(height * 0.18);
  return `${background(width, height, deployPalette)}
    ${brand(width, height, deployPalette, "DEPLOYMENT / 2C2G", false)}
    ${text(m, titleY, "2C2G 上的", {
      size: titleSize,
      fill: deployPalette.ink,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 1.08, "MoonBit", {
      size: titleSize * 1.08,
      fill: deployPalette.blueDeep,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 2.08, "全栈站点", {
      size: titleSize,
      fill: deployPalette.ink,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 2.82, "本地构建 / 20 秒回滚 / 单份备份", {
      size: Math.round(width * 0.022),
      fill: deployPalette.inkSoft,
      family: bodyFont,
    })}
    ${deployDiagram(
      m,
      Math.round(height * 0.43),
      Math.min(1.2, (width * 0.78) / 650),
      deployPalette,
    )}
  `;
}

function renderSandboxWide(width, height) {
  const m = Math.round(width * 0.05);
  const compact = height < 500;
  const titleSize = Math.round(height * (compact ? 0.082 : 0.072));
  const titleY = Math.round(height * 0.27);
  return `${background(width, height, sandboxPalette)}
    ${brand(width, height, sandboxPalette, "BROWSER TOOL / WASM", compact)}
    ${text(m, titleY, "在浏览器 Worker 中", {
      size: titleSize,
      fill: sandboxPalette.ink,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 1.08, "运行 MoonBit", {
      size: titleSize,
      fill: sandboxPalette.blueDeep,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 2.16, "WASM 工具", {
      size: titleSize,
      fill: sandboxPalette.orange,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, height - Math.round(height * 0.12), "预编译 / 无 import / 固定 ABI / 1800 ms 超时", {
      size: Math.round(height * 0.028),
      fill: sandboxPalette.inkSoft,
      family: bodyFont,
    })}
    ${sandboxDiagram(
      Math.round(width * 0.54),
      Math.round(height * 0.22),
      Math.min(1.08, (width * 0.4) / 620),
      sandboxPalette,
    )}
  `;
}

function renderSandboxStacked(width, height) {
  const m = Math.round(width * 0.06);
  const titleSize = Math.round(width * 0.065);
  const titleY = Math.round(height * 0.17);
  return `${background(width, height, sandboxPalette)}
    ${brand(width, height, sandboxPalette, "BROWSER TOOL / WASM", false)}
    ${text(m, titleY, "在浏览器 Worker 中", {
      size: titleSize,
      fill: sandboxPalette.ink,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 1.08, "运行 MoonBit", {
      size: titleSize,
      fill: sandboxPalette.blueDeep,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 2.16, "WASM 工具", {
      size: titleSize * 1.08,
      fill: sandboxPalette.orange,
      family: displayFont,
      weight: 700,
    })}
    ${text(m, titleY + titleSize * 2.92, "预编译 / 固定 ABI / 超时终止", {
      size: Math.round(width * 0.022),
      fill: sandboxPalette.inkSoft,
      family: bodyFont,
    })}
    ${sandboxDiagram(
      m,
      Math.round(height * 0.41),
      Math.min(1.2, (width * 0.78) / 620),
      sandboxPalette,
    )}
  `;
}

const projects = [
  {
    directory: join(here, "moonbit-site-on-2c2g/assets/covers"),
    title: "2C2G 上的 MoonBit 全栈站点",
    render: (variant) =>
      variant.layout === "wide"
        ? renderDeployWide(variant.width, variant.height)
        : renderDeployStacked(variant.width, variant.height),
  },
  {
    directory: join(here, "moonbit-wasm-tool-sandbox/assets/covers"),
    title: "在浏览器 Worker 中安全运行 MoonBit WASM 工具",
    render: (variant) =>
      variant.layout === "wide"
        ? renderSandboxWide(variant.width, variant.height)
        : renderSandboxStacked(variant.width, variant.height),
  },
];

for (const project of projects) {
  mkdirSync(project.directory, { recursive: true });
  for (const variant of variants) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${variant.width}" height="${variant.height}" viewBox="0 0 ${variant.width} ${variant.height}" role="img" aria-label="${escapeXml(project.title)}">
      <title>${escapeXml(project.title)}</title>
      ${project.render(variant)}
    </svg>`;
    writeFileSync(
      join(project.directory, `${variant.name}.svg`),
      svg.replace(/[ \t]+$/gm, ""),
    );
  }
}

if (process.argv.includes("--png")) {
  const chrome =
    process.env.CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (!existsSync(chrome)) {
    throw new Error("Chrome was not found. Set CHROME_PATH before exporting PNG.");
  }

  for (const [projectIndex, project] of projects.entries()) {
    for (const variant of variants) {
      execFileSync(
        chrome,
        [
          "--headless=new",
          "--disable-gpu",
          "--hide-scrollbars",
          "--no-first-run",
          `--user-data-dir=/tmp/chrome-project-cover-${projectIndex}-${variant.name}`,
          `--window-size=${variant.width},${variant.height}`,
          "--force-device-scale-factor=1",
          "--virtual-time-budget=1500",
          `--screenshot=${join(project.directory, `${variant.name}.png`)}`,
          pathToFileURL(join(project.directory, `${variant.name}.svg`)).href,
        ],
        { stdio: "ignore" },
      );
    }
  }
}

console.log(
  projects
    .map((project) => project.directory)
    .join("\n"),
);

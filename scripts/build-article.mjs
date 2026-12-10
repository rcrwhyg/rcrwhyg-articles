import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const articleDirectory = resolve(process.argv[2] ?? "");
const checkOnly = process.argv.includes("--check");

if (!process.argv[2]) {
  console.error("Usage: node scripts/build-article.mjs <article-directory> [--check]");
  process.exit(2);
}

const templatePath = join(articleDirectory, "article.template.md");
const outputPath = join(articleDirectory, "article.md");
const globalCacheDirectory = join(repoRoot, ".zig-cache", "global");
const expectedErrorsPath = join(
  articleDirectory,
  "examples",
  "errors",
  "expected-errors.json",
);
const expectedErrors = existsSync(expectedErrorsPath)
  ? new Map(Object.entries(JSON.parse(readFileSync(expectedErrorsPath, "utf8"))))
  : new Map();

if (!existsSync(templatePath)) {
  console.error(`Missing template: ${templatePath}`);
  process.exit(2);
}

mkdirSync(globalCacheDirectory, { recursive: true });

function read(relativePath) {
  const absolutePath = join(articleDirectory, relativePath);
  if (!existsSync(absolutePath)) {
    throw new Error(`Missing example: ${relativePath}`);
  }
  return readFileSync(absolutePath, "utf8").trimEnd();
}

function runZig(args) {
  return spawnSync(process.env.ZIG ?? "zig", args, {
    cwd: articleDirectory,
    encoding: "utf8",
  });
}

function normalizeOutput(result) {
  return `${result.stderr ?? ""}${result.stdout ?? ""}`
    .replaceAll(`${repoRoot}/`, "")
    .replaceAll(`${articleDirectory}/`, "")
    .replace(/\/[^\n]*\/lib\/zig\//g, "<zig-lib>/")
    .trimEnd();
}

function normalizeErrorOutput(result) {
  return normalizeOutput(result).split("\nreferenced by:")[0].trimEnd();
}

function codeBlock(relativePath, label) {
  return `**${label}：** \`${relativePath}\`

\`\`\`zig
${read(relativePath)}
\`\`\``;
}

function renderRun(relativePath) {
  const result = runZig([
    "run",
    "--global-cache-dir",
    globalCacheDirectory,
    relativePath,
  ]);
  if (result.status !== 0) {
    throw new Error(`Expected success but failed: ${relativePath}\n${normalizeOutput(result)}`);
  }

  return `${codeBlock(relativePath, "文件")}

\`\`\`text
运行：zig run ${relativePath}
\`\`\`

**实际输出：**

\`\`\`text
${normalizeOutput(result)}
\`\`\``;
}

function renderTest(relativePath) {
  const result = runZig([
    "test",
    "--global-cache-dir",
    globalCacheDirectory,
    relativePath,
  ]);
  if (result.status !== 0) {
    throw new Error(`Expected success but failed: ${relativePath}\n${normalizeOutput(result)}`);
  }

  return `${codeBlock(relativePath, "文件")}

\`\`\`text
测试：zig test ${relativePath}
\`\`\`

**实际输出：**

\`\`\`text
${normalizeOutput(result)}
\`\`\``;
}

function renderError(relativePath) {
  const result = runZig([
    "build-exe",
    "--global-cache-dir",
    globalCacheDirectory,
    "-fno-emit-bin",
    relativePath,
  ]);
  if (result.status === 0) {
    throw new Error(`Expected failure but compiled successfully: ${relativePath}`);
  }
  const errorOutput = normalizeErrorOutput(result);
  const expected = expectedErrors.get(relativePath);
  if (!expected) {
    throw new Error(`Missing expected error for: ${relativePath}`);
  }
  if (!errorOutput.includes(expected)) {
    throw new Error(`Unexpected error for: ${relativePath}\n${errorOutput}`);
  }

  return `${codeBlock(relativePath, "错误文件")}

\`\`\`text
编译：zig build-exe -fno-emit-bin ${relativePath}
\`\`\`

**实际错误：**

\`\`\`text
${errorOutput}
\`\`\``;
}

const template = readFileSync(templatePath, "utf8");
const rendered = template.replace(
  /\{\{(code|run|test|error):([^}]+)\}\}/g,
  (_, kind, relativePath) => {
    const normalizedPath = relativePath.trim();
    if (kind === "code") return codeBlock(normalizedPath, "文件");
    if (kind === "run") return renderRun(normalizedPath);
    if (kind === "test") return renderTest(normalizedPath);
    return renderError(normalizedPath);
  },
);

if (checkOnly) {
  const current = readFileSync(outputPath, "utf8");
  if (current !== rendered) {
    console.error(`Out of date: ${outputPath}`);
    process.exit(1);
  }
  console.log(`Up to date: ${outputPath}`);
} else {
  writeFileSync(outputPath, rendered);
  console.log(`Wrote: ${outputPath}`);
}

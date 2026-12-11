---
title: 在浏览器 Worker 中安全运行 MoonBit WASM 工具
slug: moonbit-wasm-tool-sandbox
date: 2026-12-11
language: moonbit
level: intermediate
tags:
  - moonbit
  - wasm
  - web-worker
  - sandbox
  - security
  - ssr
  - ai-native
  - personal-site
cover: assets/covers/web-1920x1080.png
cover_social: assets/covers/social-1200x630.png
cover_wechat: assets/covers/wechat-900x383.png
cover_wechat_hd: assets/covers/wechat-1080x460.png
cover_square: assets/covers/square-1080x1080.png
cover_portrait: assets/covers/portrait-1080x1350.png
cover_xiaohongshu: assets/covers/xiaohongshu-1080x1440.png
canonical_url: https://rcrwhyg.com/articles/moonbit-wasm-tool-sandbox
status: draft
ai_assisted: true
ai_disclosure: AI 用于核对 MoonBit/Worker/WASM 边界、整理失败路径和起草正文；作者负责安全判断、代码复核和发布。
---

# 在浏览器 Worker 中安全运行 MoonBit WASM 工具

浏览器里的 MoonBit WASM 工具不是 Playground。

MoonBit 官方已经有在线 Playground，用户可以编辑和运行代码。本站不重复这个目标，也不允许访客上传 MoonBit 源码。浏览器只加载仓库中预先编译、审查过、版本固定的工具制品，而且每个工具都有单独的 ABI 和输入上限。

第一个上线的是文本信号分析器：输入一段文本，返回字符数、行数和 UTF-8 字节数。功能很小，刚好够把“共享 MoonBit 逻辑、预编译 WASM、Worker 隔离、固定 ABI、SSR 渐进增强”这条路径走通。

## 架构只有四层

```text
SSR 页面
  │ 初始统计值已在 HTML 中
  ▼
同源 tool-sandbox.js
  │ 创建 Worker，发送文本
  ▼
tool-worker.js
  │ fetch 固定 /assets/tools/text-stats.wasm
  │ 检查 imports 和 exports
  ▼
MoonBit WASM
  ├─ 无 import
  ├─ 固定 scalar ABI
  ├─ 最大输入 64 KiB
  └─ 页面 1800 ms 超时
```

服务端只提供静态 WASM 和两个 JavaScript 适配器，不提供“执行任意代码”的 API。工具在浏览器本地运行，用户的文本不经过服务器。

这同时减少了服务器执行风险和数据传输需求。代价是每个工具都必须提前编译、定义 ABI、准备 fixtures，并维持浏览器回归。

## WASM 是隔离的，但不是自动安全的

WebAssembly 实例拥有独立的线性内存，正常情况下不能直接访问 DOM、Node 文件系统或网络。它只能执行模块里的指令，调用宿主明确提供的 imports。

“不能直接访问”不等于“随便加载一个 WASM 就安全”。

宿主可以给它危险的 import；页面可能从远程位置加载模块；导出的函数可能接受没有边界的输入；模块可能在 Worker 里长期占用 CPU；宿主自己的消息格式也可能把未验证数据带进执行路径。

所以安全边界应该分层，而不是把所有责任压给 `WebAssembly.instantiate`：

| 层 | 解决什么 | 没有解决什么 |
| --- | --- | --- |
| WASM 实例内存 | 与宿主 JS 内存分离 | 宿主提供的 imports |
| 零 import | 不暴露显式宿主能力 | 静态资源被篡改 |
| 固定 export | ABI 兼容与调用面收敛 | 模块内部逻辑是否正确 |
| Worker | 主线程隔离、超时、终止 | 1.8 秒内的 CPU 峰值 |
| CSP 与同源脚本 | 限制脚本和 Worker 来源 | 同源资产失陷 |
| 构建和测试 | 证明当前逻辑符合 fixtures | 所有未知缺陷 |

真正可信的起点仍然是：源码经过审查、制品由仓库构建、测试实际执行、加载路径固定。

## 为什么还要 Worker

WASM 已经隔离内存，Worker 仍然有用，因为它解决的是宿主线程的生命周期。

如果计算直接跑在页面主线程，即使逻辑没有网络能力，也可能让滚动、输入和 hydration 卡住。Worker 把执行放到另一条线程，页面可以通过 `postMessage` 发请求，通过 `terminate()` 在超时后终止整个 Worker。

本站适配器设置：

- 输入结束后等待 90 ms，再发送最新的文本。
- 每次请求最多等待 1800 ms。
- 超时后终止 Worker，下一条输入重新创建。
- Worker 只请求固定的同源 `/assets/tool-worker.js`。
- WASM 只请求固定的同源 `/assets/tools/text-stats.wasm`。

Worker 不是资源预算的全部。超时前仍可能发生短时间 CPU 峰值；它也不会给模块自动加上内存配额。当前能接受这个风险，是因为工具逻辑很小、输入上限固定、没有 import，而且工具没有收集任意文件或凭据。

## 一份逻辑，三个目标

工具的核心逻辑在 `tools/text_stats.mbt`，同一套测试分别跑在 native、JS 和 WASM。

```moonbit
pub(all) struct TextStats {
  chars : Int32
  lines : Int32
  utf8_bytes : Int32
}
```

累加器逐字节更新：

```moonbit
self.utf8_bytes += 1
if value == 10 {
  self.newlines += 1
}
if (value & 0xC0) != 0x80 {
  self.chars += 1
}
```

`chars` 通过统计非 UTF-8 continuation byte 得到。浏览器先用 `TextEncoder` 把 JS 字符串编码成有效 UTF-8，因此这个计数对应当前工具所需字符数，不等同于 grapheme cluster 或用户感知的字素。

`lines` 的规则也很明确：空文本是 0 行，非空文本是换行数加 1。

共享逻辑包声明支持多个目标：

```text
supported_targets = "js+native+wasm"
```

这使 native 测试、JS 预览和浏览器 WASM 可以围绕同一组 fixtures 验证。平台差异集中在很小的 ABI 包和 JavaScript 适配器里，而不是复制三份统计逻辑。

## 固定 ABI

WASM 包装包故意不把任意内存布局暴露给宿主：

```text
supported_targets = "wasm"
pkgtype(kind: "foreign_library")
options(
  link: { "wasm": { "export-memory-name": "memory" } },
)
```

它导出以下函数：

- `text_stats_reset`
- `text_stats_feed16`
- `text_stats_invalid`
- `text_stats_chars`
- `text_stats_lines`
- `text_stats_utf8_bytes`

`feed16` 一次接收最多 16 个 byte 标量和 `count`。宿主不能直接写 MoonBit runtime 管理的堆内存，也不需要猜测分配器和 GC 的内存边界。

这是一种刻意的保守设计。若把输入写进共享线性内存，理论上可以减少调用次数，但宿主必须理解 MoonBit runtime 的布局、生命周期和并行访问规则。当前工具最大输入只有 64 KiB，采用 scalar feed 的额外调用成本更容易接受。

代价也要算清楚：64 KiB 按 16 字节分块，最多约 4096 次导出调用。对当前文本工具可以接受，对图片或大文件处理不合适。

## 加载前检查 imports 和 exports

Worker 在实例化前先编译模块，并检查它没有 import：

```javascript
const module = await WebAssembly.compile(bytes);
if (WebAssembly.Module.imports(module).length !== 0) {
  throw new Error("WASM imports are not allowed");
}
```

随后检查 `memory` 和固定函数集合：

```javascript
const exports = WebAssembly.Module.exports(module);
if (!exports.some((entry) =>
  entry.name === "memory" && entry.kind === "memory"
)) {
  throw new Error("WASM memory export is missing");
}
for (const name of REQUIRED_FUNCTIONS) {
  if (!exports.some((entry) =>
    entry.name === name && entry.kind === "function"
  )) {
    throw new Error(`WASM export is missing: ${name}`);
  }
}
```

这一步不是恶意代码扫描。它做的是两件更具体的检查：

1. 模块不能通过 imports 接收宿主文件、网络、定时器或其他能力。
2. 页面只能调用已经约定的函数，不会被一个同名但不同 ABI 的新制品悄悄替换。

如果未来某个工具确实需要网络或 DOM，就不应该偷偷扩大这个 Worker 的 `importObject`。那是一个新的能力边界，必须单独设计、测试和审批。

## 输入、超时和失败路径

当前输入上限是 64 KiB，页面端使用 `TextEncoder` 得到 UTF-8 字节：

```javascript
const encoded = new TextEncoder().encode(text);
if (encoded.length > 64 * 1024) {
  throw new Error("Input exceeds 65536 UTF-8 bytes");
}
```

失败路径是产品的一部分：

| 情况 | 当前行为 |
| --- | --- |
| 输入超过 64 KiB | Worker 在执行前返回错误 |
| `count` 不在 1..16 | 累加器标记 invalid，宿主读取后报错 |
| 模块有 import | 实例化前拒绝 |
| 缺少固定 export | 加载阶段拒绝 |
| Worker 超过 1800 ms | 页面终止 Worker，显示 timeout |
| Worker 脚本或 WASM 取不到 | 页面显示 sandbox unavailable |

宿主允许失败，不允许静默执行一个形态不同的模块。SSR 页面仍然保留初始统计值，JavaScript 只是增强；脚本或 Worker 失败时，正文和基本内容仍然可读。

## 真实 fixture

2026-12-11 对当前仓库里的 `text-stats.wasm` 运行了 Node 冒烟测试：

```bash
node scripts/tool-wasm-smoke.mjs public/assets/tools/text-stats.wasm
```

结果为：

```text
Tool WASM smoke tests passed.
```

其中包含四个 fixture：

| 输入 | chars | lines | utf8_bytes |
| --- | ---: | ---: | ---: |
| `""` | 0 | 0 | 0 |
| `MoonBit` | 7 | 1 | 7 |
| `one\ntwo\n` | 8 | 3 | 8 |
| `MoonBit\n春日` | 10 | 2 | 14 |

`MoonBit\n春日` 很关键：ASCII 与中文混在一起，两个 CJK 字符占 6 个 UTF-8 字节，`chars` 仍然是 10，`utf8_bytes` 是 14。这个 fixture 能同时检查 UTF-8 编码、换行和字符计数没有串味。

测试还检查 imports 为空和导出集合完整。它证明当前制品满足约定，不代表未来任何 WASM 都具备相同性质。

## CSP 不是一条装饰性响应头

公开页面当前返回的 CSP 包含：

```text
script-src 'self' 'wasm-unsafe-eval';
worker-src 'self';
connect-src 'self';
```

`wasm-unsafe-eval` 允许当前页面编译和实例化 WebAssembly；它不是给 `eval()` 或 `new Function()` 开通用口子。`worker-src 'self'` 把 Worker 来源限制在同源，`connect-src 'self'` 限制页面发出的连接。

这些策略必须和产品设计一起看。只要页面不提供任意源码编辑器、不接收远程工具 URL、不把用户文本拼进脚本，WASM 工具就仍然是一条窄路径。

## AI 原生让“先验证再执行”更重要

MoonBit 是 AI 原生编程语言，官方把自己定义为“为智能体打造的语言与工具链”。但在这个工具项目里，AI 原生并不意味着把 AI 生成的 MoonBit 代码直接丢到浏览器。

更合适的协作方式是：

1. 工具源码和共享逻辑进入 MoonBit 仓库，受包边界和类型检查约束。
2. AI 或维护者修改逻辑后运行 native、JS、WASM 的 fixtures。
3. 构建脚本生成固定 ABI 的 WASM，并检查 imports 和 exports。
4. 页面只加载被审核过的同源制品。
5. 需要扩展文件、网络或大内存时，重新开启设计与审批，不继承旧 Worker 的能力。

代码生成越快，可信执行边界越不能依赖“看起来像工具”。MoonBit 的类型、包目标、测试和编译产物审查，正好是把生成速度转成可验证结果的办法。

## 什么时候需要更重的沙箱

当前方案只适合逻辑有限、输入有上限、没有宿主能力、制品由自己构建的工具。

如果以后要运行用户上传的 MoonBit 源码，或者需要 WASM 多线程、共享内存、文件系统、网络或第三方二进制，至少需要重新评估：

- 独立 origin，而不是和主站同源。
- CSP、COOP/COEP 和跨源隔离策略。
- 更严格的 CPU、内存和请求预算。
- 制品签名、构建来源和版本审计。
- 是否有必要使用成熟的 code runner，而不是继续扩展现有 Worker。

独立 origin 和 COOP/COEP 不是当前 Worker 的自动升级项；它们服务于新的威胁模型，而不是给“同源加载一个有 import 的模块”补一层标签。

## 证据链

本文基于 2026-12-11 的站点工程和当前制品。工具链为 `moon 0.1.20261207`、`moonc v1.0.0-rc2+ca74ebe6d`、`moonrun 0.1.20261207`。

- MoonBit 官方首页：<https://www.moonbitlang.com/>
- MoonBit WebAssembly 集成文档：<https://docs.moonbitlang.com/en/latest/toolchain/wasm/index.html>
- MoonBit Playground / Tour：<https://try.moonbitlang.com/>
- WebAssembly 安全模型：<https://webassembly.org/docs/security/>
- Web Workers API：<https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers>
- 内容安全策略 CSP：<https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP>

## 适用范围

这个工具的安全来自一组同时成立的约束，而不是“用了 WASM”这一个事实：

- 工具源码在本仓库构建和审查。
- 共享逻辑在 native、JS、WASM 用同一组 fixtures 验证。
- WASM 没有 imports，导出集合固定。
- Worker 只加载同源固定路径。
- 文本上限 64 KiB，执行超时 1800 ms。
- 页面 SSR 先提供可用内容，JS 失败不会清空正文。
- 没有源码编辑器、`eval`、远程工具 URL 或宿主能力注入。

它仍然不是一个通用安全沙箱，也不应该被描述成可以安全执行任意不受信任的 MoonBit。

更准确的说法是：这是一个为少数预编译、可审计工具准备的窄执行通道。边界越窄，代码生成和自动验证越容易落到可工作的位置。

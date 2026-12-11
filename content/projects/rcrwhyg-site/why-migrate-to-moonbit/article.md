---
title: 为什么我把个人网站从 Rust + Leptos 迁到 MoonBit
slug: why-migrate-to-moonbit
date: 2026-12-11
language: moonbit
level: intermediate
tags:
  - rust
  - leptos
  - moonbit
  - migration
  - architecture
  - ssr
  - wasm
  - ai-native
  - personal-site
cover: assets/covers/web-1920x1080.png
cover_social: assets/covers/social-1200x630.png
cover_wechat: assets/covers/wechat-900x383.png
cover_wechat_hd: assets/covers/wechat-1080x460.png
cover_square: assets/covers/square-1080x1080.png
cover_portrait: assets/covers/portrait-1080x1350.png
cover_xiaohongshu: assets/covers/xiaohongshu-1080x1440.png
canonical_url: https://rcrwhyg.com/articles/why-migrate-to-moonbit
status: draft
ai_assisted: true
ai_disclosure: AI 用于核对网站工程、比较官方资料、整理初稿和生成封面草稿；作者负责最终事实判断、代码复核和发布决定。
---

# 为什么我把个人网站从 Rust + Leptos 迁到 MoonBit

旧工程最后一次标签是 `v0.3.12`。它用 Rust 2024、Leptos 0.8.20、Axum 0.8.9、Tailwind CSS v4 和 `cargo-leptos`，生产端通过 `cargo-zigbuild` 生成 Linux musl 二进制，再由 GitHub Actions 部署到一台 2 核、系统可见约 1.6 GiB 内存的个人服务器。

这套方案不差。它解决了 SSR、API、鉴权、静态资源和可部署二进制的问题，也让我第一次把个人网站写成了一个真正运行的服务。

问题出在网站后来要做的事情，已经超过“一个博客加几个页面”。

## 具体约束

这次核对时，旧项目目录和 `target/` 目录在磁盘统计里都约为 `3.4GB`，体积主要来自构建缓存。它不是服务器上的常驻占用，但会持续影响开发机、备份、迁移和换机成本。

更重要的是构建链：

```text
Rust 源码
  → SSR 服务端目标
  → wasm32 浏览器目标
  → cargo-leptos
  → Tailwind CSS
  → cargo-zigbuild / musl
  → GitHub Actions
  → systemd
```

每一步都有合理用途。放在个人项目里，它们也意味着我要同时理解 Rust 条件编译、Leptos SSR/hydration、WASM 打包、Tailwind 扫描、musl 链接、远端 CI/CD 和服务器回滚。

这不是“Rust 编译慢，所以换掉”的故事。真正的问题是，网站后来还需要作者工作台、内容状态机、修订历史、导出预览、图片处理和浏览器工具。继续维持两三条独立工具链，会让每次改动都要跨过更多边界。

## Rust + Leptos 哪里合适

Leptos 适合声明式 UI，Rust 的类型系统也让内容模型和错误处理更稳。旧工程已经具备：

- SSR 首屏。
- Axum HTTP 服务。
- PostgreSQL/SQLx 鉴权。
- Tailwind 样式。
- 静态 musl 二进制。
- 标签触发的 CI/CD。

如果目标只是一个长期稳定的内容站点，这套组合仍然有吸引力。我的判断是，它没有输给某个单独的技术指标，而是和这个项目的后续形状逐渐不匹配。

旧工程里有一个很具体的适配问题：番茄钟页面原本希望通过 Leptos 的 `on:click` 闭包完成交互，但在 SSR 与 hydrate 两侧，闭包里的 `#[cfg(feature = "hydrate")]` 使序列化体不一致，浏览器里按钮没有反应，页面本身却正常渲染。项目当时为了推进上线，回退到了内联的 vanilla JavaScript，并把规则和 TODO 留在源码里。

这不能写成“Leptos 的事件系统不能用”。它是一个项目内的边界问题，已通过编写明确规则缓解。它对我真正重要的提醒是：同栈不等于没有边界，SSR、序列化、客户端事件和浏览器回归仍然要单独维护。

切换完成后，旧服务 `rcrwhyg.service` 已停止并禁用。旧工程保留为只读参考，不再承载生产流量。

## 迁移不是把 Rust 翻译成 MoonBit

新站没有把每个 Rust 文件逐行改写，而是重新画了系统边界：

```text
Browser
  ├─ 服务端渲染 HTML
  ├─ MoonBit JS：hydration 与交互岛
  └─ Worker → 预编译 MoonBit WASM 工具
             │
             ▼
          Caddy
             │ 127.0.0.1:3100
             ▼
   MoonBit native server（MoonBack）
      ├─ 公共页面 SSR
      ├─ Owner Studio
      ├─ 内容状态机与修订
      ├─ 导出预览
      └─ PostgreSQL
```

后端只编译 native。UI 使用 RabbitA，同一棵树在服务端渲染，在浏览器端 hydrate。HTTP 使用 MoonBack，PostgreSQL 保存 canonical 内容，Caddy 负责 TLS、压缩和边缘响应头。

这意味着迁移改变的是工程结构：

- 页面树和交互模型集中在一个 `site/` 包。
- 服务端只关心 native 目标和 HTTP 边界。
- 纯工具逻辑可以同时进入 native、JS 和 WASM。
- 浏览器工具不依赖后端接口，也不执行任意源码。
- 本地 `.mbtx` 脚本承担构建、验证、打包和恢复演练。

“全栈同语言”最容易被写成一句空话。在这个项目里，它至少有一个可检查的含义：共享类型和纯逻辑，保留目标边界，不把所有平台差异伪装成同一件事。

## AI 原生不是把判断交给 AI

MoonBit 是 AI 原生编程语言。这里的“原生”不是指语言里内建一个聊天框；MoonBit 官方中文首页把自己称为“为智能体打造的语言与工具链”，英文页面的标题是 “The Language and Toolchain for Agents”。这是本文使用“AI 原生”这个词的直接依据。

我理解 AI 原生，不是“AI 可以自动替我写完整个网站”。更实际的含义是，语言、包结构和工具链要让人和代码代理都能做同一件事：先定位边界，再修改最小范围，最后运行可重复的检查。

当前项目里有几层支持：

- `moon ide` 通过编译器语义信息提供 `outline`、`peek-def`、`find-references`、`hover` 和 `doc`，比纯文本搜索更适合理解包边界。
- `moon check` 会生成 `.mbti`，公开 API 的变化可以进入代码审阅。
- `.mbtx` 用 MoonBit 写自动化，构建、验证、打包和恢复演练不散落在一组难以检查的 shell 脚本里。
- native、JS、WASM 目标在包级别明确声明，代理不需要靠文件名猜它应该跑在哪里。
- owner-only AI 提案只生成候选内容，应用建议仍需要 CSRF、近期认证、乐观锁和作者明确操作。

这套结构让代理可以更快地做可验证的改动，也把权限边界留在人这一侧。仓库文档、类型接口和脚本门禁是持久上下文；发布、迁移、回滚和外部发布仍然是需要单独批准的动作。

## 三个运行目标

MoonBit 可以编译到 native、JavaScript 和 WebAssembly，但项目没有试图让每个包同时支持三种目标。

| 包 | 目标 | 职责 |
| --- | --- | --- |
| `server/` | native | HTTP、SSR、静态文件、路由 |
| `site/` | native + JS | 页面树、状态、hydration |
| `web/` | JS | 浏览器入口 |
| `tools/` | native + JS + WASM | 共享纯逻辑与工具契约 |
| `tools/sandbox_text_stats/` | WASM | 无 import 的浏览器工具 ABI |

这比“所有代码都能在任意目标运行”更有用。目标是一组约束，不是宣传标语。比如数据库连接不能进入浏览器，浏览器 Worker ABI 也不应该偷偷带回网络或文件系统能力。

当前 `moon.mod` 固定了主要依赖，包括 `rabbita@0.18.0`、`moonback@0.8.11`、`moonbitlang/async@0.22.10` 和 `postgres@0.1.4`。这些版本能一起工作，不代表可以随意升级；每次工具链变化都要重新跑 native、JS、WASM 和浏览器回归。

## 内容工作台为什么需要数据库

网站早期可以只有 Markdown 文件。现在它需要文章状态、修订、作者会话、媒体元数据、导出记录和 AI 提案来源。

当前内容模型是一条状态机：

```text
draft ──publish──▶ published ──withdraw──▶ withdrawn
  │                   │                       │
  └────────────trash──┴────────trash──────────┘
                          │
                          ▼
                       trashed ──restore──▶ previous state
                          │
                          └──purge──▶ deleted
```

每次修改生成新 revision，保存 head 和旧版本，编辑提交时检查乐观锁。网站的 canonical 内容只在 PostgreSQL 里；公众号和小红书是读取同一篇原文后的派生视图，不会悄悄形成第二份正文。

这不是为了复杂而复杂。对现在的网站来说，内容已经不只是正文，还是一个需要身份、历史、权限和发布边界的工作流。

## 本地门禁和远端构建的取舍

旧工程把 CI/CD 放在 GitHub Actions，发布由标签触发，远端工作流构建 musl 二进制、上传静态资源、重启服务并检查健康接口。

新工程把这些动作放回本机：

```bash
moon fmt --check
moon check --target native --deny-warn
moon check --target js --deny-warn
moon check --target wasm --deny-warn
moon test --target native --deny-warn
moon test tools --target js --deny-warn
moon test tools --target wasm --deny-warn
moon run --target native scripts/build-linux.mbtx
```

这个选择适合我，不代表适合所有人。它减少了远端工作流的权限和凭据面，也让代理可以在明确的本地脚本内反复验证。但本机承担了构建责任，必须保证工具链版本、目标产物、产物校验和部署回滚都可重复。

质量门禁和部署成功不是一回事。构建通过只说明当前代码满足已知检查；是否发布，仍然要看生产健康检查、作者审核和当轮授权。

## 迁移后改善了什么

当前工程包含 77 个 `.mbt` 文件和约 8,766 行项目代码（排除 `_build`、`.mooncakes` 和 `.repos`）。规模不大，但覆盖了真实站点需要的边界：

- 服务端 SSR 和 HTTP 路由。
- 作者会话、CSRF、最近重新认证和审计。
- 内容状态机、修订和乐观锁。
- Markdown 安全渲染。
- 站内、公众号和小红书派生导出。
- 图片解码、方向处理和 PNG 重编码。
- native、JS、WASM 共享工具逻辑。
- 浏览器 Worker 中的固定 ABI 工具。
- PostgreSQL 备份、恢复演练和 release 回滚。

对我最直接的改善，不是“所有问题消失了”，而是决定和代码靠得更近：

1. 新增一个页面，不需要同时改服务端模板和客户端组件。
2. 新增一个共享工具，可以先写纯逻辑和 fixtures，再选择目标。
3. 出现 API 问题时，可以从 `moon ide doc`、`.mbti` 和本地依赖源码找到当前位置的答案。
4. 代理可以沿着包边界读代码，少靠猜测和全仓库字符串搜索。

## 迁移后没有改善什么

MoonBit 生态还在成长。库缺失、API 变化、文档滞后和目标差异都是真实成本。遇到不熟悉的接口，不能从 Rust、Go 或 TypeScript 直接类推，只能先查当前工具链和依赖。

SSR 和 hydration 也没有因为换语言自动变简单。RabbitA 的同树模型减少了模板分裂，但服务端 HTML、序列化状态、客户端事件身份和浏览器行为仍然需要回归测试。

运维责任没有消失。原生二进制让生产环境少一层运行时，却没有替代备份、恢复、健康检查、回滚、日志、权限和磁盘管理。旧服务已经停止，新站也必须证明自己能安全接住同样的责任。

## 什么情况下不该这样迁移

如果项目主要是稳定的 CRUD，团队已经熟悉 Rust 和 Leptos，且现成生态能覆盖需求，继续维护原方案通常比迁移更划算。

如果团队需要大量成熟插件、现成外包开发者或长期稳定的人才供给，也不应该把个人项目里的实验性选择当成组织标准。

如果迁移后没有得到新的目标边界、共享逻辑或发布能力，只是把同一套页面换一种语法重写，那这次迁移没有足够理由。

我愿意承担 MoonBit 的年轻生态成本，是因为这个项目同时需要 native 服务、SSR、浏览器交互、WASM 工具和本地 agent 协作，而 MoonBit 的当前形状正好贴着这些边界。

这不等于 MoonBit 在所有维度都比 Rust 成熟。它是一个更适合当前网站下一步的工程选择。

## 资料与版本

本文记录的是 2026-12-11 的当前工程状态，不是永久结论。当前工具链为 `moon 0.1.20261207`、`moonc v1.0.0-rc2+ca74ebe6d` 和 `moonrun 0.1.20261207`。

- MoonBit 官方首页，标题为 “The Language and Toolchain for Agents” / “为智能体打造的语言与工具链”，访问日期 2026-12-11：<https://www.moonbitlang.com/>
- MoonBit Agent IDE 文档，说明 `moon ide` 的语义导航和 API 发现命令：<https://docs.moonbitlang.com/en/latest/toolchain/moonide/index.html>
- MoonBit 包配置文档，说明包类型、目标和 imports：<https://docs.moonbitlang.com/en/latest/toolchain/moon/package.html>
- Leptos 官方 Book，访问日期 2026-12-11：<https://book.leptos.dev/>
- `cargo-leptos` 项目：<https://github.com/leptos-rs/cargo-leptos>
- RabbitA 包文档：<https://mooncakes.io/docs/moonbit-community/rabbita>
- MoonBack 包文档：<https://mooncakes.io/docs/moonbitlang/moonback>

## 这次迁移值不值

这次迁移不是因为 Rust 不好，也不是因为 MoonBit 已经把所有问题解决。

旧方案适合一个以 SSR 博客和少量交互为主的站点；新方案适合一个同时承载内容工作台、native 服务、浏览器工具和本地 agent 门禁的个人网站。

我选择的不是“更新的一门语言”，而是一条更容易被检查的边界：

- 服务器只运行 native 二进制。
- 页面先输出可读的 HTML。
- 浏览器代码和目标明确的 WASM 工具各自隔离。
- 内容只有一个 canonical 来源。
- AI 可以参与提案和验证，但不能越过作者批准。

这条边界是否值得长期维护，最终要看真实发布、恢复和浏览器回归，不看语言宣传页。

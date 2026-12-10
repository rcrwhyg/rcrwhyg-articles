# 内容整理约定

这个仓库是文章源，不是网站本身。网站发布器可以从这里读取正文和元数据，所以目录名要稳定，避免以后改链接。

## 发布铁律

- 文章默认保持草稿状态，必须由作者亲自过目。
- 未经作者在当前对话中明确同意，不执行 `git add`、`git commit` 或 `git push`。
- 编译、测试和格式检查通过不代表文章已经定稿。
- 文章可能经过多轮修改，最终由作者决定何时提交和推送。

## 命名

- 文章目录使用小写 ASCII 和连字符，例如 `arrays-slices-strings`。
- 语言和框架目录使用它们的通用小写名字，例如 `zig`、`rust`、`tokio`。
- 项目目录使用简短项目名，例如 `std-lib-notes`。

## 文章

每篇文章目录包含：

- `article.md`：主正文，顶部写 YAML 元数据。
- `article.template.md`：包含完整代码和真实输出的文章写作源；`article.md` 由构建脚本生成。
- `examples/`：可运行或可测试的源码示例。
- `examples/errors/`：故意编译失败的错误示范。
- 如有图片、图示或额外资料，放在同目录的 `assets/`。
- 封面放在 `assets/covers/`，正文可记录 `cover`、`cover_social`、`cover_wechat`、`cover_square`、`cover_portrait` 等发布尺寸。

## 代码与输出

- 正文必须内联完整示例代码和实际输出，不能只写“见 examples/foo.zig”。
- 正例必须实际运行。
- 错误示例必须实际编译失败，并保留关键错误。
- 有维护性代码的文章使用 `article.template.md` 和 `scripts/build-article.mjs` 生成 `article.md`。
- 发布前运行 `node scripts/build-article.mjs <article-directory> --check`。

## 原文链接

- 网站是公开原文，canonical URL 由网站发布器根据 `public_url + /articles/ + slug` 生成。
- 公众号和其他平台的派生版本必须保留原文链接。
- 源码仓库可以保持私有，读者理解文章不能依赖仓库访问权限。

## 元数据

`article.md` 顶部使用 YAML：

```yaml
---
title: 文章标题
slug: 和文章目录名一致的短 slug
date: 2026-12-09
language: zig
level: beginner
tags:
  - arrays
  - slices
  - strings
status: draft
---
```

`language` 只在有具体语言时填写；讲框架时填对应框架，例如 `tokio`；纯工具或方法论文章可以不填。

## 标签

标签分两类：

- 主题标签：`arrays`、`slices`、`strings`、`memory`、`unicode`。
- 技术标签：`zig`、`rust`、`tokio`、`axum`。

语言本身已经有单独的 `language` 字段，不要为了凑检索再重复当成标签。


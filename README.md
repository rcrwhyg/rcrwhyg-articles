# rcrwhyg articles

这是我以后个人网站文章的主要来源。仓库按“语言 / 框架 / 项目”组织，每篇文章都是一个独立目录，文章正文和可运行的源码示例放在一起。

## 目录

- `content/languages/<language>/<article-slug>/`：某语言下的某一篇文章。
- `content/frameworks/<framework>/<article-slug>/`：某框架或库下的某一篇文章。
- `content/projects/<project>/<article-slug>/`：某个完整项目或小工具的系列文章。
- `content/meta/`：仓库自身的整理规范、标签系统和发布约定。

## 协作规范

- [AI 协作规范](content/meta/ai-collaboration.md)：事实核查、来源、隐私、版权、AI 披露和文章审阅流程。
- [人性化写作准则](content/meta/human-writing-style.md)：用词、句法、结构、去模板化编辑和避免“一眼 AI”的写作规则。
- [技术文章生产标准流程](content/meta/article-production-workflow.md)：来源、代码、反例、自测、canonical URL 和跨平台发布流程。
- [内容整理约定](content/meta/conventions.md)：目录、元数据、标签和发布规则。

## 每篇文章

每篇文章目录里至少包含 `article.md` 和 `examples/`。`article.md` 是发布到网站的主源，`examples/` 里的代码应该能在本机直接编译或运行。

## 第一篇

- [Zig 数组、切片与字符串](content/languages/zig/arrays-slices-strings/article.md)

## 项目文章

- [为什么我把个人网站从 Rust + Leptos 迁到 MoonBit](content/projects/rcrwhyg-site/why-migrate-to-moonbit/article.md)
- [2C2G 上的 MoonBit 全栈站点：本地交叉编译、自动回滚与单份备份](content/projects/rcrwhyg-site/moonbit-site-on-2c2g/article.md)
- [在浏览器 Worker 中安全运行 MoonBit WASM 工具](content/projects/rcrwhyg-site/moonbit-wasm-tool-sandbox/article.md)


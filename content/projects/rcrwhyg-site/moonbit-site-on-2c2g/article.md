---
title: 2C2G 上的 MoonBit 全栈站点：本地交叉编译、自动回滚与单份备份
slug: moonbit-site-on-2c2g
date: 2026-12-11
language: moonbit
level: intermediate
tags:
  - moonbit
  - deployment
  - systemd
  - postgresql
  - backup
  - rollback
  - ai-native
  - personal-site
cover: assets/covers/web-1920x1080.png
cover_social: assets/covers/social-1200x630.png
cover_wechat: assets/covers/wechat-900x383.png
cover_wechat_hd: assets/covers/wechat-1080x460.png
cover_square: assets/covers/square-1080x1080.png
cover_portrait: assets/covers/portrait-1080x1350.png
cover_xiaohongshu: assets/covers/xiaohongshu-1080x1440.png
canonical_url: https://rcrwhyg.com/articles/moonbit-site-on-2c2g
status: draft
ai_assisted: true
ai_disclosure: AI 用于阅读部署脚本、整理故障路径和起草正文；部署参数、生产事实与发布决定由作者核对。
---

# 2C2G 上的 MoonBit 全栈站点：本地交叉编译、自动回滚与单份备份

这台个人服务器只有 2 核、系统可见约 1.6 GiB 内存和 40 GB 磁盘。2026-12-11 审计时，内存可用约 1.1 GiB，磁盘仍有约 29 GiB 可用。它同时运行 Caddy、MoonBit native 服务、PostgreSQL 18 和 systemd 的日常管理任务。

这个配置能跑全栈网站，但没有任何宽裕空间留给“在服务器上顺手编译一下”。本站的基本策略是：开发机负责构建和验证，服务器只接收已经确认过架构的 release。

这不是一套高可用架构。它是一套在资源有限、单人维护的前提下，明确接受哪些风险、又把哪些动作自动化的方案。

## 拓扑

```text
Internet
   │
   ▼
Caddy 2.11.9
  ├─ TLS / HTTP/2 / HTTP/3
  ├─ zstd / gzip
  └─ 127.0.0.1:3100
          │
          ▼
 MoonBit native server
  ├─ SSR 页面
  ├─ owner-only Studio
  ├─ 内容与导出逻辑
  └─ PostgreSQL 18.7
          │
          ▼
 <site-root>/backups/site.dump
```

应用只绑定 loopback。UFW 只开放 `22/tcp`、`80/tcp`、`443/tcp` 和 `443/udp`；SSH 使用密钥登录，关闭密码认证，部署账户只有受限 sudo。

这些是边界，不是“服务器已经安全”的证明。应用本身的鉴权、CSRF、会话和内容权限仍然要在 MoonBit 服务里实现。

2026-12-11 的只读生产审计结果：

| 项目 | 实测 |
| --- | --- |
| CPU | 2 核 |
| 内存 | 总计 `1,646,400 kB`，可用 `1,175,152 kB` |
| 根分区 | 总计约 `41.9 GB`，可用约 `31.5 GB` |
| Caddy | `v2.11.9` |
| PostgreSQL | `18.7` |
| 当前服务 | `moonbit-site.service` active / enabled |
| 备份定时器 | `moonbit-site-backup.timer` active / enabled |
| 旧服务 | `rcrwhyg.service` inactive / disabled |
| release | 当前目录之外共保留 3 个 release |
| 备份 | 只有一份 `site.dump`，owner `postgres`，mode `0600` |
| SSH | 密码认证关闭，root 仅允许密钥登录 |
| 公网 | 首页与 `/health` 均返回 HTTP 200 |

## 为什么不在服务器上构建

MoonBit、浏览器 bundle、WASM 工具、迁移 CLI 和 release 打包都需要工具链。把这些东西常驻在 2C2G 服务器上，会同时占用磁盘、内存和升级时间，也会让生产机拥有一个和运行服务无关的构建面。

当前 `scripts/build-linux.mbtx` 在本机执行完整门禁，并为 MoonBit 构建注入 Zig 的 Linux C 工具链：

```moonbit
let cross_compiler =
  root + "/scripts/toolchains/x86_64-linux-gnu-zig-cc"
let cross_env : Map[String, String] = Map([])
cross_env["MOON_CC"] = cross_compiler
```

需要构建的 native 目标包括站点服务、迁移工具、owner 初始化和密码轮换、标签重建、文章导入等 CLI。浏览器端另外生成 `site.js`，文本工具生成固定 ABI 的 WASM。

门禁不是只跑最后一个 `moon build`：

```bash
moon fmt --check
moon check --target native --deny-warn
moon check --target js --deny-warn
moon check --target wasm --deny-warn
moon test --target native --deny-warn
moon test tools --target js --deny-warn
moon test tools --target wasm --deny-warn
```

随后才进入 Linux 交叉编译、浏览器 bundle 同步、WASM 冒烟测试和打包。这个顺序很重要：服务器拿到的是本机已经过门禁的产物，不是一份需要在生产机现场解释的源码目录。

## release 包只放运行需要的东西

`scripts/package.mbtx` 生成的 `_build/rcrwhyg-site.tar.gz` 包含：

- Linux x86-64 的 native 可执行文件。
- `public/` 静态资源。
- `migrations/`。
- 运行所需的管理 CLI。

它不包含 MoonBit 编译器、Node、`_build` 缓存或源码依赖树。

打包前还会检查 `file` 输出，拒绝非 Linux ELF：

```moonbit
let description = output.stdout()
if !(description.contains("ELF 64-bit") &&
  description.contains("x86-64")) {
  fail("refusing to package non-Linux binary: \{path}")
}
```

这一步防的是“本机看起来构建成功，实际把 macOS 产物或错误架构塞进 release”的低级错误。它不是供应链安全审计，但能挡住最接近生产的一类误操作。

## release 目录和 current symlink

服务器不直接覆盖正在运行的程序。每次部署落到一个新的目录：

下面用 `<site-root>` 代替实际部署根目录：

```text
<site-root>/
  releases/
    4f31c2a/
    a81be70/
    d90715b/
  current -> releases/d90715b
  var/deploy.log
  backups/site.dump
```

部署脚本先解压到 `releases/<sha>`，确认 `server` 可执行、迁移目录存在，然后切换 `current` 符号链接，再重启 systemd 服务。

符号链接也不是随手 `ln -sf` 就结束。脚本先写到 `current.next`，再用 `mv -Tf` 替换正式链接，避免让一个中间状态成为长期入口。

## 失败时怎么回滚

部署后的检查顺序大致如下：

```text
解压 release
  → 切换 current
  → systemctl restart moonbit-site.service
  → 每秒请求 /health，最多 20 次
  → 健康：记录 release，触发 prune
  → 不健康：切回 previous，重启并再次检查
```

服务重启失败时，脚本不会进入“已经启动，只等健康接口”的假成功分支，而是直接尝试回滚。项目内的故障烟雾测试覆盖过 restart 阶段失败的情况，确保这一分支不是只在纸面上存在。

健康检查有边界。最多约 20 秒，不能证明所有页面、数据库查询和浏览器 hydration 都正常；它只能说明新进程在预期端口启动，并能在当前配置下响应 `/health`。发布后仍然要检查真实文章页、静态资源、响应头和关键浏览器交互。

## systemd 不是只写一条 ExecStart

应用 unit 的核心不是“运行二进制”，而是把它限制在职责范围内：

```ini
[Service]
User=moonbit-site
Group=moonbit-site
WorkingDirectory=<site-root>/current
ExecStart=<site-root>/current/server
EnvironmentFile=<site-root>/.env
Restart=on-failure

NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=true
ProtectProc=invisible
ProcSubset=pid
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
ReadWritePaths=<site-root>/uploads <site-root>/var
```

这些选项减少了服务对 home、设备、内核参数和其他进程的可见范围。它们不能修复应用漏洞，但能让服务在正常职责之外少做一些事情。

## 不让部署账户拥有递归删除权

成功部署后只保留最近 3 个 release，同时永远保留当前 `current` 指向的目录。清理动作由 root-owned one-shot systemd service 执行，部署账户只被允许启动这个 service：

```text
moonbit-site ALL=(root) NOPASSWD:
  /usr/bin/systemctl start moonbit-site-prune.service
```

这里有一条真实的失败路径。早期 release 目录属于不同用户，部署账户尝试清理时无法递归删除。直觉上的修复是给部署账户更大的 `sudo rm` 权限，但那会把一个部署身份变成通用的删除身份。

当前做法把递归删除留在专用 root service 里。部署账户只触发固定动作，具体清理脚本仍然检查 release 列表、保留当前目录和最近 3 个版本。权限范围因此和业务动作对齐，而不是和命令名对齐。

## 单份备份的原子替换

PostgreSQL 备份每天约 03:30 运行，带 5 分钟随机延迟。服务以 `postgres` 用户运行，通过本地 peer authentication 读取数据库，不需要把应用数据库密码复制进备份 unit。

核心命令是：

```ini
ExecStart=/usr/bin/pg_dump --format=custom --compress=9 \
  --no-owner --no-privileges \
  --file=<site-root>/backups/site.dump.new ${DB_NAME}
ExecStart=/bin/mv -f <site-root>/backups/site.dump.new \
  <site-root>/backups/site.dump
ExecStart=/usr/bin/sha256sum <site-root>/backups/site.dump
```

先写 `site.dump.new`，成功后再在同一文件系统内替换 `site.dump`。这样读者或恢复脚本不会读到一份写到一半的正式 dump。

服务器只保留这一份备份。这个决策换来的是简单、低磁盘占用和每天自动执行；代价同样明确：

- 它不能抵抗整台服务器磁盘损坏。
- 它不能抵抗备份文件本身被删除。
- 它不能恢复到某个时间点，只能恢复到最近一次完整 dump。
- 它不覆盖上传图片；公开文章图片放在长期可访问的文章仓库，而不是服务器备份里。

所以“单份备份”不是灾备完成。它只解决一个最基本的问题：数据库被逻辑误操作破坏后，还有一整天内可用的重建入口。

## 恢复演练检查什么

备份成功不等于能恢复。2026-12-11 对现有 `restore-drill.mbtx` 做了一次真实演练，结果反而暴露了脚本缺口。

脚本先把 `site.dump` 恢复到临时库，再比较关键表行数，然后用当前 release 启动 `3101` 端口。第一次运行得到：

```text
production 8|9|16|1|7
restored   8|8|16|1|6
curl: (22) The requested URL returned error: 500
```

顺序是 `posts|post_revisions|tags|owners|schema_migrations`。500 不是随机故障：

- 备份文件生成于 `09:32:00`，生产在 `09:32:41` 才应用 `0007_external_cover.sql`。
- `pg_restore --no-owner` 把恢复表归到了 `postgres` 用户。
- 现有脚本没有先在临时库运行迁移，直接启动要求 `0007` schema 的当前二进制。

随后按恢复流程补做了三步：把临时库 `public` schema 下的表和序列所有者改成应用角色，用当前 release 的 `migrate` 补齐迁移，再启动 `3101` 临时服务。结果：

```text
migrations_before=6
applied migration 0007_external_cover.sql
migrations_after=7
restore_health=ok
production_counts=8|9|16|1|7
restored_counts=8|8|16|1|7
restore_cleanup=ok
```

`/health`、首页和最新公开文章页都通过。生产比恢复库多 1 个 revision，是因为备份之后又有一次正常修订；这部分差异本身不是损坏。

这次演练说明两件事：

1. 恢复不是把 dump 还原完就启动当前二进制，必须先处理对象所有权并应用备份之后的迁移。
2. 对持续写入的生产库，不能把“实时行数完全相等”当成长期不变的硬断言。更可靠的做法是记录备份时间、允许备份之后的正常增量，并检查更稳定的恢复不变量。

## 为什么不把运维做成一套平台

当前明确没有上 WAL/PITR、S3、Prometheus/Grafana、完整告警平台和复杂发布编排。

原因不是不知道这些方案，而是以当前故障概率、数据价值和维护精力计算，先用最小控制覆盖最可能的失败：

- 每天一份可恢复的 PostgreSQL dump。
- 新 release 健康检查失败时自动回滚。
- release 清理不放宽部署权限。
- 应用进程由 systemd 限制，生产端口只绑定 loopback。
- 保留清晰的手工审计和恢复入口。

免费外部健康检查仍然值得补上。systemd 能看到进程，Caddy 能看到上游，但只有独立的外网探测才能区分“服务活着”和“域名、TLS、公网链路或 DNS 已经坏了”。

`fail2ban` 暂缓，不是永久否定。等日志里出现持续 SSH 探测，或者服务器暴露面从当前范围继续扩大时，再按实际情况启用和调优。

## AI 原生如何进入部署闭环

MoonBit 是 AI 原生编程语言，官方把自己定义为“为智能体打造的语言与工具链”。在这个部署项目里，AI 原生的价值不是让代理直接操作生产机，而是让它能在同一种语言和同一组可执行入口里完成可验证的本地工作。

例如代理可以读取架构文档，定位 `.mbtx` 脚本，运行检查和打包，根据失败输出修改代码；它不能绕过当前对话授权去部署、改 DNS、改防火墙或迁移生产数据库。生产动作仍然需要人明确批准。

本地 `.mbtx` 门禁把“代理能不能继续做下一步”变成了可重复的问题：

```text
代码是否正确 → 本地 verify/build
产物是否是 Linux → package 的 ELF 检查
发布是否成功 → health check
发布失败 → previous release
数据是否可恢复 → restore drill
```

这比把模型生成的命令直接贴到服务器上可靠得多。AI 可以提高迭代速度，但不能替代权限、回滚和数据恢复。

## 这套方案不适合谁

如果服务需要多台机器、零停机、合规审计或明确的 RPO/RTO，这不是最终架构。单机、单备份和一套 systemd 回滚不能覆盖这些要求。

如果团队无法在本机维护固定的 MoonBit、Zig 和浏览器构建链，把构建完全放到服务器也未必更差。本方案的前提是开发机可重复、产物可校验、发布人理解回滚。

如果网站的内容和图片都只存在这台服务器，单份数据库备份也不够。当前能够接受这个边界，是因为定稿文章源和图片资产在独立仓库，导入后 PostgreSQL 才是站点 canonical。独立文章源降低了全文永久消失的风险，但不能替代数据库恢复，因为修订、会话、发布状态和审计记录仍然只在那份 dump 里。

## 部署事实核对

本文基于 2026-12-11 的站点工程状态和当前文档。工具链为 `moon 0.1.20261207`、`moonc v1.0.0-rc2+ca74ebe6d`、`moonrun 0.1.20261207`。

- MoonBit 官方首页：<https://www.moonbitlang.com/>
- MoonBit `.mbtx` 脚本模式文档：<https://docs.moonbitlang.com/en/latest/toolchain/moon/script-mode.html>
- PostgreSQL 18 `pg_dump` 文档：<https://www.postgresql.org/docs/18/app-pgdump.html>
- systemd 服务执行与沙箱选项：<https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html>
- Caddy 官方文档：<https://caddyserver.com/docs/>

## 当前边界

2C2G 可以运行一个 MoonBit 全栈个人站点，但它要求克制：构建不在服务器做，release 只接收产物，服务只绑定 loopback，部署失败自动回到上一个版本，数据库至少有一份可恢复备份。

这套方案的价值不是“低成本也能上全栈”，而是每个最小控制都有明确的失败对象：

- 本机构建解决服务器资源不足。
- ELF 检查解决错误架构产物。
- release 目录和 symlink 解决发布切换。
- 健康检查解决新进程起不来。
- 专用 prune service 解决权限过宽。
- 原子 dump 和恢复演练解决数据库恢复入口。

超出这些对象的复杂平台，当前还没有足够理由承担。

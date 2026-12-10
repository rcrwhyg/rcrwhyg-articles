# Zig 数组、切片与字符串示例

所有示例基于 Zig 0.17.1。

## 可运行示例

| 文件 | 验证内容 |
| --- | --- |
| `array.zig` | 数组值复制、指针元素和切片元素复制、`*[N]T` |
| `const_qualifiers.zig` | 变量绑定 const、pointee const、只读视图 |
| `pointers.zig` | `*T`、`*[N]T`、`[*]T`、`[]T` 的类型和大小 |
| `slice.zig` | 运行时切片、编译期切片结果 |
| `slice_ptr_drift.zig` | 单独移动 `slice.ptr` 后长度失去同步 |
| `string.zig` | 字符串字面量类型、哨兵、可变副本、Unicode |
| `c_strings.zig` | `[]const u8`、`[:0]const u8`、`[*:0]const u8` |
| `allocation.zig` | `std.ArrayList` 和 owned slice |
| `self_check.zig` | 10 条类型与语义测试 |

运行单个示例：

```bash
zig run array.zig
```

运行自测：

```bash
zig test self_check.zig
```

## 故意失败的示例

`errors/` 下的文件应当编译失败。它们用于验证错误信息和正确写法边界。

`errors/expected-errors.json` 记录每个错误文件必须命中的编译器错误关键词。

```bash
zig build-exe -fno-emit-bin errors/const_position_invalid.zig
```

不要在“全部示例必须通过”的循环里包含这些文件。

## 与文章同步

文章由模板生成，并会重新执行这些示例：

```bash
node ../../../../../scripts/build-article.mjs ..
```

检查生成文章是否最新：

```bash
node ../../../../../scripts/build-article.mjs .. --check
```

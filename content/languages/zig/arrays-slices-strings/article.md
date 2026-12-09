---
title: Zig 数组、切片与字符串：一次把边界看清楚
slug: arrays-slices-strings
date: 2026-12-09
language: zig
level: beginner
tags:
  - arrays
  - slices
  - strings
  - memory
  - unicode
status: draft
---

# Zig 数组、切片与字符串

这篇文章基于 Zig 0.17.1。数组、切片、字符串在 Zig 里经常被一起讲，因为它们都指向“连续内存”，但语义不同。看清这三层关系，很多 API 的设计也会变得自然。

## 一张地图

这三者不是平行体系，而是一条从“编译期确定大小”到“运行时动态长度”的连续谱：

- **数组**：`[N]T`，长度是类型的一部分。
- **切片**：`[]T` 或 `[]const T`，运行时是 `(pointer, length)`。
- **字符串**：没有独立的 `String` 类型，本质上是字节序列，常见形式是 `[]const u8`。

和 C 交互时还会遇到两类指针：

- `[*]T`：知道元素类型，但不知道长度的 many-item pointer。
- `[*:0]T`：以 `0` 结尾的 many-item pointer，常用于 C 字符串。

数组适合编译期长度已知的数据；切片适合跨函数传递连续数据；字符串则应该一直按“字节”和“编码”来理解。

## 数组：长度在类型里

下面这些不是同一个类型：

```zig
const a: [4]u8 = .{ 1, 2, 3, 4 };
const b: [5]u8 = .{ 1, 2, 3, 4, 5 };
const c: [4]u16 = .{ 1, 2, 3, 4 };
```

数组是值类型，赋值时会复制：

```zig
var source = [_]u8{ 1, 2, 3, 4 };
var copied = source;
source[0] = 99;

// copied[0] 仍然是 1。
```

如果要共享同一段内存，要先得到切片或指针：

```zig
const view: []const u8 = source[0..2];
const ptr: *const [4]u8 = &source;
```

完整示例见 `examples/array.zig`：

```bash
zig run examples/array.zig
```

这里有一个小细节：`std.mem.eql` 接收切片，所以比较数组时经常写成：

```zig
std.mem.eql(u8, &bytes, &copy)
```

数组长度是类型的一部分，切片长度是运行时值，这个差别会在 API 调用时体现出来。

## 切片：运行时的 `(pointer, length)`

切片不拥有内存，只是借用某段内存的视图：

```zig
var numbers = [_]u32{ 10, 20, 30, 40, 50 };
const first_two = numbers[0..2];
const rest = numbers[2..];
```

`first_two` 的类型是 `[]u32`，`rest` 的类型也是 `[]u32`。它们都指向 `numbers` 的底层内存，所以修改 `numbers` 里的元素会通过切片看到。

`const` 在切片上有两个位置：

```zig
// 数据不可修改，但 read_only 可以重新指向别处。
var read_only: []const u32 = numbers[0..2];

// mutable 不能重新指向别处，但它指向的数据可以修改。
const mutable: []u32 = numbers[0..2];
```

写函数签名时，如果不需要修改调用方的数据，就写成 `[]const T`。这是 Zig 生态里非常常见的约定。

完整示例见 `examples/slice.zig`：

```bash
zig run examples/slice.zig
```

## 字符串：字节不是字符

Zig 没有内建的 Unicode `String` 类型。字符串就是 `[]const u8`，也就是一段 UTF-8 字节。

```zig
const text = "你好";
```

这里 `text.len` 是字节长度，不是“字符”数量。`"你好"` 是 6 个字节，2 个 Unicode 码点。

如果只是查找、切割、比较字节序列，用 `std.mem`。如果需要按码点处理，用 `std.unicode`。

完整示例见 `examples/string.zig`：

```bash
zig run examples/string.zig
```

示例会展示字节长度和 Unicode 码点数量的区别，以及 `std.mem.startsWith`、`std.mem.tokenizeAny` 的常见用法。

## 哨兵和 C 字符串

C 世界里的字符串通常以 `0` 结尾，Zig 用 `[*:0]const u8` 表示。如果你拿到一个 C 字符串指针，可以先转成 Zig 更喜欢的切片：

```zig
const c_string: [*:0]const u8 = "hello";
const text = std.mem.sliceTo(c_string, 0);
// text 的类型是 [:0]const u8。
```

完整示例见 `examples/c_strings.zig`：

```bash
zig run examples/c_strings.zig
```

可以这样区分：

- `[*:0]const u8`：只有指针，长度需要沿着哨兵一路找。
- `[:0]const u8`：既有长度，也有哨兵信息，更适合在 Zig 里使用。
- `[]const u8`：只有长度，没有哨兵，不能直接传给期待 C 字符串的 API。

如果需要从 `[]const u8` 转成 C 期望的格式，必须明确分配带哨兵的内存；不要假设源数据最后一定有一个 `0`。

## 分配和所有权

切片不会负责释放内存。谁分配，谁释放。

如果需要运行时增长的数据，用 `std.ArrayList`。0.17.1 中 `std.ArrayList` 是 unmanaged 形式，分配器在方法调用时传入：

```zig
var gpa = std.heap.page_allocator;
var list = std.ArrayList(u8).empty;
defer list.deinit(gpa);

try list.appendSlice(gpa, "hello");
try list.appendSlice(gpa, ", zig");
```

`toOwnedSlice` 会把 `ArrayList` 的底层内存交给你，之后由调用者负责释放：

```zig
const owned = try list.toOwnedSlice(gpa);
defer gpa.free(owned);
```

完整示例见 `examples/allocation.zig`：

```bash
zig run examples/allocation.zig
```

这里的 `std.heap.page_allocator` 只是为了让示例简单。真实项目里，分配器通常会从上层显式传下来。

## 什么时候用哪一个

- 编译期长度固定：用数组。
- 只读查看一段数据：用 `[]const T`。
- 需要修改调用方数据：用 `[]T`。
- 需要运行时增长：用 `std.ArrayList`。
- 需要真正拥有一段连续数据：分配后拿 owned slice，并明确负责 `free`。
- 需要和 C 交互：用 `[*:0]const u8` 或 `[:0]u8`，但要确认哨兵语义。

## 常见误区

### 把切片当成新的数组

切片只是视图。取切片不会复制数据，也不会延长原数据的生命周期。如果原数组被释放或重新分配，切片就会变得危险。

### 把 `const` 的位置弄错

`[]const T` 和 `const []T` 是两件事：

- `[]const T`：数据不可修改。
- `const []T`：变量本身不可重新绑定，但数据仍可修改。

### 把字节当字符

字符串不是字符数组，而是 UTF-8 字节序列。按字节切割字符串时，很容易把一个多字节码点切开。需要按 Unicode 语义处理时，使用 `std.unicode`。

### 把旧切片留住

`std.ArrayList` 扩容时可能会重新分配底层内存。之前保存的旧切片不会自动迁移。需要长期使用的数据，先 `toOwnedSlice`，再保存结果。

## API 速查

```zig
std.mem.eql(u8, a, b)
std.mem.startsWith(u8, haystack, needle)
std.mem.endsWith(u8, haystack, needle)
std.mem.indexOf(u8, haystack, needle)
std.mem.trim(u8, slice, " ")
std.mem.tokenizeAny(u8, buffer, ", ")
std.unicode.utf8CountCodepoints(text)
```

这些 API 都围绕 `std.mem`、`std.ascii`、`std.unicode` 展开。记住它们的主战场是“字节”和“编码”，而不是“字符串对象”。

## 推荐阅读

- 本仓库 `examples/` 下的示例都可以直接运行。
- Zig 标准库：`std.mem`、`std.ascii`、`std.unicode`、`std.array_list.zig`。

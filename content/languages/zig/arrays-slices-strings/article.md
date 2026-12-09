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

这篇文章基于 Zig 0.17.1。数组、切片、字符串在 Zig 里常常被一起讲，因为它们都指向同一段连续内存，但语义完全不同。把它们的关系弄清楚后，很多 API 的设计也会变得自然。

## 心智模型

Zig 里三种连续数据结构可以这样理解：

- **数组**：长度是类型的一部分。`[4]u8` 和 `[5]u8` 是两个不同的类型。
- **切片**：运行时长度加数据指针。`[]u8` 是可变切片，`[]const u8` 是不可变切片。
- **字符串**：没有独立的 `String` 类型。字符串就是字节序列，最常见的是 `[]const u8`。

数组适合长度编译期已知的数据；切片适合跨越函数边界传递连续数据；字符串则应该一直按“字节”和“编码”来理解。

## 数组

数组的长度写在类型里。下面这个示例可以先粗略看一下，后面有完整代码。

```zig
const bytes: [4]u8 = .{ 1, 2, 3, 4 };
const grid: [2][3]u8 = .{
    .{ 1, 2, 3 },
    .{ 4, 5, 6 },
};
```

因为长度属于类型，所以 `[4]u8` 不能赋给 `[5]u8`，也不能在运行时随意改变长度。数组是值类型，赋值时会复制。

完整示例见 `examples/array.zig`：

```bash
zig run examples/array.zig
```

它展示几件事：

- 数组的 `len` 是编译期能看到的。
- 二维数组只是元素本身也是数组的数组。
- `std.mem.eql` 可以比较两个数组的内容。
- 哨兵数组 `[N:0]u8` 主要用于 C 交互。

这里有一个小陷阱：`std.mem.eql` 接收的是切片，所以从数组构造切片时常常要显式写成 `std.mem.eql(u8, &bytes, &copy)`。数组长度是类型的一部分，而切片的长度是运行时值。

## 切片

切片是运行时的 `(pointer, length)`。它不拥有内存，只是借用某段内存的视图。

```zig
var numbers = [_]u32{ 10, 20, 30, 40, 50 };
const first_two = numbers[0..2];
const rest = numbers[2..];
```

`first_two` 的类型是 `[]u32`，`rest` 的类型也是 `[]u32`。切片自身只有指针和长度，改变 `numbers` 里的元素会通过切片看到。

`const` 在切片上有两个位置：

- `[]const T`：切片指向的数据不可修改。
- `const []T`：切片变量本身不能重新指向其他数据，但切片内的数据仍可修改。

这两者经常被初学者混淆。写函数签名时，如果不能修改调用方的数据，就写成 `[]const T`。这是 Zig 生态里非常常见的约定。

完整示例见 `examples/slice.zig`：

```bash
zig run examples/slice.zig
```

示例里会展示切片取值、修改、传参，以及 `std.ArrayList` 重新分配后旧切片失效的问题。

## 字符串

Zig 没有内建的 Unicode `String` 类型。字符串就是 `[]const u8`，也就是一段 UTF-8 字节。

```zig
const text = "你好";
```

这里 `text` 的长度按字节计算，不是按“字符”计算。`std.unicode` 可以帮我们按编码处理它。

完整示例见 `examples/string.zig`：

```bash
zig run examples/string.zig
```

示例会展示：

- 字符串字面量和 `[]const u8` 的关系。
- 字节长度和 Unicode 码点数量的区别。
- `std.mem.eql`、`startsWith`、`tokenizeAny` 的常见用法。

## 分配和所有权

切片不会负责释放内存。谁分配，谁释放。这个规则在 Zig 里必须写得很直白。

如果需要运行时增长的数据，用 `std.ArrayList`。0.17.1 中 `std.ArrayList` 是 unmanaged 形式，分配器在方法调用时传入：

```zig
var gpa = std.heap.page_allocator;
var list = std.ArrayList(u8).empty;
defer list.deinit(gpa);

try list.appendSlice(gpa, "hello");
try list.appendSlice(gpa, ", zig");
```

完整示例见 `examples/allocation.zig`：

```bash
zig run examples/allocation.zig
```

它演示从 `ArrayList` 转成 owned slice，再交给调用者负责释放。

## 什么时候用哪一个

- 编译期长度固定：用数组。
- 只读查看一段数据：用 `[]const T`。
- 需要修改调用方数据：用 `[]T`。
- 需要运行时增长：用 `std.ArrayList`。
- 需要真正拥有一段连续数据：分配后拿 owned slice，并明确负责 `free`。
- 需要和 C 交互：用 `[*:0]const u8` 或 `[:0]u8`，但要确认哨兵语义。

## 推荐阅读

- 本仓库 `examples/` 下的 4 个示例都可以直接运行。
- Zig 标准库：`std.mem`、`std.ascii`、`std.unicode`、`std.array_list.zig`。


---
title: Zig 数组、切片与字符串：从 const 到单项指针与多项指针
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
  - pointers
  - const
cover: assets/covers/web-1920x1080.png
cover_social: assets/covers/social-1200x630.png
cover_wechat: assets/covers/wechat-900x383.png
cover_wechat_hd: assets/covers/wechat-1080x460.png
cover_square: assets/covers/square-1080x1080.png
cover_portrait: assets/covers/portrait-1080x1350.png
cover_xiaohongshu: assets/covers/xiaohongshu-1080x1440.png
canonical_url: https://rcrwhyg.com/articles/arrays-slices-strings
status: draft
---

<!-- Generated from article.template.md by scripts/build-article.mjs. -->

# Zig 数组、切片与字符串：从 const 到单项指针与多项指针

> 原文与后续更新：<https://rcrwhyg.com/articles/arrays-slices-strings>

写 Zig 时，很容易在同一个 `*` 上卡住。`*T`、`*[N]T`、`[*]T`、`[]T` 看起来只差几个符号，实际含义完全不同。`const` 放在变量前、星号后或方括号后，也不是同一件事。

这篇基于 Zig 0.17.1。下面出现的完整示例都来自独立文件，运行结果和错误输出由构建脚本实际执行后写入。读者不需要先打开 GitHub 才能理解正文。

代码块前会标明对应文件、运行命令和实际输出。错误示例会标明“错误文件”和 Zig 0.17.1 的真实编译错误。

## 目录

1. 类型地图
2. `const` 的语法位置
3. 数组复制与 `*[N]T`
4. 单项指针与多项指针
5. 切片和 `slice.ptr`
6. 字符串、哨兵和可变副本
7. C 字符串与 owned slice
8. 学完自测
9. 原文、源码与跨平台发布

## 先把类型排开

Zig 官方语言参考把普通指针分成两类：single-item pointer 和 many-item pointer。数组、数组指针和切片围绕这两类指针建立不同视图。

| 写法 | 它表示什么 | 长度 | 常见用途 |
| --- | --- | --- | --- |
| `[N]T` | N 个 T 组成的数组值 | 编译期已知 | 固定大小数据 |
| `*T` | 指向一个 T 的单项指针 | 没有 `.len` | 只访问一个元素 |
| `*[N]T` | 指向一个数组的单项指针 | 有 `.len` | 固定大小缓冲区 |
| `[*]T` | 指向未知数量 T 的多项指针 | 没有 `.len` | 手动维护长度的缓冲区 |
| `[]T` | 指针加运行时长度 | 有 `.len` | 函数参数、连续数据视图 |
| `[:0]T` | 带长度和哨兵的切片 | 有 `.len` | Zig 内部偏好的 C 字符串视图 |
| `[*:0]T` | 带哨兵、没有长度的多项指针 | 没有 `.len` | C 字符串、C 接口 |

最重要的三条规则：

1. 数组是值。赋值时，每个元素按照它自己的类型复制。
2. `*T` 指向一个元素，`[*]T` 指向未知数量元素。
3. 切片是“地址 + 长度”，所以它既能索引，也知道边界。

## `const` 的语法位置

先把两个完全不同的 `const` 分开：

- 变量声明前的 `const`：`const x: T = ...`，表示变量初始化后不能重新绑定。
- 指针或切片类型里的 `const`：`*const T`、`[]const T`，表示通过这个指针或切片不能写它指向的数据。

### 为什么是 `*const [5:0]u8`

字符串字面量 `"hello"` 的类型是：

```zig
*const [5:0]u8
```

这个类型从外到内读：

1. `*`：一个 single-item pointer。
2. `const`：这个指针指向的数据是只读的。
3. `[5:0]u8`：被指向的数据是一个数组，包含 5 个字节和一个值为 0 的哨兵。

所以 `const` 修饰的是整个被指向的数组，不是单独修饰 `u8`。

### 为什么不能写 `*[5:0]const u8`

因为 Zig 的 `const` 在这里不是可以随便贴到任意类型后面的通用限定符。它是指针类型语法的一部分，位置由指针类型决定。

下面这个文件故意写成错误形式：

{{error:examples/errors/const_position_invalid.zig}}

编译器给出的关键错误是：

```text
error: pointer modifier 'const' not allowed on array child type
```

这句话直接说明：`const` 是指针修饰符，不能放到数组的子类型位置。`[5:0]const u8` 不是合法类型。

### `[]const u8` 也不是右结合

`[]const u8` 不是在说“const 从右边结合到 u8”。Zig 的类型构造是前缀形式：

- `[]` 构造切片类型。
- `const` 是这个切片类型的一部分，表示切片的元素只读。
- `u8` 是元素类型。

所以 `[]const u8` 应该读成“元素为 const u8 的切片”。类似的合法写法有：

```zig
*const T
[]const T
[*]const T
[:0]const T
[*:0]const T
```

而 `const` 放在变量名前的含义完全不同：

```zig
var number: u32 = 10;

// 指针变量本身是 const，但它指向的 number 可以改。
const pointer_to_mutable: *u32 = &number;
pointer_to_mutable.* = 20;
```

### 完整验证：四种 const 组合

{{run:examples/const_qualifiers.zig}}

这个例子同时验证了四件事：

- `const pointer_to_mutable: *u32`：指针变量不能重新绑定，但 `*u32` 允许写 `number`。
- `var rebindable_pointer: *const u32`：指针变量可以重新指向别处，但不能通过它写数据。
- `var read_only: []const u8`：切片变量可以重新绑定，元素只读。
- `const writable: []u8`：切片变量不能重新绑定，元素可写。

还有一个容易漏掉的事实：`[]const T` 不会冻结原始拥有者。代码里的 `const_view` 通过只读切片观察 `buffer`，随后 `setFirstMutable` 通过另一个可变切片修改了 `buffer[0]`，`const_view[0]` 也能看到变化。

这说明 `[]const T` 限制的是“通过这个视图写入”，不是“这块内存永远不能变”。

### 反例：通过 `*const` 写入

{{error:examples/errors/read_only_pointer_write.zig}}

错误信息是 `cannot assign to constant`。`pointer` 本身是 `const` 变量，同时它的类型是 `*const u32`，两个条件都禁止写入。

### 反例：重新绑定 const 切片变量

{{error:examples/errors/const_slice_rebind.zig}}

`slice` 的元素类型是 `u8`，所以元素本身可写。但变量声明是 `const slice`，因此不能把 `slice` 重新指向 `buffer[1..]`。

### `const` 不等于 `comptime`

`const` 只说明变量不能重新赋值。它仍然可以保存运行时值：

```zig
fn printLength(text: []const u8) void {
    const length = text.len;
    std.debug.print("{d}\n", .{length});
}
```

`length` 是 `const`，但 `text.len` 可能来自运行时输入。`comptime` 关心值何时可用，`const` 关心变量能否重新绑定。

`@constCast` 可以移除指针类型里的 `const`，但它不会把真正只读的内存变可写。不要把它当成绕过编译器检查的快捷键。

## 数组复制：复制元素值，不是深拷贝

数组赋值会复制每个元素。关键问题是：元素自己的“值”是什么？

- `u32` 元素复制整数。
- `*T` 元素复制地址，指向的内存仍然共享。
- `[]T` 元素复制切片头，也就是指针和长度，底层字节仍然共享。
- 结构体元素按字段逐个复制。

数组长度也是类型的一部分。`[4]u8` 不能赋给 `[5]u8`：

{{error:examples/errors/array_length_mismatch.zig}}

错误信息直接指出目标长度是 5，源长度是 4。数组不会因为目标变量更长就自动补齐。

完整示例：

{{run:examples/array.zig}}

这个例子里有两个复制实验。

第一个实验复制 `[4]u8`：

```zig
var source = [_]u8{ 1, 2, 3, 4 };
const copied = source;
source[0] = 99;
```

输出里的 `source[0] = 99, copied[0] = 1` 证明数组元素被独立复制。

第二个实验复制 `[2]Cell`，其中 `Cell` 含有一个 `u32` 和一个 `[]u8`：

```zig
const Cell = struct {
    id: u32,
    view: []u8,
};
```

复制数组后：

```zig
copied_cells[0].id = 99;
copied_cells[0].view[0] = 'A';
```

输出显示 `source_cells[0].id` 仍然是 1，但 `buffer[0]` 从 `'a'` 变成 `'A'`。

原因是 `id` 是普通整数，复制后互不影响；`view` 是切片，数组复制只复制切片头，`view.ptr` 仍然指向同一块 `buffer`。所以数组复制是逐元素值复制，不是递归深拷贝。

### 为什么 `&source` 是 `*[4]u8`

示例打印：

```text
array pointer type = *[4]u8
whole pointer type = *[4]u8, len = 4
runtime slice type = []u8, len = 3
```

`&source` 的类型是 `*[4]u8`，因为 `source` 本身是一个数组对象。对数组取地址，得到“指向一个数组的 single-item pointer”。

`source[0..source.len]` 也是 `*[4]u8`。原因是这里的起点和终点都在编译期已知：

- 起点是 0。
- 终点是 `source.len`，它来自数组类型 `[4]u8`。
- 结果范围固定，编译器可以用 `*[4]u8` 表示，不需要运行时长度。

这不是切片。切片类型 `[]u8` 的长度是运行时值。`*[4]u8` 可以隐式转换成 `[]u8`，但“推断出来的原始类型”仍然是 `*[4]u8`。

把起点换成运行时变量后：

```zig
var start: usize = 1;
_ = &start;
const runtime_slice = source[start..];
```

结果才是 `[]u8`。因为编译器不能在类型里写死长度 3，只能保存运行时指针和长度。

## 单项指针与多项指针

完整示例：

{{run:examples/pointers.zig}}

这个示例同时展示了：

- `&numbers[1]` 得到 `*u32`，指向一个元素。
- `&numbers` 得到 `*[4]u32`，指向整个数组。
- `*[4]u32` 可以转换成 `[]u32`，也可以转换成 `[*]u32`。
- `slice.ptr` 的类型是 `[*]u32`。
- `*u32`、`*[4]u32`、`[*]u32` 都是一个地址，`[]u32` 是地址加长度。

`*T` 只能解引用一个元素，不能像数组一样用 `pointer[0]` 索引：

{{error:examples/errors/single_pointer_index.zig}}

错误是 `type '*u32' does not support indexing`。需要访问多个元素时，类型应该写成数组指针、切片或多项指针。

### 为什么 `*[N]T` 不是 many-item pointer

`*[N]T` 是一个 single-item pointer。它指向的那一个“单项”是数组 `[N]T`。

```zig
var buffer: [4]u8 = .{ 1, 2, 3, 4 };
const array_pointer: *[4]u8 = &buffer;
```

因为被指向对象本身带有长度，所以 `array_pointer.len` 合法。

`[*]T` 指向未知数量元素，没有 `.len`。这也是为什么 `sumMany` 必须额外接收 `count`：

```zig
fn sumMany(values: [*]const u32, count: usize) u32
```

函数知道第一项在哪里，但不知道结束位置。长度检查责任由调用者和实现共同承担。

如果直接访问 `many.len`，编译器会拒绝：

{{error:examples/errors/many_pointer_len.zig}}

错误是 `type '[*]u8' does not support field access`。长度不是多项指针的一部分，必须由调用者单独保存。

如果长度已知，优先传 `[]const T`。切片知道边界，在启用运行时安全检查的构建模式下会检查索引。

### 指针大小

输出里的：

```text
sizes: *u32=8, *[4]u32=8, [*]u32=8, []u32=16
```

来自当前 64 位目标。三个普通指针都存一个地址；切片存地址和长度，所以是两个字。

这里不背 8 和 16。更可靠的结论是：

```zig
@sizeOf(*T) == @sizeOf(usize)
@sizeOf(*[N]T) == @sizeOf(usize)
@sizeOf([*]T) == @sizeOf(usize)
@sizeOf([]T) == 2 * @sizeOf(usize)
```

### 常见隐式转换

可以自动发生：

- `*T` 转 `*const T`
- `*[N]T` 转 `[]T`
- `*[N]T` 转 `[*]T`
- `[]T` 转 `[]const T`
- `[:0]T` 转 `[*:0]T`

反方向通常不会自动成立。去掉 `const` 需要 `@constCast`；多项指针变切片需要提供长度；指针类型转换需要明确检查或 `@ptrCast`。

## 切片：指针加长度

完整示例：

{{run:examples/slice.zig}}

示例里的：

```zig
var start: usize = 1;
_ = &start;
const runtime_slice = numbers[start..];
```

得到 `[]u32`。`whole_pointer` 则是 `*[5]u32`，原因和上一节一样：起点、终点都在编译期已知。

`writable[0] = 99` 修改的是 `numbers[1]`。切片本身不拥有内存，它只保存 `numbers` 的地址和长度。

### 单独移动 `slice.ptr` 会破坏不变量

切片必须同时维护地址和长度。下面这个例子故意只移动 `ptr`：

{{run:examples/slice_ptr_drift.zig}}

输出显示长度仍然是 4，但指针已经向后移动了一个元素，实际只剩 3 个有效元素。这种状态没有立即崩溃，却已经自相矛盾。

正确做法是重新切片：

```zig
const tail = slice[1..];
```

这样 `ptr` 和 `len` 会一起更新。

## 字符串：从字面量到可变副本

完整示例：

{{run:examples/string.zig}}

输出里的第一行：

```text
literal type = *const [5:0]u8
```

再次说明字符串字面量不是 `[]const u8` 本身。`[]const u8` 是它经常被转换成的切片视图。

`.len` 是 5，而 `@sizeOf(@TypeOf(literal.*))` 是 6。`.len` 不包含哨兵，但哨兵确实占一个字节。

### `var text = "hello"` 只能重新绑定

示例里的：

```zig
var reassignable = "hello";
reassignable = "world";
```

可以运行。输出是：

```text
reassignable literal = world, type = *const [5:0]u8
```

`var` 让变量可以指向另一个字符串字面量，但类型仍然是 `*const [5:0]u8`。指针指向的数据仍然只读。

这里的“另一个”必须长度相同，因为变量类型里已经写死了 5：

{{error:examples/errors/literal_rebind_different_length.zig}}

如果想让变量在不同长度之间切换，需要显式声明成切片 `[]const u8`。示例里的 `slice_view` 先指向 `"hello"`，再指向 `"hi"`，类型仍然是 `[]const u8`，长度变成运行时值。

### 反例：修改字符串字面量的字节

{{error:examples/errors/string_literal_mutation.zig}}

错误是：

```text
error: cannot assign to constant
```

这不是运行时才发现的限制。字符串字面量在程序里是只读数据，类型 `*const` 在编译期就禁止写入。

如果强行用不安全的类型转换绕过 `const`，程序可能写入只读内存并崩溃，或者触发未定义行为。不要这样做。

### 反例：把字符串字面量赋给 `[]u8`

{{error:examples/errors/string_literal_to_mutable_slice.zig}}

错误信息是：

```text
error: expected type '[]u8', found '*const [5:0]u8'
note: cast discards const qualifier
```

`[]u8` 要求可写，字符串字面量是只读的，所以隐式转换必须失败。

### 需要可写副本时先复制

```zig
var buffer: [5]u8 = "hello".*;
const writable: []u8 = &buffer;
writable[0] = 'H';
```

`"hello".*` 解引用字符串字面量，得到数组值。把它复制到 `var buffer` 后，你拥有了一份可变数组。

### `[]const u8` 不保证合法 UTF-8

`[]const u8` 只表示一串只读字节，不保证它是合法 UTF-8。字符串字面量里的非 ASCII 文本通常按 UTF-8 编码，但 Zig 也允许 `\xNN` 写入任意字节。

需要验证编码时使用 `std.unicode.utf8ValidateSlice`；需要按码点计数时使用 `std.unicode.utf8CountCodepoints`。

## C 字符串与哨兵

完整示例：

{{run:examples/c_strings.zig}}

三种类型的关键区别：

| 类型 | 有长度 | 有哨兵 | 说明 |
| --- | --- | --- | --- |
| `[]const u8` | 有 | 不保证 | 普通字节切片 |
| `[:0]const u8` | 有 | 有 | 带哨兵的切片 |
| `[*:0]const u8` | 没有 | 有 | C 字符串指针 |

`std.mem.sliceTo` 和 `std.mem.span` 会扫描哨兵，得到 `[:0]const u8`。

如果你只有 `[]const u8`，而 C 接口要求哨兵结尾，必须显式复制并追加 0，例如使用 `Allocator.allocSentinel` 或 `std.fmt.allocPrintSentinel`。不要假设原切片后面恰好有 0。

## 需要拥有可变字节时

切片不拥有内存，也没有 capacity。需要运行时增长时使用 `std.ArrayList`：

{{run:examples/allocation.zig}}

0.17.1 的 `std.ArrayList` 是 unmanaged 形式，分配器在方法调用时传入。`toOwnedSlice` 返回调用者拥有的切片，调用者必须负责释放。

## 学完自测

完整自测文件：

{{test:examples/self_check.zig}}

先自己回答，再看答案：

1. `"hello"` 的类型是什么？
   答：`*const [5:0]u8`。
2. `"hello".*` 的类型是什么？
   答：`[5:0]u8`。
3. `const p: *u8` 能不能修改 `p.*`？
   答：能。`const` 修饰变量绑定，`*u8` 仍然允许写数据。
4. `var p: *const u8` 能不能重新指向别的地址？
   答：能。`var` 允许重新绑定，但不能通过 `*const u8` 写数据。
5. `[]const u8` 能不能看到原始可变数组后来发生的修改？
   答：能。它限制当前视图写入，不冻结原始拥有者。
6. `*[N]T` 和 `[*]T` 哪一个有 `.len`？
   答：`*[N]T`。
7. `slice.ptr` 的类型是什么？
   答：`[*]T`。
8. 为什么编译期边界的 `array[0..array.len]` 可能是 `*[N]T`？
   答：长度在编译期已知，可以用指向固定长度数组的指针表示。
9. 为什么字符串字面量不能直接赋给 `[]u8`？
   答：字面量底层只读，转换会丢弃 `const`。
10. `[]const u8` 和 `[:0]const u8` 的关键区别是什么？
    答：后者保证 `slice[slice.len]` 是哨兵值 0。

## 原文、源码与跨平台发布

网站是公开原文，仓库可以继续保持私有。读者理解这篇文章不需要访问 GitHub，因为所有示例、输出和错误都已经内联在正文里。

网站发布器应根据 `public_url + /articles/ + slug` 自动生成 canonical URL。本文的公开地址是：

<https://rcrwhyg.com/articles/arrays-slices-strings>

公众号、小红书和其他平台使用派生版本时，应保留同一个原文链接，并说明“以网站版本为准”。网站已有的导出流程会生成 `canonical_url`，后续应在导出页面或文末把它显示出来。

如果以后把源码仓库公开，可以在网站增加“查看可运行源码”链接。但这不是理解文章的前提，也不应该成为唯一代码来源。

## 参考资料与学习顺序

先读官方 LangRef 的类型定义，再运行本仓库示例，最后用 Ziglings 做练习：

- Zig 0.17.1 LangRef，*Assignment*：解释 `const` 作用于直接寻址的字节，并指出指针有自己的 const 属性。
  <https://ziglang.org/documentation/0.17.1/#Assignment>
- Zig 0.17.1 LangRef，*Pointers*：定义 single-item pointer、many-item pointer、数组指针，并说明切片、指针算术和边界检查。
  <https://ziglang.org/documentation/0.17.1/#Pointers>
- Zig 0.17.1 LangRef，*Slices*：定义切片是 pointer 加 length，并解释运行时长度、边界检查和编译期切片。
  <https://ziglang.org/documentation/0.17.1/#Slices>
- Zig 0.17.1 LangRef，*String Literals and Unicode Code Point Literals*：说明字符串字面量是指向 null-terminated byte array 的 constant single-item pointer。
  <https://ziglang.org/documentation/0.17.1/#String-Literals-and-Unicode-Code-Point-Literals>
- Zig 0.17.1 LangRef，*Type Coercion: Slices, Arrays and Pointers*：列出 `*[N]T` 到 `[]T`、`[*]T` 等转换。
  <https://ziglang.org/documentation/0.17.1/#Type-Coercion-Slices-Arrays-and-Pointers>
- Zig Guide，*Pointers*、*Many-item Pointers*、*Slices*、*Sentinel Termination*：用对照表和练习解释单项指针与多项指针。页面在访问时标注 Zig 0.15.2，本文已在 0.17.1 上重新验证相关结论。
  <https://zig.guide/language-basics/pointers/>
  <https://zig.guide/language-basics/many-item-pointers/>
  <https://zig.guide/language-basics/slices/>
  <https://zig.guide/language-basics/sentinel-termination/>
- Huy, *Zig / Strings in 5 minutes*：用简短例子说明字符串字面量类型、`.len`、解引用复制和 `std.mem` 的用法。文章较早，本文已按 0.17.1 重写代码。
  <https://www.huy.rocks/everyday/01-04-2022-zig-strings-in-5-minutes>
- Michael Lynch, *Using Zig to Call C Code: Strings*：详细解释 C 字符串、哨兵和 Zig 视图的关系。文中使用的 `@cImport` 在 0.17.1 已移除，因此这里只参考字符串模型，不照搬 C 导入代码。
  <https://mtlynch.io/notes/zig-strings-call-c-code/>
- Ziglings：通过修复小型 Zig 程序练习语言基础。
  <https://github.com/ratfactor/ziglings>
- `zouyee/zig-learning`：持续维护的 Zig 学习资源索引。
  <https://github.com/zouyee/zig-learning>

> 本文原文：<https://rcrwhyg.com/articles/arrays-slices-strings>

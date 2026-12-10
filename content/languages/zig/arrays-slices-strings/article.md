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
examples_url: https://rcrwhyg.com/articles/arrays-slices-strings/examples
examples_manifest: examples/manifest.json
status: draft
---

# Zig 数组、切片与字符串：从 const 到单项指针与多项指针

写 Zig 时，很容易在同一个 `*` 上卡住。`*T`、`*[N]T`、`[*]T`、`[]T` 看起来只差几个符号，实际含义完全不同。`const` 放在变量前和放在星号后，也不是同一件事。

这篇基于 Zig 0.17.1。我们先把类型排开，再用可运行例子逐条验证。重点有三块：

- `const` 到底修饰变量、数据，还是指针。
- single-item pointer 和 many-item pointer 的区别。
- 字符串字面量为什么是 `*const [N:0]u8`，以及它如何变成 `[]const u8`。

## 先把类型排开

Zig 官方语言参考把指针分成两类：single-item pointer 和 many-item pointer。数组、数组指针和切片可以看作围绕这两类指针建立的不同视图。

| 写法 | 它表示什么 | 长度 | 常见用途 |
| --- | --- | --- | --- |
| `[N]T` | N 个 T 组成的数组值 | 编译期已知 | 固定大小数据 |
| `*T` | 指向一个 T 的单项指针 | 没有 `.len` | 只访问一个元素 |
| `*[N]T` | 指向一个数组的单项指针 | 有 `.len` | 固定大小缓冲区 |
| `[*]T` | 指向未知数量 T 的多项指针 | 没有 `.len` | 手动维护长度的缓冲区 |
| `[]T` | 指针加运行时长度 | 有 `.len` | 函数参数、连续数据视图 |
| `[:0]T` | 带长度和哨兵的切片 | 有 `.len` | Zig 内部偏好的 C 字符串视图 |
| `[*:0]T` | 带哨兵、没有长度的多项指针 | 没有 `.len` | C 字符串、C 接口 |

先把最重要的三句话记住：

1. 数组是值，赋值会复制元素。
2. 指针是地址，`*T` 指向一个元素，`[*]T` 指向未知数量元素。
3. 切片是“地址 + 长度”，所以它既能索引，也知道边界。

接下来逐个拆开。

## `const` 修饰的是哪一层

Zig LangRef 对 `const` 的说法很短，但很关键：

> `const` 作用于标识符直接指向的所有字节。指针有自己的 const 属性。

这句话拆成两层：

- 对普通变量，`const x` 表示初始化后不能重新赋值。
- 对指针和切片，数据是否可变，还要看类型里的 `const` 放在哪里。

### 变量绑定和数据权限是两回事

先看单元素指针：

```zig
var number: u32 = 10;
var other: u32 = 30;

// 指针绑定不能改，但指向的数据可以改。
const pointer_to_mutable: *u32 = &number;
pointer_to_mutable.* = 20;

// 指针绑定可以改，但不能通过它修改数据。
var pointer_to_const: *const u32 = &number;
pointer_to_const = &other;
```

`const pointer_to_mutable` 里的 `const` 修饰变量名。变量本身不能指向别处，但 `*u32` 仍然允许修改 `number`。

`*const u32` 里的 `const` 修饰被指向的数据。通过这个指针只能读，不能写。

可以把两个维度排成一张表：

| | 数据可改 | 数据不可改 |
| --- | --- | --- |
| **变量可重新绑定** | `var p: *T` | `var p: *const T` |
| **变量不可重新绑定** | `const p: *T` | `const p: *const T` |

切片也是同样的逻辑：

| 写法 | 切片变量能否重新指向别处 | 能否通过它修改元素 |
| --- | --- | --- |
| `var slice: []T` | 可以 | 可以 |
| `const slice: []T` | 不可以 | 可以 |
| `var slice: []const T` | 可以 | 不可以 |
| `const slice: []const T` | 不可以 | 不可以 |

这里最容易误判的一点是：`[]const T` 只限制“通过这个切片写入”，并不会冻结原始拥有者。

```zig
var buffer: [5]u8 = "hello".*;
const view: []const u8 = buffer[0..];

buffer[0] = 'H';
// view[0] 现在也是 'H'
```

`view` 不能写，但 `buffer` 仍然是可变数组。`view` 只是以只读权限观察同一块内存。

### `const` 不等于 `comptime`

这是另一个常见误解。`const` 只表示变量初始化后不能重新赋值，值仍然可以是运行时才知道的。

```zig
fn printLength(text: []const u8) void {
    const length = text.len;
    std.debug.print("{d}\n", .{length});
}
```

`length` 是 `const`，但它不一定在编译期已知。`comptime` 关心的是值何时可用，`const` 关心的是变量能不能重新赋值。

### 不要把 `@constCast` 当快捷键

Zig 提供 `@constCast`，可以移除指针上的 `const` 限定。但它不会让原本只读的内存突然变得可写。只有在底层内存确实可变、只是当前视图被标成只读时，才可能安全使用。普通业务代码里不需要它。

完整示例见[配套代码页中的 `const_qualifiers.zig`](https://rcrwhyg.com/articles/arrays-slices-strings/examples#const-qualifiers)。

## 数组：长度在类型里

数组的长度属于类型。`[4]u8` 和 `[5]u8` 是两个不同的类型。

数组也是值类型。把一个数组赋给另一个变量，会复制元素：

```zig
var source = [_]u8{ 1, 2, 3, 4 };
const copied = source;

source[0] = 99;
// copied[0] 仍然是 1
```

想共享同一块内存，就要拿指针或切片：

```zig
var source = [_]u8{ 1, 2, 3, 4 };

const array_pointer = &source;                  // *[4]u8
const whole_pointer = source[0..source.len];   // *[4]u8
```

这里的结果值得单独说明。`&source` 不是 `[*]u8`，而是 `*[4]u8`：

- 它是一个单项指针。
- 它指向的那个“单项”是一个包含 4 个元素的数组。
- 因为数组长度在类型里，所以 `array_pointer.len` 是合法的。

如果切片的起止位置有运行时值，结果就会变成真正的切片：

```zig
var start: usize = 1;
_ = &start;
const tail = source[start..]; // []u8
```

这里的 `_ = &start` 只是为了保留“运行时长度”这个条件。真实代码里，`start` 通常来自函数参数、解析结果或用户输入。

同样一段数据，换一个边界来源，类型就变了。这也是 Zig 切片最容易被低估的地方。

完整示例见[配套代码页中的 `array.zig`](https://rcrwhyg.com/articles/arrays-slices-strings/examples#array)。

它会把 `[4]u8`、`*[4]u8` 和 `[]u8` 的类型与实际长度打印出来。

## 单项指针和多项指针

Zig 只有两类普通指针：

- `*T`：single-item pointer，指向恰好一个 T。
- `[*]T`：many-item pointer，指向未知数量的 T。

两者的能力不同：

| 能力 | `*T` | `*[N]T` | `[*]T` |
| --- | --- | --- | --- |
| 解引用 `ptr.*` | 可以 | 不用于取单个元素 | 不可以 |
| 索引 `ptr[i]` | 不可以 | 可以 | 可以 |
| `.len` | 没有 | 有，编译期已知 | 没有 |
| 指针加减 | 不可以直接加整数 | 不可以直接加整数 | 可以，按元素大小移动 |
| 切片 | 可以转成长度为 1 的数组指针 | 可以 | 可以 |
| 常见含义 | 一个元素 | 一个数组 | 未知长度缓冲区 |

### `*T`：只承诺一个元素

```zig
var number: u32 = 10;
const pointer: *u32 = &number;

pointer.* += 1;
```

`*T` 不支持正常的多项索引和指针加减。编译器只承诺这里有一个 T。

普通 Zig 指针也不能是 null。需要“可能为空”的指针时，用 `?*T` 或 `?[*]T`。这和 C 指针的空值语义不同，`[*c]T` 只在翻译 C 代码时使用，日常 Zig 代码里应当避开。

### `*[N]T`：指向一个数组的单项指针

`*[N]T` 很容易被误认为“指向 N 个元素的 many-item pointer”。它的准确含义是“指向一个数组对象的 single-item pointer”。

```zig
var buffer: [4]u8 = .{ 1, 2, 3, 4 };
const array_pointer: *[4]u8 = &buffer;

const length = array_pointer.len; // 4
const first = array_pointer[0];   // 1
```

因为单个元素就是整个 `[4]u8` 数组，所以它带有数组长度。

`*[N]T` 可以隐式转换成两种更有用的类型：

```zig
const buffer: [4]u8 = .{ 1, 2, 3, 4 };
const array_pointer: *const [4]u8 = &buffer;

const slice: []const u8 = array_pointer;
const many: [*]const u8 = array_pointer;
```

转到切片时，数组长度变成切片长度。转到多项指针时，长度信息就丢了。

常见隐式转换可以先记成四条：

- `*T` 可以转成 `*const T`。
- `*[N]T` 可以转成 `[]T`，也可以转成 `[*]T`。
- `[]T` 可以转成 `[]const T`。
- `[:0]T` 可以转成 `[*:0]T`。

反方向通常不会自动成立。去掉 `const` 需要 `@constCast`，把多项指针变成切片需要提供有效长度，把普通指针变成数组指针也应该通过切片语法或显式检查完成。

### `[*]T`：地址有了，长度得自己带

`[*]T` 能索引，也能做指针加减：

```zig
var buffer = [_]u8{ 10, 20, 30, 40 };
var many: [*]u8 = &buffer;

many[0] += 1;
many += 2;
// many[0] 现在是 30
```

问题是编译器不知道 `many` 后面到底有几个元素。索引、偏移和切片都需要你自己保证范围正确。

```zig
fn sumMany(values: [*]const u32, count: usize) u32 {
    var total: u32 = 0;
    var index: usize = 0;
    while (index < count) : (index += 1) {
        total += values[index];
    }
    return total;
}
```

这里的 `count` 不是装饰。`[*]const u32` 只告诉函数“第一项在哪里”，没有告诉它“到哪里结束”。

### 切片是更安全的默认选择

同样一段数据，如果长度已知，优先传切片：

```zig
fn sumSlice(values: []const u32) u32 {
    var total: u32 = 0;
    for (values) |value| {
        total += value;
    }
    return total;
}
```

在启用运行时安全检查的构建模式下，切片索引会检查长度，`[*]T` 不会知道边界。Zig LangRef 也明确把边界检查列为优先使用切片的原因之一。

### 指针大小和切片大小

在常见目标上：

- `*T`、`*[N]T`、`[*]T` 都只有一个地址，大小是 `@sizeOf(usize)`。
- `[]T` 是 fat pointer，通常包含地址和长度，大小是 `2 * @sizeOf(usize)`。

这不是语言强制写死的字节数，而是这些类型在当前目标上的实际布局。用 `@sizeOf` 查看比背数字可靠。

完整示例见[配套代码页中的 `pointers.zig`](https://rcrwhyg.com/articles/arrays-slices-strings/examples#pointers)。

它会打印四种类型的名字、大小和值，并展示 `*[4]u32` 如何转换成 `[*]u32` 与 `[]u32`。

## 切片：指针加长度

切片可以理解为 `(pointer, length)`：

- `slice.ptr` 的类型是 `[*]T`。
- `&slice[0]` 的类型是 `*T`。
- `slice.len` 是运行时长度。

```zig
var numbers = [_]u32{ 10, 20, 30, 40, 50 };

var start: usize = 1;
_ = &start;
const slice = numbers[start..]; // []u32
```

切片不拥有内存。它只是借用了 `numbers` 的底层存储。`slice` 离开作用域不会释放任何东西，`numbers` 被释放或重新分配后，旧切片也会失效。

### 编译期边界和运行时边界

这是 Zig 切片里很值得动手验证的细节：

```zig
var numbers = [_]u32{ 10, 20, 30, 40 };

const whole = numbers[0..numbers.len]; // *[4]u32

var start: usize = 1;
_ = &start;
const tail = numbers[start..];         // []u32
```

当起止位置都在编译期已知时，结果可以是指向数组的单项指针 `*[N]T`。当边界里有运行时值时，结果才是 `[]T`。

完整示例见[配套代码页中的 `slice.zig`](https://rcrwhyg.com/articles/arrays-slices-strings/examples#slice)。

### 不要直接移动 `slice.ptr`

切片的指针和长度必须一起变化。单独改 `slice.ptr` 会让切片进入自相矛盾的状态：

```zig
slice.ptr += 1;
// len 没有跟着减 1，切片现在既偏移了，又保留了旧长度
```

Zig LangRef 明确提醒过这一点。需要移动视图时，重新切片：

```zig
const tail = slice[1..];
```

## 字符串：从右往左读 `*const [N:0]u8`

Zig 没有内建的 `String` 类型。字符串字面量 `"hello"` 的实际类型是：

```zig
*const [5:0]u8
```

从右往左读：

1. `u8`：元素是一个字节。
2. `[5:0]`：5 个元素，后面还有一个值为 0 的哨兵。
3. `*const`：指向这个常量数组的单项指针。

所以 `.len` 是 5，不是 6：

```zig
const literal = "hello";

literal.len == 5;
literal[literal.len] == 0;
@sizeOf(@TypeOf(literal.*)) == 6;
```

`.len` 不把哨兵算进去，但哨兵确实占一个字节。`literal[literal.len]` 能读到它，因为类型明确带了 `:0`。

### 字面量可以用，但不能直接改

```zig
const text = "hello";
// text[0] = 'H'; // 编译错误：不能通过这个指针修改数据
```

这里即使把变量写成 `var text = "hello"`，类型仍然是 `*const [5:0]u8`。`var` 只允许 `text` 重新指向另一个字符串字面量，不允许修改字面量的字节。

需要可修改副本时，先解引用得到数组，再复制到可变存储：

```zig
var buffer: [5]u8 = "hello".*;
const writable: []u8 = &buffer;

writable[0] = 'H';
```

`"hello".*` 把单项指针指向的数组取出来。赋给 `var buffer` 后，你拥有的是一份可变数组。

### 三种常见字符串视图

| 类型 | 有长度 | 有哨兵 | 说明 |
| --- | --- | --- | --- |
| `[]const u8` | 有 | 不保证 | Zig 里最常见的字符串参数类型 |
| `[:0]const u8` | 有 | 有 | 知道长度，也能直接当 C 字符串使用 |
| `[*:0]const u8` | 没有 | 有 | C 字符串指针，需要扫描到 0 才知道长度 |

字符串字面量可以隐式转换成这三种类型：

```zig
const plain: []const u8 = "hello";
const sentinel_slice: [:0]const u8 = "hello";
const c_pointer: [*:0]const u8 = "hello";
```

但字符串字面量不能转换成 `[]u8`。原因是字面量底层是只读数据，`[]u8` 要求可写。

### `[]const u8` 不保证合法 UTF-8

字符串常用 `[]const u8` 表示，但这个类型只保证“一串字节”，并不保证每个字节序列都是合法 UTF-8。

源文件里的非 ASCII 字符串字面量会按 UTF-8 编码写入，但 Zig 仍允许用 `\xNN` 表示任意字节。需要验证编码时，用 `std.unicode.utf8ValidateSlice` 或相关 API。

```zig
const text: []const u8 = "你好";
const codepoint_count = try std.unicode.utf8CountCodepoints(text);

text.len == 6;
codepoint_count == 2;
```

按字节索引会得到单个 `u8`，不一定会得到一个完整字符。

完整示例见[配套代码页中的 `string.zig`](https://rcrwhyg.com/articles/arrays-slices-strings/examples#string)。

它会打印字面量、切片和哨兵切片的真实类型，并演示字节长度与 Unicode 码点数量的区别。

## C 字符串和哨兵

C 字符串依靠结尾的 `0` 判断长度。Zig 用 `[*:0]const u8` 表示这种指针：

```zig
const c_string: [*:0]const u8 = "hello";

const text = std.mem.sliceTo(c_string, 0); // [:0]const u8
const span = std.mem.span(c_string);       // [:0]const u8
```

`std.mem.sliceTo` 和 `std.mem.span` 会扫描哨兵，得到带长度的切片。拿到 `[:0]const u8` 后，Zig 里的多数操作会比直接传 `[*:0]const u8` 更安全。

需要区分：

- `[]const u8` 不保证结尾有 `0`，不能直接传给期待 C 字符串的接口。
- `[:0]const u8` 有长度，也有哨兵。
- `[*:0]const u8` 有哨兵，没有长度。

如果你手里只有 `[]const u8`，而 C 接口要求哨兵结尾，就必须显式复制并追加 `0`，例如使用 `Allocator.allocSentinel` 或 `std.fmt.allocPrintSentinel`。不要假设原切片后面恰好有一个零字节。

完整示例见[配套代码页中的 `c_strings.zig`](https://rcrwhyg.com/articles/arrays-slices-strings/examples#c-strings)。

## 常见错误

### 把 `const` 的位置看反

`*const T` 是“指向 const T 的指针”，不是“const 指针指向 T”。  
`const p: *T` 才是“指针变量本身是 const，但可以修改 T”。

### 以为 `[]const T` 冻结了原始数据

原始拥有者仍然可以修改。`[]const T` 只是当前视图不能写。

### 把 `*[N]T` 当成 `[*]T`

`*[N]T` 是一个单项指针，指向一个数组对象，所以有 `.len`。`[*]T` 是多项指针，没有 `.len`。

### 把 `[]T` 当成可扩容缓冲区

切片没有 capacity，也不会扩容。需要 append 和扩容时，用 `std.ArrayList`。

### 直接移动 `slice.ptr`

切片的地址和长度是一个整体。需要偏移视图时，重新切片，不要单独改 `ptr`。

### 用 `[*]T` 传长度不明的数据

如果长度已知，传 `[]T` 或 `[]const T`。使用 `[*]T` 时，长度检查责任落在调用者和实现身上。

## 学完自测

配套代码页提供 `self_check.zig` 和运行命令：[打开自测](https://rcrwhyg.com/articles/arrays-slices-strings/examples#self-check)。

然后不看代码回答下面几题：

1. `"hello"` 的类型是什么？
2. `"hello".*` 的类型是什么？
3. `const p: *u8` 能不能修改 `p.*`？
4. `var p: *const u8` 能不能重新指向别的地址？
5. `[]const u8` 能不能看到原始可变数组后来发生的修改？
6. `*[N]T` 和 `[*]T` 哪一个有 `.len`？
7. `slice.ptr` 的类型是什么？
8. 为什么编译期边界的 `array[0..array.len]` 可能是 `*[N]T`？
9. 为什么字符串字面量不能直接赋给 `[]u8`？
10. `[]const u8` 和 `[:0]const u8` 的关键区别是什么？

如果你能连续答对，这篇文章的核心就掌握了。

## 完整示例

可运行示例、自测文件和故意失败的例子都放在本站配套代码页：

<https://rcrwhyg.com/articles/arrays-slices-strings/examples>

代码页可以提供单个文件查看、复制、下载和完整 ZIP。源码仓库继续保持私有，不影响读者使用。

## 参考资料与学习顺序

先读官方 LangRef 的类型定义，再跑本仓库示例，最后用 Ziglings 做练习：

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

这里的顺序比“收藏更多链接”重要：先把官方类型定义读通，再用配套代码页验证，最后去 Ziglings 做题。每遇到一个指针类型，都问自己三件事：它指向几个元素、长度从哪里来、能不能通过它写数据。


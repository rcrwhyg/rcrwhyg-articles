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

Zig 官方语言参考把普通指针分成两类：`single-item pointer` 和 `many-item pointer`。数组、数组指针和切片围绕这两类指针建立不同视图。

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

1. `*`：一个 `single-item pointer`。
2. `const`：这个指针指向的数据是只读的。
3. `[5:0]u8`：被指向的数据是一个数组，包含 5 个字节和一个值为 0 的哨兵。

所以 `const` 修饰的是整个被指向的数组，不是单独修饰 `u8`。

### 为什么不能写 `*[5:0]const u8`

因为 Zig 的 `const` 在这里不是可以随便贴到任意类型后面的通用限定符。它是指针类型语法的一部分，位置由指针类型决定。

下面这个文件故意写成错误形式：

**错误文件：** `examples/errors/const_position_invalid.zig`

```zig
const invalid: *[5:0]const u8 = "hello";

pub fn main() void {
    _ = invalid;
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/const_position_invalid.zig
```

**实际错误：**

```text
examples/errors/const_position_invalid.zig:1:22: error: pointer modifier 'const' not allowed on array child type
const invalid: *[5:0]const u8 = "hello";
                     ^~~~~
```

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

**文件：** `examples/const_qualifiers.zig`

```zig
const std = @import("std");

fn setFirstMutable(items: []u8) void {
    items[0] = 'H';
}

fn firstReadOnly(items: []const u8) u8 {
    return items[0];
}

pub fn main() void {
    var number: u32 = 10;
    const pointer_to_mutable: *u32 = &number;
    pointer_to_mutable.* = 20;

    const pointer_to_const: *const u32 = &number;

    var other_number: u32 = 30;
    var rebindable_pointer: *const u32 = &number;
    rebindable_pointer = &other_number;

    var buffer: [5]u8 = "hello".*;
    var read_only: []const u8 = buffer[0..];
    read_only = "world";

    const writable: []u8 = buffer[0..];
    const const_view: []const u8 = buffer[0..];
    setFirstMutable(writable);

    std.debug.print("number = {d}, pointer_to_const.* = {d}\n", .{
        pointer_to_mutable.*,
        pointer_to_const.*,
    });
    std.debug.print("rebindable_pointer.* = {d}\n", .{rebindable_pointer.*});
    std.debug.print("read_only = {s}, first writable byte = {c}\n", .{
        read_only,
        firstReadOnly(writable),
    });
    std.debug.print("const_view[0] after owner write = {c}\n", .{const_view[0]});
    std.debug.print("string literal type = {s}\n", .{
        @typeName(@TypeOf("hello")),
    });
}
```

```text
运行：zig run examples/const_qualifiers.zig
```

**实际输出：**

```text
number = 20, pointer_to_const.* = 20
rebindable_pointer.* = 30
read_only = world, first writable byte = H
const_view[0] after owner write = H
string literal type = *const [5:0]u8
```

这个例子同时验证了四件事：

- `const pointer_to_mutable: *u32`：指针变量不能重新绑定，但 `*u32` 允许写 `number`。
- `var rebindable_pointer: *const u32`：指针变量可以重新指向别处，但不能通过它写数据。
- `var read_only: []const u8`：切片变量可以重新绑定，元素只读。
- `const writable: []u8`：切片变量不能重新绑定，元素可写。

还有一个容易漏掉的事实：`[]const T` 不会冻结原始拥有者。代码里的 `const_view` 通过只读切片观察 `buffer`，随后 `setFirstMutable` 通过另一个可变切片修改了 `buffer[0]`，`const_view[0]` 也能看到变化。

这说明 `[]const T` 限制的是“通过这个视图写入”，不是“这块内存永远不能变”。

### 反例：通过 `*const` 写入

**错误文件：** `examples/errors/read_only_pointer_write.zig`

```zig
pub fn main() void {
    var number: u32 = 10;
    const pointer: *const u32 = &number;
    pointer.* = 20;
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/read_only_pointer_write.zig
```

**实际错误：**

```text
examples/errors/read_only_pointer_write.zig:4:12: error: cannot assign to constant
    pointer.* = 20;
    ~~~~~~~^~
```

错误信息是 `cannot assign to constant`。`pointer` 本身是 `const` 变量，同时它的类型是 `*const u32`，两个条件都禁止写入。

### 反例：重新绑定 const 切片变量

**错误文件：** `examples/errors/const_slice_rebind.zig`

```zig
pub fn main() void {
    var buffer = [_]u8{ 'h', 'e', 'l', 'l', 'o' };
    const slice: []u8 = buffer[0..];
    slice = buffer[1..];
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/const_slice_rebind.zig
```

**实际错误：**

```text
examples/errors/const_slice_rebind.zig:4:5: error: cannot assign to constant
    slice = buffer[1..];
    ^~~~~
```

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

**错误文件：** `examples/errors/array_length_mismatch.zig`

```zig
pub fn main() void {
    const four: [4]u8 = .{ 1, 2, 3, 4 };
    const five: [5]u8 = four;
    _ = five;
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/array_length_mismatch.zig
```

**实际错误：**

```text
examples/errors/array_length_mismatch.zig:3:25: error: expected type '[5]u8', found '[4]u8'
    const five: [5]u8 = four;
                        ^~~~
examples/errors/array_length_mismatch.zig:3:25: note: destination has length 5
examples/errors/array_length_mismatch.zig:3:25: note: source has length 4
```

错误信息直接指出目标长度是 5，源长度是 4。数组不会因为目标变量更长就自动补齐。

完整示例：

**文件：** `examples/array.zig`

```zig
const std = @import("std");

pub fn main() void {
    var source = [_]u8{ 1, 2, 3, 4 };
    const copied = source;
    source[0] = 99;

    const array_pointer = &source;
    const whole_pointer = source[0..source.len];

    var start: usize = 1;
    _ = &start;
    const runtime_slice = source[start..];

    const Cell = struct {
        id: u32,
        view: []u8,
    };
    var buffer = [_]u8{ 'a', 'b', 'c' };
    const source_cells = [_]Cell{
        .{ .id = 1, .view = buffer[0..] },
        .{ .id = 2, .view = buffer[1..] },
    };
    var copied_cells = source_cells;
    copied_cells[0].id = 99;
    copied_cells[0].view[0] = 'A';

    std.debug.print("source[0] = {d}, copied[0] = {d}\n", .{ source[0], copied[0] });
    std.debug.print("source type = {s}, size = {d}\n", .{
        @typeName(@TypeOf(source)),
        @sizeOf(@TypeOf(source)),
    });
    std.debug.print("array pointer type = {s}\n", .{@typeName(@TypeOf(array_pointer))});
    std.debug.print("whole pointer type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(whole_pointer)),
        whole_pointer.len,
    });
    std.debug.print("runtime slice type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(runtime_slice)),
        runtime_slice.len,
    });
    std.debug.print("source cell id = {d}, copied cell id = {d}\n", .{
        source_cells[0].id,
        copied_cells[0].id,
    });
    std.debug.print("shared buffer after slice-element write = {s}\n", .{buffer[0..]});
}
```

```text
运行：zig run examples/array.zig
```

**实际输出：**

```text
source[0] = 99, copied[0] = 1
source type = [4]u8, size = 4
array pointer type = *[4]u8
whole pointer type = *[4]u8, len = 4
runtime slice type = []u8, len = 3
source cell id = 1, copied cell id = 99
shared buffer after slice-element write = Abc
```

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

**文件：** `examples/pointers.zig`

```zig
const std = @import("std");

fn sumMany(values: [*]const u32, count: usize) u32 {
    var total: u32 = 0;
    var index: usize = 0;
    while (index < count) : (index += 1) {
        total += values[index];
    }
    return total;
}

fn sumSlice(values: []const u32) u32 {
    var total: u32 = 0;
    for (values) |value| {
        total += value;
    }
    return total;
}

pub fn main() void {
    var numbers = [_]u32{ 10, 20, 30, 40 };

    const element_pointer: *u32 = &numbers[1];
    element_pointer.* += 5;

    const array_pointer: *[4]u32 = &numbers;
    const many_pointer: [*]u32 = array_pointer;
    const slice: []u32 = array_pointer;
    const whole_pointer = numbers[0..numbers.len];

    var shifted_pointer = many_pointer;
    shifted_pointer += 1;

    var start: usize = 1;
    _ = &start;
    const runtime_slice = numbers[start..];

    std.debug.print("element pointer type = {s}\n", .{@typeName(@TypeOf(element_pointer))});
    std.debug.print("array pointer type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(array_pointer)),
        array_pointer.len,
    });
    std.debug.print("many pointer type = {s}\n", .{@typeName(@TypeOf(many_pointer))});
    std.debug.print("slice type = {s}, slice.ptr type = {s}\n", .{
        @typeName(@TypeOf(slice)),
        @typeName(@TypeOf(slice.ptr)),
    });
    std.debug.print("whole pointer type = {s}\n", .{@typeName(@TypeOf(whole_pointer))});
    std.debug.print("runtime slice type = {s}\n", .{@typeName(@TypeOf(runtime_slice))});
    std.debug.print("many pointer + 1 first value = {d}\n", .{shifted_pointer[0]});
    std.debug.print("sizes: *u32={d}, *[4]u32={d}, [*]u32={d}, []u32={d}\n", .{
        @sizeOf(*u32),
        @sizeOf(*[4]u32),
        @sizeOf([*]u32),
        @sizeOf([]u32),
    });
    std.debug.print("sumMany = {d}, sumSlice = {d}\n", .{
        sumMany(many_pointer, numbers.len),
        sumSlice(slice),
    });
}
```

```text
运行：zig run examples/pointers.zig
```

**实际输出：**

```text
element pointer type = *u32
array pointer type = *[4]u32, len = 4
many pointer type = [*]u32
slice type = []u32, slice.ptr type = [*]u32
whole pointer type = *[4]u32
runtime slice type = []u32
many pointer + 1 first value = 25
sizes: *u32=8, *[4]u32=8, [*]u32=8, []u32=16
sumMany = 105, sumSlice = 105
```

这个示例同时展示了：

- `&numbers[1]` 得到 `*u32`，指向一个元素。
- `&numbers` 得到 `*[4]u32`，指向整个数组。
- `*[4]u32` 可以转换成 `[]u32`，也可以转换成 `[*]u32`。
- `slice.ptr` 的类型是 `[*]u32`。
- `*u32`、`*[4]u32`、`[*]u32` 都是一个地址，`[]u32` 是地址加长度。

`*T` 只能解引用一个元素，不能像数组一样用 `pointer[0]` 索引：

**错误文件：** `examples/errors/single_pointer_index.zig`

```zig
pub fn main() void {
    var number: u32 = 10;
    const pointer: *u32 = &number;
    const value = pointer[0];
    _ = value;
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/single_pointer_index.zig
```

**实际错误：**

```text
examples/errors/single_pointer_index.zig:4:26: error: type '*u32' does not support indexing
    const value = pointer[0];
                  ~~~~~~~^~~
examples/errors/single_pointer_index.zig:4:26: note: operand must be an array, slice, tuple, or vector
```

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

**错误文件：** `examples/errors/many_pointer_len.zig`

```zig
pub fn main() void {
    var buffer = [_]u8{ 1, 2, 3 };
    const many: [*]u8 = &buffer;
    const length = many.len;
    _ = length;
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/many_pointer_len.zig
```

**实际错误：**

```text
examples/errors/many_pointer_len.zig:4:24: error: type '[*]u8' does not support field access
    const length = many.len;
                   ~~~~^~~~
```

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

**文件：** `examples/slice.zig`

```zig
const std = @import("std");

pub fn main() void {
    var numbers = [_]u32{ 10, 20, 30, 40, 50 };

    var start: usize = 1;
    _ = &start;
    const runtime_slice = numbers[start..];
    const whole_pointer = numbers[0..numbers.len];

    const read_only: []const u32 = runtime_slice;
    var rebindable: []const u32 = read_only;
    rebindable = numbers[0..2];

    const writable: []u32 = runtime_slice;
    writable[0] = 99;

    std.debug.print("runtime slice type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(runtime_slice)),
        runtime_slice.len,
    });
    std.debug.print("whole pointer type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(whole_pointer)),
        whole_pointer.len,
    });
    std.debug.print("numbers[1] after write = {d}\n", .{numbers[1]});
    std.debug.print("read_only[0] = {d}, rebindable[0] = {d}\n", .{
        read_only[0],
        rebindable[0],
    });
}
```

```text
运行：zig run examples/slice.zig
```

**实际输出：**

```text
runtime slice type = []u32, len = 4
whole pointer type = *[5]u32, len = 5
numbers[1] after write = 99
read_only[0] = 99, rebindable[0] = 10
```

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

**文件：** `examples/slice_ptr_drift.zig`

```zig
const std = @import("std");

pub fn main() void {
    var buffer = [_]u8{ 10, 20, 30, 40 };
    var slice: []u8 = buffer[0..];

    const original_len = slice.len;
    slice.ptr += 1;

    std.debug.print("slice.len before = {d}, after = {d}\n", .{
        original_len,
        slice.len,
    });
    std.debug.print("slice[0] after ptr move = {d}\n", .{slice[0]});
    std.debug.print("remaining valid elements = {d}\n", .{buffer.len - 1});
}
```

```text
运行：zig run examples/slice_ptr_drift.zig
```

**实际输出：**

```text
slice.len before = 4, after = 4
slice[0] after ptr move = 20
remaining valid elements = 3
```

输出显示长度仍然是 4，但指针已经向后移动了一个元素，实际只剩 3 个有效元素。这种状态没有立即崩溃，却已经自相矛盾。

正确做法是重新切片：

```zig
const tail = slice[1..];
```

这样 `ptr` 和 `len` 会一起更新。

## 字符串：从字面量到可变副本

完整示例：

**文件：** `examples/string.zig`

```zig
const std = @import("std");

pub fn main() !void {
    const literal = "hello";
    const borrowed: []const u8 = literal;
    const sentinel_slice: [:0]const u8 = literal;

    std.debug.print("literal type = {s}\n", .{@typeName(@TypeOf(literal))});
    std.debug.print("literal len = {d}, array size = {d}, sentinel = {d}\n", .{
        literal.len,
        @sizeOf(@TypeOf(literal.*)),
        literal[literal.len],
    });
    std.debug.print("borrowed type = {s}\n", .{@typeName(@TypeOf(borrowed))});
    std.debug.print("sentinel slice type = {s}, sentinel = {d}\n", .{
        @typeName(@TypeOf(sentinel_slice)),
        sentinel_slice[sentinel_slice.len],
    });

    var buffer: [5]u8 = literal.*;
    const writable: []u8 = &buffer;
    writable[0] = 'H';
    std.debug.print("writable copy = {s}\n", .{writable});

    var reassignable = "hello";
    reassignable = "world";
    std.debug.print("reassignable literal = {s}, type = {s}\n", .{
        reassignable,
        @typeName(@TypeOf(reassignable)),
    });

    var slice_view: []const u8 = "hello";
    slice_view = "hi";
    std.debug.print("slice view = {s}, type = {s}, len = {d}\n", .{
        slice_view,
        @typeName(@TypeOf(slice_view)),
        slice_view.len,
    });

    const text = "你好";
    const codepoint_count = try std.unicode.utf8CountCodepoints(text);

    std.debug.print("byte len = {d}, codepoint count = {d}\n", .{ text.len, codepoint_count });
    std.debug.print("starts with 你 = {}\n", .{std.mem.startsWith(u8, text, "你")});

    var tokens = std.mem.tokenizeAny(u8, "a,b, c", ", ");
    while (tokens.next()) |token| {
        std.debug.print("token = {s}\n", .{token});
    }
}
```

```text
运行：zig run examples/string.zig
```

**实际输出：**

```text
literal type = *const [5:0]u8
literal len = 5, array size = 6, sentinel = 0
borrowed type = []const u8
sentinel slice type = [:0]const u8, sentinel = 0
writable copy = Hello
reassignable literal = world, type = *const [5:0]u8
slice view = hi, type = []const u8, len = 2
byte len = 6, codepoint count = 2
starts with 你 = true
token = a
token = b
token = c
```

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

**错误文件：** `examples/errors/literal_rebind_different_length.zig`

```zig
pub fn main() void {
    var text = "hello";
    text = "hi";
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/literal_rebind_different_length.zig
```

**实际错误：**

```text
examples/errors/literal_rebind_different_length.zig:3:12: error: expected type '*const [5:0]u8', found '*const [2:0]u8'
    text = "hi";
           ^~~~
examples/errors/literal_rebind_different_length.zig:3:12: note: pointer type child '[2:0]u8' cannot cast into pointer type child '[5:0]u8'
examples/errors/literal_rebind_different_length.zig:3:12: note: array of length 2 cannot cast into an array of length 5
```

如果想让变量在不同长度之间切换，需要显式声明成切片 `[]const u8`。示例里的 `slice_view` 先指向 `"hello"`，再指向 `"hi"`，类型仍然是 `[]const u8`，长度变成运行时值。

### 反例：修改字符串字面量的字节

**错误文件：** `examples/errors/string_literal_mutation.zig`

```zig
pub fn main() void {
    var text = "hello";
    text[0] = 'H';
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/string_literal_mutation.zig
```

**实际错误：**

```text
examples/errors/string_literal_mutation.zig:3:9: error: cannot assign to constant
    text[0] = 'H';
    ~~~~^~~
```

错误是：

```text
error: cannot assign to constant
```

这不是运行时才发现的限制。字符串字面量在程序里是只读数据，类型 `*const` 在编译期就禁止写入。

如果强行用不安全的类型转换绕过 `const`，程序可能写入只读内存并崩溃，或者触发未定义行为。不要这样做。

### 反例：把字符串字面量赋给 `[]u8`

**错误文件：** `examples/errors/string_literal_to_mutable_slice.zig`

```zig
pub fn main() void {
    const text: []u8 = "hello";
    _ = text;
}
```

```text
编译：zig build-exe -fno-emit-bin examples/errors/string_literal_to_mutable_slice.zig
```

**实际错误：**

```text
examples/errors/string_literal_to_mutable_slice.zig:2:24: error: expected type '[]u8', found '*const [5:0]u8'
    const text: []u8 = "hello";
                       ^~~~~~~
examples/errors/string_literal_to_mutable_slice.zig:2:24: note: cast discards const qualifier
```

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

**文件：** `examples/c_strings.zig`

```zig
const std = @import("std");

pub fn main() void {
    const literal = "hello";
    const plain: []const u8 = literal;
    const sentinel_slice: [:0]const u8 = literal;
    const c_string: [*:0]const u8 = literal;
    const text = std.mem.sliceTo(c_string, 0);
    const span = std.mem.span(c_string);

    std.debug.print("plain type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(plain)),
        plain.len,
    });
    std.debug.print("sentinel slice type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(sentinel_slice)),
        sentinel_slice.len,
    });
    std.debug.print("c pointer type = {s}, bytes = {s}\n", .{
        @typeName(@TypeOf(c_string)),
        text,
    });
    std.debug.print("span type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(span)),
        span.len,
    });
}
```

```text
运行：zig run examples/c_strings.zig
```

**实际输出：**

```text
plain type = []const u8, len = 5
sentinel slice type = [:0]const u8, len = 5
c pointer type = [*:0]const u8, bytes = hello
span type = [:0]const u8, len = 5
```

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

**文件：** `examples/allocation.zig`

```zig
const std = @import("std");

pub fn main() !void {
    const gpa = std.heap.page_allocator;
    var builder = std.ArrayList(u8).empty;
    defer builder.deinit(gpa);

    try builder.appendSlice(gpa, "hello");
    try builder.appendSlice(gpa, ", zig");

    const owned = try builder.toOwnedSlice(gpa);
    defer gpa.free(owned);

    std.debug.print("owned len = {d}, bytes = {s}\n", .{ owned.len, owned });
}
```

```text
运行：zig run examples/allocation.zig
```

**实际输出：**

```text
owned len = 10, bytes = hello, zig
```

0.17.1 的 `std.ArrayList` 是 unmanaged 形式，分配器在方法调用时传入。`toOwnedSlice` 返回调用者拥有的切片，调用者必须负责释放。

## 学完自测

完整自测文件：

**文件：** `examples/self_check.zig`

```zig
const std = @import("std");
const expectEqual = std.testing.expectEqual;
const expectEqualStrings = std.testing.expectEqualStrings;

test "const binding and const pointee are independent" {
    var buffer: [5]u8 = "hello".*;

    var read_only: []const u8 = buffer[0..];
    read_only = "world";

    const writable: []u8 = buffer[0..];
    const const_view: []const u8 = buffer[0..];
    writable[0] = 'H';

    try expectEqualStrings("world", read_only);
    try expectEqual('H', buffer[0]);
    try expectEqual('H', const_view[0]);
}

test "const pointer can mutate mutable pointee" {
    var number: u32 = 1;
    const pointer: *u32 = &number;
    pointer.* = 2;

    try expectEqual(2, number);
}

test "string literal shape" {
    try expectEqual(*const [5:0]u8, @TypeOf("hello"));
    try expectEqual([5:0]u8, @TypeOf("hello".*));
    try expectEqual(@as(u8, 0), "hello"[5]);
}

test "var literal pointer can rebind but data stays const" {
    var text = "hello";
    text = "world";
    try expectEqualStrings("world", text);
    try expectEqual(*const [5:0]u8, @TypeOf(text));

    var view: []const u8 = "hello";
    view = "hi";
    try expectEqualStrings("hi", view);
    try expectEqual(2, view.len);
}

test "array copy copies elements according to their own types" {
    const Cell = struct {
        id: u32,
        view: []u8,
    };
    var buffer = [_]u8{ 'a', 'b' };
    const source = [_]Cell{
        .{ .id = 1, .view = buffer[0..] },
    };
    var copied = source;

    copied[0].id = 99;
    copied[0].view[0] = 'A';

    try expectEqual(1, source[0].id);
    try expectEqual(99, copied[0].id);
    try expectEqual('A', buffer[0]);
}

test "string literal coercions keep the const qualifier" {
    const plain: []const u8 = "hello";
    const sentinel_slice: [:0]const u8 = "hello";
    const many_pointer: [*:0]const u8 = "hello";

    try expectEqual([]const u8, @TypeOf(plain));
    try expectEqual([:0]const u8, @TypeOf(sentinel_slice));
    try expectEqual([*:0]const u8, @TypeOf(many_pointer));
}

test "pointer shapes" {
    var buffer = [_]u8{ 1, 2, 3, 4 };

    const element_pointer: *u8 = &buffer[2];
    const array_pointer: *[4]u8 = &buffer;
    const many_pointer: [*]u8 = array_pointer;
    const slice: []u8 = array_pointer;

    try expectEqual(*u8, @TypeOf(element_pointer));
    try expectEqual(*[4]u8, @TypeOf(array_pointer));
    try expectEqual([*]u8, @TypeOf(many_pointer));
    try expectEqual([]u8, @TypeOf(slice));
    try expectEqual([*]u8, @TypeOf(slice.ptr));
    try expectEqual(*u8, @TypeOf(&slice[0]));

    const const_buffer = [_]u8{ 1, 2, 3, 4 };
    const const_array_pointer: *const [4]u8 = &const_buffer;
    const const_many_pointer: [*]const u8 = const_array_pointer;
    const const_slice: []const u8 = const_array_pointer;

    try expectEqual([*]const u8, @TypeOf(const_many_pointer));
    try expectEqual([]const u8, @TypeOf(const_slice));
}

test "compile-time and runtime slicing produce different types" {
    var buffer = [_]u8{ 1, 2, 3, 4 };
    const whole_pointer = buffer[0..buffer.len];

    try expectEqual(*[4]u8, @TypeOf(whole_pointer));

    var start: usize = 1;
    _ = &start;
    const runtime_slice = buffer[start..];

    try expectEqual([]u8, @TypeOf(runtime_slice));
}

test "pointer and slice sizes" {
    try expectEqual(@sizeOf(usize), @sizeOf(*u8));
    try expectEqual(@sizeOf(usize), @sizeOf(*[4]u8));
    try expectEqual(@sizeOf(usize), @sizeOf([*]u8));
    try expectEqual(2 * @sizeOf(usize), @sizeOf([]u8));
}

test "sentinel slice can read the sentinel slot" {
    const slice: [:0]const u8 = "hello";
    try expectEqual(5, slice.len);
    try expectEqual(@as(u8, 0), slice[slice.len]);
}
```

```text
测试：zig test examples/self_check.zig
```

**实际输出：**

```text
1/10 self_check.test.const binding and const pointee are independent...OK
2/10 self_check.test.const pointer can mutate mutable pointee...OK
3/10 self_check.test.string literal shape...OK
4/10 self_check.test.var literal pointer can rebind but data stays const...OK
5/10 self_check.test.array copy copies elements according to their own types...OK
6/10 self_check.test.string literal coercions keep the const qualifier...OK
7/10 self_check.test.pointer shapes...OK
8/10 self_check.test.compile-time and runtime slicing produce different types...OK
9/10 self_check.test.pointer and slice sizes...OK
10/10 self_check.test.sentinel slice can read the sentinel slot...OK
All 10 tests passed.
```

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

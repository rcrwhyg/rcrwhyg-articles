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

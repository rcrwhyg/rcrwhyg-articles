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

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

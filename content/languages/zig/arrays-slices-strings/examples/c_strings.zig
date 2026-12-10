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

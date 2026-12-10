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

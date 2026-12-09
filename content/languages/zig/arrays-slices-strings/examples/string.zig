const std = @import("std");

pub fn main() !void {
    const text = "你好";
    const codepoint_count = try std.unicode.utf8CountCodepoints(text);

    std.debug.print("byte len = {d}, codepoint count = {d}\n", .{ text.len, codepoint_count });
    std.debug.print("starts with 你 = {}\n", .{std.mem.startsWith(u8, text, "你")});

    var tokens = std.mem.tokenizeAny(u8, "a,b, c", ", ");
    while (tokens.next()) |token| {
        std.debug.print("token = {s}\n", .{token});
    }
}

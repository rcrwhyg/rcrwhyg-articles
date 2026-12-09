const std = @import("std");

pub fn main() void {
    const bytes: [4]u8 = .{ 1, 2, 3, 4 };
    const grid: [2][3]u8 = .{
        .{ 1, 2, 3 },
        .{ 4, 5, 6 },
    };
    const copy = bytes;

    std.debug.print("bytes len = {d}, size = {d}\n", .{ bytes.len, @sizeOf([4]u8) });
    std.debug.print("grid[1][2] = {d}\n", .{grid[1][2]});
    std.debug.print("copy[0] = {d}\n", .{copy[0]});
    std.debug.print("same bytes = {}\n", .{std.mem.eql(u8, &bytes, &copy)});
}

const std = @import("std");

pub fn main() !void {
    var numbers = [_]u32{ 10, 20, 30, 40, 50 };
    const first_two = numbers[0..2];
    const rest = numbers[2..];

    std.debug.print("first_two len = {d}\n", .{first_two.len});
    std.debug.print("rest[0] = {d}\n", .{rest[0]});

    numbers[0] = 99;
    std.debug.print("first_two[0] after write = {d}\n", .{first_two[0]});
}

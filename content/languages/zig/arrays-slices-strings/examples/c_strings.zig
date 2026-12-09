const std = @import("std");

pub fn main() void {
    const c_string: [*:0]const u8 = "hello";
    const text = std.mem.sliceTo(c_string, 0);

    std.debug.print("len = {d}, bytes = {s}\n", .{ text.len, text });
}

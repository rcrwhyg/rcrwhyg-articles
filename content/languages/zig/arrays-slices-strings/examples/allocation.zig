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

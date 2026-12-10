const std = @import("std");

pub fn main() void {
    var numbers = [_]u32{ 10, 20, 30, 40, 50 };

    var start: usize = 1;
    _ = &start;
    const runtime_slice = numbers[start..];
    const whole_pointer = numbers[0..numbers.len];

    const read_only: []const u32 = runtime_slice;
    var rebindable: []const u32 = read_only;
    rebindable = numbers[0..2];

    const writable: []u32 = runtime_slice;
    writable[0] = 99;

    std.debug.print("runtime slice type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(runtime_slice)),
        runtime_slice.len,
    });
    std.debug.print("whole pointer type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(whole_pointer)),
        whole_pointer.len,
    });
    std.debug.print("numbers[1] after write = {d}\n", .{numbers[1]});
    std.debug.print("read_only[0] = {d}, rebindable[0] = {d}\n", .{
        read_only[0],
        rebindable[0],
    });
}

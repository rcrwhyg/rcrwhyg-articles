const std = @import("std");

pub fn main() void {
    var source = [_]u8{ 1, 2, 3, 4 };
    const copied = source;
    source[0] = 99;

    const array_pointer = &source;
    const whole_pointer = source[0..source.len];

    var start: usize = 1;
    _ = &start;
    const runtime_slice = source[start..];

    const Cell = struct {
        id: u32,
        view: []u8,
    };
    var buffer = [_]u8{ 'a', 'b', 'c' };
    const source_cells = [_]Cell{
        .{ .id = 1, .view = buffer[0..] },
        .{ .id = 2, .view = buffer[1..] },
    };
    var copied_cells = source_cells;
    copied_cells[0].id = 99;
    copied_cells[0].view[0] = 'A';

    std.debug.print("source[0] = {d}, copied[0] = {d}\n", .{ source[0], copied[0] });
    std.debug.print("source type = {s}, size = {d}\n", .{
        @typeName(@TypeOf(source)),
        @sizeOf(@TypeOf(source)),
    });
    std.debug.print("array pointer type = {s}\n", .{@typeName(@TypeOf(array_pointer))});
    std.debug.print("whole pointer type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(whole_pointer)),
        whole_pointer.len,
    });
    std.debug.print("runtime slice type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(runtime_slice)),
        runtime_slice.len,
    });
    std.debug.print("source cell id = {d}, copied cell id = {d}\n", .{
        source_cells[0].id,
        copied_cells[0].id,
    });
    std.debug.print("shared buffer after slice-element write = {s}\n", .{buffer[0..]});
}

const std = @import("std");

fn sumMany(values: [*]const u32, count: usize) u32 {
    var total: u32 = 0;
    var index: usize = 0;
    while (index < count) : (index += 1) {
        total += values[index];
    }
    return total;
}

fn sumSlice(values: []const u32) u32 {
    var total: u32 = 0;
    for (values) |value| {
        total += value;
    }
    return total;
}

pub fn main() void {
    var numbers = [_]u32{ 10, 20, 30, 40 };

    const element_pointer: *u32 = &numbers[1];
    element_pointer.* += 5;

    const array_pointer: *[4]u32 = &numbers;
    const many_pointer: [*]u32 = array_pointer;
    const slice: []u32 = array_pointer;
    const whole_pointer = numbers[0..numbers.len];

    var shifted_pointer = many_pointer;
    shifted_pointer += 1;

    var start: usize = 1;
    _ = &start;
    const runtime_slice = numbers[start..];

    std.debug.print("element pointer type = {s}\n", .{@typeName(@TypeOf(element_pointer))});
    std.debug.print("array pointer type = {s}, len = {d}\n", .{
        @typeName(@TypeOf(array_pointer)),
        array_pointer.len,
    });
    std.debug.print("many pointer type = {s}\n", .{@typeName(@TypeOf(many_pointer))});
    std.debug.print("slice type = {s}, slice.ptr type = {s}\n", .{
        @typeName(@TypeOf(slice)),
        @typeName(@TypeOf(slice.ptr)),
    });
    std.debug.print("whole pointer type = {s}\n", .{@typeName(@TypeOf(whole_pointer))});
    std.debug.print("runtime slice type = {s}\n", .{@typeName(@TypeOf(runtime_slice))});
    std.debug.print("many pointer + 1 first value = {d}\n", .{shifted_pointer[0]});
    std.debug.print("sizes: *u32={d}, *[4]u32={d}, [*]u32={d}, []u32={d}\n", .{
        @sizeOf(*u32),
        @sizeOf(*[4]u32),
        @sizeOf([*]u32),
        @sizeOf([]u32),
    });
    std.debug.print("sumMany = {d}, sumSlice = {d}\n", .{
        sumMany(many_pointer, numbers.len),
        sumSlice(slice),
    });
}

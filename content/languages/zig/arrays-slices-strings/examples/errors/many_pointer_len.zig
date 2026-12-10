pub fn main() void {
    var buffer = [_]u8{ 1, 2, 3 };
    const many: [*]u8 = &buffer;
    const length = many.len;
    _ = length;
}

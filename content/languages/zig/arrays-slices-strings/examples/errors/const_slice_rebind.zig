pub fn main() void {
    var buffer = [_]u8{ 'h', 'e', 'l', 'l', 'o' };
    const slice: []u8 = buffer[0..];
    slice = buffer[1..];
}

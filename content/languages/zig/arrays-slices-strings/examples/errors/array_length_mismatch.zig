pub fn main() void {
    const four: [4]u8 = .{ 1, 2, 3, 4 };
    const five: [5]u8 = four;
    _ = five;
}

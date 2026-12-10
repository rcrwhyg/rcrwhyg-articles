pub fn main() void {
    var number: u32 = 10;
    const pointer: *const u32 = &number;
    pointer.* = 20;
}

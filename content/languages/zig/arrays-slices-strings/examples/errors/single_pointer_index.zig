pub fn main() void {
    var number: u32 = 10;
    const pointer: *u32 = &number;
    const value = pointer[0];
    _ = value;
}

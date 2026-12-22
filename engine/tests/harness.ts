/** Mini banco de pruebas: sin dependencias, para que corra en cualquier Node. */
let passed = 0; const failures: string[] = [];
export function test(name: string, fn: () => void): void {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failures.push(name); console.log(`  ✗ ${name}\n      ${(e as Error).message}`); }
}
export function near(got: number, want: number, tolerance: number, what = 'valor'): void {
  if (!(Math.abs(got - want) <= tolerance)) throw new Error(`${what}: ${got.toFixed(4)}, se esperaba ${want.toFixed(4)} ± ${tolerance}`);
}
export function ok(condition: boolean, what: string): void { if (!condition) throw new Error(what); }
export function finish(): void {
  console.log(`\n${passed} pruebas correctas, ${failures.length} fallidas`);
  if (failures.length) process.exitCode = 1;
}

// Un "expect" mínimo sobre node:assert, para que estas pruebas corran igual con `tsx --test` que con `bun test`.
import assert from "node:assert/strict"

export function expect<T>(real: T) {
  return {
    toBe: (esperado: unknown) => assert.equal(real, esperado),
    toEqual: (esperado: unknown) => assert.deepEqual(real, esperado),
    toBeNull: () => assert.equal(real, null),
    toBeCloseTo: (esperado: number, digitos = 2) => assert.ok(Math.abs((real as number) - esperado) < 10 ** -digitos / 2, `${real} no está cerca de ${esperado}`),
    toBeGreaterThan: (n: number) => assert.ok((real as number) > n, `${real} no es mayor que ${n}`),
    toBeGreaterThanOrEqual: (n: number) => assert.ok((real as number) >= n, `${real} no es mayor o igual que ${n}`),
    toBeLessThan: (n: number) => assert.ok((real as number) < n, `${real} no es menor que ${n}`),
    toBeLessThanOrEqual: (n: number) => assert.ok((real as number) <= n, `${real} no es menor o igual que ${n}`),
  }
}

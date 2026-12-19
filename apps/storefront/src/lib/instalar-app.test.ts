import test from "node:test"
import assert from "node:assert/strict"
import { sistemaDe } from "./instalar-app"

test("detecta iPhone y iPad", () => {
  assert.equal(sistemaDe("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"), "ios")
  assert.equal(sistemaDe("Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)"), "ios")
})
test("Android y escritorio usan el botón del navegador", () => {
  assert.equal(sistemaDe("Mozilla/5.0 (Linux; Android 14) Chrome/120"), "otro")
  assert.equal(sistemaDe("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120"), "otro")
})

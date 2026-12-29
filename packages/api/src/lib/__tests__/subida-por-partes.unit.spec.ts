import { randomBytes, randomUUID } from "crypto"

import { recibirParte } from "../subida-por-partes"

const MB = 1048576
describe("subida por partes", () => {
  it("arma el archivo idéntico, aunque un pedazo llegue dos veces", async () => {
    const a = randomBytes(20 * MB)
    const subida = randomUUID()
    const p = (i: number) => recibirParte({ subida, parte: i, total: 3, bytes: a.length, buffer: a.subarray(i * 8 * MB, (i + 1) * 8 * MB) }, 90 * MB)
    expect(await p(0)).toBeNull()
    expect(await p(1)).toBeNull()
    expect(await p(1)).toBeNull()
    expect((await p(2))!.equals(a)).toBe(true)
    // Ya se borró lo temporal: repetir la última no inventa un archivo
    await expect(p(2)).rejects.toThrow(/perdió una parte/)
  })
  it("rechaza lo que falta, lo que no cabe y lo que no tiene forma", async () => {
    const x = { subida: randomUUID(), parte: 1, total: 2, bytes: 10, buffer: Buffer.from("hola") }
    await expect(recibirParte(x, 90 * MB)).rejects.toThrow(/perdió una parte/)
    await expect(recibirParte({ ...x, bytes: 91 * MB }, 90 * MB)).rejects.toThrow(/Máximo 90 MB/)
    await expect(recibirParte({ ...x, subida: "../../etc/passwd-0000" }, 90 * MB)).rejects.toThrow(/incompleta/)
    await expect(recibirParte({ ...x, parte: NaN }, 90 * MB)).rejects.toThrow(/incompleta/)
  })
})

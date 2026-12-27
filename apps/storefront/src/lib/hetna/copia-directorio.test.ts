import { afterAll, beforeEach, expect, test } from "bun:test"
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const carpeta = mkdtempSync(path.join(tmpdir(), "directorio-"))
const archivo = path.join(carpeta, "copia.json")
const fetchReal = globalThis.fetch
const antes = process.env.HETNA_DIRECTORIO_COPIA

const hoja = [{ slug: "maquinados-uno-com", empresa: "Maquinados Uno", tipo: "taller", tamano: "", pais: "México", region: "Puebla", ciudad: "Puebla", servicios: "Torno y fresadora CNC", segmento: "" }]
const responde = (r: () => Promise<Response>) => { globalThis.fetch = (async () => r()) as unknown as typeof fetch }
// Cada importación es un proceso recién arrancado: sin nada en memoria
let n = 0
const arrancar = () => import(`./directorio?arranque=${++n}`) as Promise<typeof import("./directorio")>

beforeEach(() => {
  process.env.HETNA_DIRECTORIO_COPIA = archivo
  rmSync(archivo, { force: true })
})
afterAll(() => {
  globalThis.fetch = fetchReal
  if (antes === undefined) delete process.env.HETNA_DIRECTORIO_COPIA
  else process.env.HETNA_DIRECTORIO_COPIA = antes
  rmSync(carpeta, { recursive: true, force: true })
})

test("recién desplegado y con n8n caído, sale la última lista buena", async () => {
  responde(async () => Response.json({ empresas: hoja }))
  expect((await (await arrancar()).directorioMexico()).map((e) => e.slug)).toEqual(["maquinados-uno-com"])
  expect(readdirSync(carpeta)).toEqual(["copia.json"])

  for (const falla of [async () => { throw new Error("tiempo agotado") }, async () => new Response("", { status: 500 }), async () => Response.json({ empresas: [] })]) {
    responde(falla)
    const d = await arrancar()
    expect((await d.empresaPorSlug("maquinados-uno-com"))?.estado).toBe("Puebla")
    expect(await d.hayDirectorio()).toBe(true)
  }
  // Una lectura fallida no pisa la copia
  expect(JSON.parse(readFileSync(archivo, "utf8")).lista).toHaveLength(1)
})

test("sin lista ni copia, dice que no hay directorio", async () => {
  responde(async () => new Response("", { status: 500 }))
  const d = await arrancar()
  expect(await d.hayDirectorio()).toBe(false)
  expect(existsSync(archivo)).toBe(false)
})

test("una copia vieja o rota no se usa", async () => {
  responde(async () => new Response("", { status: 500 }))
  writeFileSync(archivo, JSON.stringify({ fecha: Date.now() - 4 * 86_400_000, lista: hoja }))
  expect(await (await arrancar()).hayDirectorio()).toBe(false)
  writeFileSync(archivo, '{"fecha": 1, "lis')
  expect(await (await arrancar()).hayDirectorio()).toBe(false)
})

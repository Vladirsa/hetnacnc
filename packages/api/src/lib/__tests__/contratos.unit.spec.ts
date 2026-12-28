import { PDFDocument } from "pdf-lib"

import { taller19a, taller19b } from "../contratos/anteriores-taller"
import { folioContrato, numeroDeFolio, pasarDeMetadata, registrarAceptacion, type Aceptacion } from "../contratos/aceptaciones"
import type { TextoContrato } from "../contratos/datos"
import { pdfContrato } from "../contratos/pdf"
import { CONTRATOS, huellaDe, huellaVigente, textoPlano, trozos } from "../contratos/texto"
import { TERMINOS_VERSION, estadoRequisitos, terminosAceptados } from "../requisitos-vendedor"

const cuerpo = (t: TextoContrato) => t.clausulas.flatMap((c) => [c.titulo, ...c.bloques.flatMap((b) => (typeof b === "string" ? [b] : b.lista))])

// La huella de cada versión publicada. Si esta prueba truena porque cambiaste el
// texto: sube VERSION_… y EXIGIBLE_TALLER (15 días de aviso) y pon la huella nueva.
const HUELLAS: Record<string, string> = {
  "taller 3.0": "0bc0a1b2446c11c659d33a75d28e883ffcb876553e8db80249dc59a35df1137f",
  "cliente 2.0": "5f34ea7a8e507b271c9a28c705de823b37ed649d94deb025f0def72fed4cc8a2",
}

describe("textos de los contratos", () => {
  it.each(["taller", "cliente"] as const)("%s: el texto de esta versión no cambia sin subirla", (t) => {
    expect(huellaVigente(t)).toBe(HUELLAS[`${t} ${CONTRATOS[t].version}`])
  })

  it.each(["taller", "cliente"] as const)("%s: el inglés trae las mismas cláusulas y renglones", (t) => {
    const forma = (x: TextoContrato) => x.clausulas.map((c) => [c.id, c.bloques.map((b) => (typeof b === "string" ? "p" : b.lista.length))])
    expect(forma(CONTRATOS[t].en)).toEqual(forma(CONTRATOS[t].es))
    const ligas = (x: TextoContrato) => cuerpo(x).flatMap((l) => trozos(l).flatMap((z) => z.href || []))
    expect(ligas(CONTRATOS[t].en)).toEqual(ligas(CONTRATOS[t].es))
  })

  it("los números de cláusula van seguidos y las negritas cierran", () => {
    for (const t of ["taller", "cliente"] as const)
      for (const x of [CONTRATOS[t].es, CONTRATOS[t].en]) {
        const numeradas = x.clausulas.filter((c) => /^c\d/.test(c.id))
        numeradas.forEach((c, i) => {
          expect(c.id).toBe(`c${i + 1}`)
          expect(c.titulo.startsWith(`${i + 1}. `)).toBe(true)
        })
        for (const l of cuerpo(x)) expect(l.split("**").length % 2).toBe(1)
      }
  })

  it("trozos separa negritas y ligas", () => {
    expect(trozos("**Hola** ve la [página](/a#b).")).toEqual([
      { t: "", negrita: false },
      { t: "Hola", negrita: true },
      { t: " ve la ", negrita: false },
      { t: "página", negrita: false, href: "/a#b" },
      { t: ".", negrita: false },
    ].filter((z) => z.t))
  })
})

describe("cambio de versión con 15 días de aviso", () => {
  const con = (v: string | null) => ({ email: "t@x.mx", metadata: { terminos_version: v, tarjeta_verificada_en: "2026-12-01" } })
  it("da por lo menos 15 días desde que se publica", () => {
    const { publicado, exigible } = CONTRATOS.taller
    expect((Date.parse(exigible!) - Date.parse(publicado)) / 864e5).toBeGreaterThanOrEqual(15)
  })
  it("la 1.9 vale hasta el día en que se exige la nueva, hora de México", () => {
    expect(terminosAceptados("1.9", new Date("2027-01-18T05:59:00Z"))).toBe(true)
    expect(terminosAceptados("1.9", new Date("2027-01-18T06:00:00Z"))).toBe(false)
    expect(terminosAceptados(TERMINOS_VERSION, new Date("2028-01-01"))).toBe(true)
    expect(terminosAceptados("1.8", new Date("2026-12-24"))).toBe(false)
  })
  it("mientras tanto avisa que hay versión nueva", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-28T12:00:00Z"))
    expect(estadoRequisitos(con("1.9")).terminos).toMatchObject({ ok: true, nueva: true })
    expect(estadoRequisitos(con(TERMINOS_VERSION)).terminos).toMatchObject({ ok: true, nueva: false })
    expect(estadoRequisitos(con(null)).terminos).toMatchObject({ ok: false, nueva: false })
    jest.useRealTimers()
  })
})

// knex de mentira: guarda lo que se inserta y respeta onConflict().ignore()
function falso() {
  const tablas: Record<string, any[]> = {}
  const knex: any = (t: string) => ({
    insert: (fila: any) => ({
      onConflict: (k: string) => ({
        ignore: () => {
          const l = (tablas[t] ||= [])
          const nueva = l.some((x) => x[k] === fila[k]) ? [] : [{ numero: l.length + 1, ...fila }]
          l.push(...nueva)
          return Object.assign(Promise.resolve(nueva), { returning: async () => nueva })
        },
      }),
    }),
  })
  knex.raw = async () => undefined
  return { knex, tablas }
}

describe("evidencia", () => {
  it("guarda versión, huella y texto, y no repite la misma aceptación", async () => {
    const { knex, tablas } = falso()
    const alta = { clave: "cliente:cart_1:2.0", tipo: "cliente" as const, correo: " Ana@X.mx ", ip: "1.2.3.4", origen: "compra" }
    const a = await registrarAceptacion(knex, alta)
    expect(a).toMatchObject({ version: CONTRATOS.cliente.version, sha256: huellaVigente("cliente"), correo: "ana@x.mx", reconstruida: false })
    expect(await registrarAceptacion(knex, alta)).toBeNull()
    expect(tablas.hetna_contrato_aceptacion).toHaveLength(1)
    const texto = JSON.parse(tablas.hetna_contrato_texto[0].texto)
    expect(huellaDe(texto, a!.version)).toBe(a!.sha256)
  })

  it("quien aceptó la 1.9 conserva el texto que vio, con su fecha", async () => {
    const { knex, tablas } = falso()
    const m = (en: string, v = "1.9") => ({ terminos_version: v, terminos_vendedor_en: en, terminos_ip: "9.9.9.9", terminos_quien: "a@x.mx (app Cotizador)" })
    await pasarDeMetadata(knex, { id: "s1", name: "Taller 1", metadata: m("2026-12-10T00:00:00Z") })
    await pasarDeMetadata(knex, { id: "s2", name: "Taller 2", metadata: m("2026-12-22T00:00:00Z") })
    await pasarDeMetadata(knex, { id: "s3", name: "Taller 3", metadata: m("2026-11-05T00:00:00Z", "1.3") })
    const [a, b, ...resto] = tablas.hetna_contrato_aceptacion
    expect(resto).toHaveLength(0) // de la 1.3 no se inventa el texto
    expect(a).toMatchObject({ version: "1.9", sha256: huellaDe(taller19a, "1.9"), reconstruida: true, correo: "a@x.mx" })
    expect(a.aceptado.toISOString()).toBe("2026-12-10T00:00:00.000Z")
    expect(b.sha256).toBe(huellaDe(taller19b, "1.9"))
    expect(textoPlano(taller19a, "1.9")).not.toContain("Cargo del procesador de pago")
    expect(textoPlano(taller19b, "1.9")).toContain("Cargo del procesador de pago")
  })

  it("folios", () => {
    expect(folioContrato({ tipo: "taller", numero: "12" })).toBe("CT-000012")
    expect(numeroDeFolio("cc-000123")).toBe(123)
    expect(numeroDeFolio("123")).toBeNull()
  })
})

describe("PDF", () => {
  const a: Aceptacion = {
    id: "cto_1", numero: 7, tipo: "taller", version: CONTRATOS.taller.version, sha256: huellaVigente("taller"), sujeto_id: "s", representado: "Taller de prueba", nombre: "Persona de Prueba",
    correo: "prueba@ejemplo.com", ip: "203.0.113.5", agente: "Mozilla/5.0 " + "x".repeat(250), origen: "panel", referencia: null, anexo: [{ concepto: "Comisión", precio: "5%", nota: "n" }], anexo_sha256: "ab", reconstruida: false, aceptado: "2026-12-24T18:00:00Z",
  }
  it("se arma, es el mismo para el mismo folio y no dice «borrador»", async () => {
    const d = { tipo: "taller" as const, version: a.version, texto: CONTRATOS.taller.es, aceptacion: a }
    const [x, y] = await Promise.all([pdfContrato(d), pdfContrato(d)])
    expect(Buffer.from(x).equals(Buffer.from(y))).toBe(true)
    expect((await PDFDocument.load(x)).getPageCount()).toBeGreaterThan(5)
    expect(textoPlano(CONTRATOS.taller.es, a.version)).not.toMatch(/borrador/i)
  })
  it("también sin constancia, para leerlo antes de aceptar", async () => {
    const x = await pdfContrato({ tipo: "cliente", version: CONTRATOS.cliente.version, texto: CONTRATOS.cliente.es })
    expect((await PDFDocument.load(x)).getPageCount()).toBeGreaterThan(3)
  })
})

import { readFileSync } from "fs"
import { join } from "path"
import { runInNewContext } from "vm"

import { VECINOS_MX } from "../estado-mx"

// El nodo «Elegir a quién invitar» del flujo de n8n «HETNA - Invitar talleres con un
// trabajo real», ejecutado tal como lo arma scripts/prospectos/n8n/invitaciones.
// Decide a qué empresas se les escribe en frío: los límites y las exclusiones se
// prueban aquí porque un error le llega a gente que no pidió nada.
const N8N = join(__dirname, "../../../../../scripts/prospectos/n8n")
const COMUN = readFileSync(join(N8N, "contactos/comun.js"), "utf8")
const CODIGO =
  // El mismo recorte que hace generar_flujo.py
  COMUN.slice(0, COMUN.indexOf("const NOMBRE_PERFIL")) +
  COMUN.slice(COMUN.indexOf("const wa =")) +
  "\n" +
  readFileSync(join(N8N, "invitaciones/invitar.js"), "utf8").replace("__VECINOS__", () => JSON.stringify(VECINOS_MX))

const HOY = new Date().toLocaleString("sv-SE", { timeZone: "America/Mexico_City" }).slice(0, 10)
const hace = (d: number) => new Date(Date.parse(HOY + "T12:00:00Z") - d * 86400000).toISOString().slice(0, 10)
const enDias = (d: number) => new Date(Date.now() + d * 86400000).toISOString()

const trabajo = (x: any = {}) => ({
  folio: "HET-00013", estado: "abierta", tipo: "fabricacion", propuestas: 0, servicio: "Corte láser", material: "Acrílico",
  ciudad: "Cancún", estado_mx: "Quintana Roo", acepta_envio: "No", cierra_en: enDias(5), descripcion: "Texto del cliente", ...x,
})
let n = 0
const taller = (x: any = {}) => ({
  id: `taller${++n}.mx`, empresa: `Láser ${n}`, tipo: "Taller (cliente y vendedor)", region: "Quintana Roo", ciudad: "Cancún", pais: "México",
  email: `ventas@taller${n}.mx`, productos_servicios: "Corte láser en acrílico y MDF", estatus: "NUEVO", token: "tok", paso: 0, notas: "", ...x,
})

function correr(trabajos: any, filas: any[], simular = false) {
  const nodos: Record<string, any[]> = {
    "¿Es simulación?": [{ simular }],
    "Trabajos abiertos": [Array.isArray(trabajos) ? { trabajos } : trabajos],
    "Leer prospectos": filas,
  }
  const $ = (nombre: string) => ({ first: () => ({ json: nodos[nombre][0] }), all: () => nodos[nombre].map((json) => ({ json })) })
  const r = runInNewContext(`(() => {${CODIGO}\n})()`, { $, $env: {}, encodeURIComponent, console })
  expect(r).toHaveLength(1)
  return r[0].json
}
const ids = (r: any) => [...r.correos.map((c: any) => c.id)]

describe("invitar talleres con un trabajo real", () => {
  it("escribe al del mismo estado y servicio, con el trabajo y sin lo reservado", () => {
    const a = taller()
    const r = correr([trabajo()], [a, taller({ productos_servicios: "Torno y fresadora", empresa: "Maquinados Uno" })])
    expect(ids(r)).toEqual([a.id])
    const c = r.correos[0]
    expect(c.asunto).toBe("Trabajo de corte láser en acrílico en Cancún, Quintana Roo: ¿lo cotizan?")
    expect(c.html).toContain("/mx/trabajos/HET-00013?")
    expect(c.html).not.toContain("Texto del cliente")
    expect(c.html).toContain("hetna-prospectos-baja?id=")
    expect(c.texto).toContain("hetna-prospectos-baja?id=")
    // Cuenta como el primer correo de la campaña
    expect(c).toMatchObject({ estatus: "CONTACTADO", paso: "1", ultimo_contacto: HOY, proximo_contacto: hace(-5) })
    expect(c.notas).toBe(`Invitado con trabajo real el ${HOY} (HET-00013, correo)`)
  })

  it("nunca escribe a quien pidió baja, ya está, rebotó, contestó o no fabrica", () => {
    const filas = [
      ...["BAJA", "REGISTRADO", "RESPONDIO", "REBOTE", "SIN_EMAIL", "ERROR"].map((estatus) => taller({ estatus })),
      taller({ notas: "No le interesa (contacto directo) el 2026-11-01" }),
      taller({ notas: "Pidió no ser contactado el 2026-11-01" }),
      taller({ notas: "Descartado: es portal" }),
      taller({ tipo: "Cliente comprador" }),
      taller({ tipo: "Proveedor", productos_servicios: "Venta de maquinaria láser" }),
      taller({ pais: "Chile" }),
      taller({ email: "no es correo" }),
      taller({ token: "" }),
      taller({ region: "", ciudad: "" }),
    ]
    const r = correr([trabajo({ acepta_envio: "Sí" })], filas)
    expect(r.correos).toHaveLength(0)
    expect(r.hay).toBe(false)
  })

  it("respeta los descansos: 14 días entre invitaciones, 4 tras otro correo y 7 tras hablarle", () => {
    const si = [taller({ notas: `Invitado con trabajo real el ${hace(15)} (HET-00001, correo)` }), taller({ estatus: "CONTACTADO", paso: 1, ultimo_contacto: hace(5) })]
    const no = [
      taller({ notas: `Invitado con trabajo real el ${hace(13)} (HET-00001, correo)` }),
      taller({ notas: `Cliente interesado el ${hace(3)}` }),
      taller({ estatus: "CONTACTADO", paso: 1, ultimo_contacto: hace(2) }),
      taller({ notas: `WhatsApp enviado el ${hace(3)}` }),
      // El mismo trabajo no se le manda dos veces aunque ya pasaran los días
      taller({ notas: `Invitado con trabajo real el ${hace(20)} (HET-00013, correo)` }),
    ]
    expect(ids(correr([trabajo()], [...no, ...si])).sort()).toEqual(si.map((x) => x.id).sort())
  })

  it("cerca primero; lejos sólo si el cliente acepta envío", () => {
    const lejos = taller({ region: "Jalisco", ciudad: "Guadalajara" })
    const vecino = taller({ region: "Yucatan", ciudad: "Mérida" })
    const mismo = taller()
    expect(ids(correr([trabajo()], [lejos, vecino, mismo]))).toEqual([mismo.id, vecino.id])
    expect(ids(correr([trabajo({ acepta_envio: "Sí" })], [lejos, vecino, mismo]))).toEqual([mismo.id, vecino.id, lejos.id])
    // Sin respuesta no se supone que sí: el correo diría algo que el cliente no dijo
    expect(ids(correr([trabajo({ acepta_envio: "" })], [lejos, vecino, mismo]))).toEqual([mismo.id, vecino.id])
  })

  it("topes: 5 por trabajo, 10 al día, 20 por trabajo en total y un correo por dirección", () => {
    const muchos = Array.from({ length: 40 }, () => taller())
    expect(correr([trabajo()], muchos).correos).toHaveLength(5)
    const r = correr([trabajo(), trabajo({ folio: "HET-00014" }), trabajo({ folio: "HET-00015" })], muchos)
    expect(r.correos).toHaveLength(10)
    expect(new Set(ids(r)).size).toBe(10)
    const previos = Array.from({ length: 18 }, () => taller({ notas: `Invitado con trabajo real el ${hace(2)} (HET-00013, correo)` }))
    expect(correr([trabajo()], [...previos, ...muchos]).correos).toHaveLength(2)
    expect(correr([trabajo()], [taller({ email: "x@y.mx" }), taller({ email: "X@y.mx" })]).correos).toHaveLength(1)
  })

  it("sólo trabajos que aún necesitan precio y dan tiempo", () => {
    const f = [taller()]
    for (const x of [{ propuestas: 3 }, { cierra_en: enDias(1) }, { estado: "asignada" }, { tipo: "suministro" }, { servicio: "Otro" }, { estado_mx: "" }])
      expect(correr([trabajo(x)], f).correos).toHaveLength(0)
    expect(correr({ error: "caída" }, f)).toMatchObject({ hay: false, correos: [], anotar: [] })
  })

  it("los de sólo teléfono van a la lista de WhatsApp, máximo 5, y cabe en Telegram", () => {
    const filas = Array.from({ length: 9 }, (_, i) => taller({ estatus: "SIN_EMAIL", email: "", telefono: `998 123 45${10 + i}`, empresa: "Cortes <Láser> & Más" }))
    const r = correr([trabajo()], filas)
    expect(r.correos).toHaveLength(0)
    expect(r.anotar).toHaveLength(5)
    expect(r.anotar[0].notas).toContain("(HET-00013, whatsapp)")
    expect(r.texto).toContain("https://wa.me/52998123")
    expect(r.texto).toContain("Cortes &lt;Láser&gt; &amp; Más")
    expect(r.texto.replace(/<[^>]+>/g, "").length).toBeLessThan(4096)
  })

  it("el resumen de la simulación no trae datos de las empresas", () => {
    const r = correr([trabajo()], [taller({ empresa: "Secreta SA" }), taller({ estatus: "SIN_EMAIL", email: "", telefono: "9981234567" })], true)
    expect(r.simular).toBe(true)
    expect(JSON.stringify(r.resumen)).not.toMatch(/Secreta|@|9981234567/)
  })
})

// El nodo «Preparar aviso de clic» del flujo del directorio: avisa por Telegram y anota
describe("aviso de que abrieron la liga", () => {
  const CLIC = readFileSync(join(N8N, "directorio/clic.js"), "utf8")
  const clic = (body: any, fila: any) => {
    const r = runInNewContext(`(() => {${CLIC}\n})()`, {
      $: () => ({ first: () => ({ json: { body } }) }),
      $input: { all: () => [{ json: fila }] },
      $now: { setZone: () => ({ toISODate: () => HOY }) },
      encodeURIComponent,
    })
    return r[0].json
  }
  const fila = { id: "taller.mx", empresa: "Láser Uno", pais: "México", telefono: "9981234567", estatus: "SIN_EMAIL", notas: "Previa" }

  it("la liga de WhatsApp lleva la empresa y se anota aparte de la del correo", () => {
    const t = taller({ email: "", estatus: "SIN_EMAIL", telefono: "998 123 4567" })
    const texto = decodeURIComponent(correr([trabajo()], [t]).texto.replace(/&amp;/g, "&"))
    expect(texto).toContain(`utm_source=whatsapp&utm_medium=prospeccion&utm_campaign=trabajo_real&e=${t.id}`)

    const r = clic({ e: "taller.mx", ruta: "/mx/trabajos/HET-00013", campana: "trabajo_real", canal: "whatsapp" }, fila)
    expect(r.notas).toBe(`Previa | Abrió una liga de WhatsApp el ${HOY} (/mx/trabajos/HET-00013, trabajo_real)`)
    expect(r.aviso).toContain("abrió la liga que le mandaste por WhatsApp")
    expect(r.aviso).not.toContain("correo")
  })
  it("sin canal (la tienda de antes) sigue siendo correo; una vez al día por canal", () => {
    const r = clic({ e: "taller.mx", ruta: "/" }, fila)
    expect(r.notas).toContain(`Abrió una liga del correo el ${HOY}`)
    expect(clic({ e: "taller.mx", ruta: "/" }, { ...fila, notas: r.notas }).anotar).toBe(false)
    expect(clic({ e: "taller.mx", ruta: "/", canal: "whatsapp" }, { ...fila, notas: r.notas }).anotar).toBe(true)
    expect(clic({ e: "taller.mx", canal: "whatsapp" }, { ...fila, estatus: "BAJA" }).anotar).toBe(false)
  })
})

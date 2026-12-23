// Publicar un producto por WhatsApp: la plática completa con una base en memoria.
process.env.PRODUCTO_WHATSAPP_ESPERA_MS = "60"
const enviados: string[] = []
let quedan = 200
let tope = 250
let sinEnvio: RegExp | null = null
let bot = true
jest.mock("../whatsapp", () => ({
  T_WA: "hetna_whatsapp",
  enviarTexto: jest.fn(async (_n: string, t: string) => {
    if (sinEnvio?.test(t)) throw new Error("Tope diario")
    enviados.push(t)
  }),
  enviosQueQuedanHoy: () => quedan,
  TOPE_DIA: () => tope,
  normalizarNumero: (n: string) => n,
  bajarMediaWhatsapp: async () => fotoB64,
}))
jest.mock("../whatsapp-bot", () => ({ T_CHAT: "hetna_whatsapp_chat", botActivo: async () => bot, asegurar: async () => null, guardarMsg: async () => null }))
let solicitud: any = null
jest.mock("../solicitud-archivo-whatsapp", () => ({ solicitudAbierta: async () => solicitud }))
let taller: any
jest.mock("../alta-taller", () => ({ servicioTalleres: () => ({ retrieveSeller: async () => taller }), motivoParaNoPublicar: (t: any) => (t.status === "open" ? null : "Tu tienda está en revisión.") }))
jest.mock("../requisitos-vendedor", () => ({ motivoRequisitos: (t: any) => (t.terminos === false ? "Falta aceptar los Términos." : null) }))
const publicados: any[] = []
let falla: Error | null = null
jest.mock("../publicar-rapido", () => ({
  ErrorPublicar: class extends Error {},
  validar: (d: any) => d,
  categoriasParaPublicar: async () => [{ id: "c1", ruta: "Mobiliario › Repisas", final: true }, { id: "c2", ruta: "Mobiliario", final: false }],
  publicarRapido: async (_s: any, seller: string, _m: any, d: any, con: string) => {
    if (falla) throw falla
    await new Promise((ok) => setTimeout(ok, 20))
    publicados.push({ seller, con, ...d })
    return { handle: "repisa-ab12" }
  },
}))
let lectura: (d: any) => any
const lecturas: any[] = []
jest.mock("../producto-whatsapp-ia", () => ({ ...jest.requireActual("../producto-whatsapp-ia"), leerProducto: async (d: any) => (lecturas.push(d), lectura(d)) }))

import sharp from "sharp"
import { atenderProductoWhatsapp, diceSi, esDeCuenta, faltaEn, quiereVender, textoResumen, T_WA_PRODUCTO } from "../producto-whatsapp"
import { loDijo, normalizarLectura, numerosEn, sinNumerosInventados } from "../producto-whatsapp-ia"
import { T_WA_PROPUESTA } from "../propuesta-whatsapp"

type Fila = Record<string, any>
function memoria(tablas: Record<string, Fila[]>) {
  const q = (nombre: string) => {
    const filtros: ((f: Fila) => boolean)[] = []
    const t = () => (tablas[nombre] ||= [])
    const filas = () => t().filter((f) => filtros.every((x) => x(f)))
    const b: any = {
      where: (o: any, op?: any, v?: any) => (filtros.push(typeof o === "string" ? (f) => f[o] < v : (f) => Object.entries(o).every(([k, x]) => f[k] === x)), b),
      limit: () => b,
      select: async () => filas(),
      first: async () => filas()[0] && structuredClone(filas()[0]),
      del: async () => {
        const quitar = new Set(filas())
        tablas[nombre] = t().filter((f) => !quitar.has(f))
        return quitar.size
      },
      update: async (o: Fila) => filas().forEach((f) => Object.assign(f, o)),
      increment: async (k: string, n: number) => filas().forEach((f) => (f[k] = (f[k] || 0) + n)),
      insert: (o: Fila) => ({
        onConflict: (c: string | string[]) => {
          const igual = (f: Fila) => [c].flat().every((k) => f[k] === o[k])
          const nueva = typeof o.datos === "string" ? { ...o, datos: JSON.parse(o.datos) } : { ia: 0, publicados: 0, ...o }
          return {
            merge: async () => void (tablas[nombre] = [...t().filter((f) => !igual(f)), nueva]),
            ignore: async () => void (t().some(igual) || t().push(nueva)),
          }
        },
      }),
    }
    return b
  }
  const k: any = (n: string) => q(n)
  k.schema = { hasTable: async () => true }
  return k
}

const N = "529990000001"
let fotoB64 = ""
let tablas: Record<string, Fila[]>
let knex: any
const borradas: string[] = []
let nFoto = 0
const scope = { resolve: () => ({ createFiles: async () => [{ id: `f${++nFoto}`, url: `https://archivos.prueba/f${nFoto}.jpg` }], deleteFiles: async (ids: string[]) => void borradas.push(...ids) }) }
const alAgente: any[] = []
const manda = (m: any) => atenderProductoWhatsapp(scope, knex, console, { numero: N, tipo: "texto", ...m }, async (x) => void alAgente.push(x.texto || x.tipo))
const espera = (ms = 250) => new Promise((ok) => setTimeout(ok, ms))
const BORRADOR = { titulo: "Repisa flotante de triplay para pared", descripcion: "Repisa de triplay.\n- Material: triplay", categoria_id: "c1", categoria: "Mobiliario › Repisas", precio: 450, existencias: 5, condicion: "nuevo", peso_kg: 3, largo_cm: 40, ancho_cm: 30, alto_cm: 20, sugerencia: "cuánto mide" }
const lee = (b: any = {}, x: any = {}) => ({ motivo: "ninguno", visto: "una repisa", borrador: { ...BORRADOR, ...b }, quitar_fotos: [], foto_principal: null, ...x })

beforeAll(async () => {
  fotoB64 = (await sharp({ create: { width: 60, height: 60, channels: 3, background: "#fff" } }).jpeg().toBuffer()).toString("base64")
  global.fetch = jest.fn(async () => new Response(Buffer.from(fotoB64, "base64"))) as any
})
beforeEach(() => {
  for (const l of [enviados, publicados, lecturas, borradas, alAgente]) l.length = 0
  tablas = { hetna_whatsapp: [{ numero: N, seller_id: "s1", verificado_en: new Date() }] }
  knex = memoria(tablas)
  taller = { status: "open" }
  solicitud = falla = null
  quedan = 200
  tope = 250
  sinEnvio = null
  bot = true
  lectura = () => lee()
})

describe("lo que entiende (puras)", () => {
  it("reconoce cuándo quiere vender y cuándo no", () => {
    for (const t of ["VENDER", "Vender.", "🎤 Quiero publicar un producto", "subir productos", "quiero vender mis productos", "Hola quiero vender en HETNA", "vender", "vEnDeR", "Vendo", "vender 👍", "*vender*", "«Vender»", "Quiero vender algo", "bender", "buenas tardes, quisiera vender aquí por favor", "me gustaría vender un artículo nuevo"]) expect([t, quiereVender(t)]).toEqual([t, true])
    for (const t of ["¿Cuánto cobran por vender?", "quiero publicar una solicitud", "vender piezas de aluminio cuánto cuesta", "hola", "1500, 3 días", "vendo repisas a 450 pesos", "publicar", "¿se puede vender?", "no quiero vender"]) expect([t, quiereVender(t)]).toEqual([t, false])
    expect(diceSi("🎤 Sí.")).toBe(true)
    for (const t of ["sí", "SI", "Si 👍", "sí, por favor", "Sí, está bien", "de acuerdo"]) expect([t, diceSi(t)]).toEqual([t, true])
    for (const t of ["sí pero cambia el precio", "si no", "no", "sí, precio 480", "👍"]) expect([t, diceSi(t)]).toEqual([t, false])
    expect(esDeCuenta("BAJA") && esDeCuenta("Hola HETNA, mi código de verificación es 123456")).toBe(true)
  })
  it("lee números con cifra y con letra", () => {
    expect(numerosEn("$1,500 y 2.5 kg, 30x40x20")).toEqual([1500, 2.5, 30, 40, 20])
    expect(numerosEn("cuatrocientos cincuenta pesos, cinco piezas")).toEqual([450, 5])
    expect(numerosEn("mil doscientos cincuenta")).toEqual([1250])
    expect(numerosEn("dos mil quinientos; treinta y cinco; kilo y medio")).toEqual([2500, 35, 1.5])
    expect(numerosEn("2 mil")).toContain(2000)
    expect(numerosEn("impresión 3D")).toEqual([])
    expect(loDijo(0.5, "pesa 500 gramos", [1, 1000])).toBe(true)
    expect(loDijo(450, "mide media pulgada")).toBe(false)
    expect(loDijo(1, "tengo una")).toBe(true)
  })
  it("quita cifras que el taller nunca dijo", () => {
    const cats = [{ id: "c1", ruta: "Repisas" }]
    const crudo = { titulo: "Repisa de triplay 18 mm de 60 cm", descripcion: "Repisa para pared.\n- Mide 60 cm\n- Soporta 25 kg", categoria: 1, precio: 450, existencias: 9, paquete: "ninguno", peso_kg: 2, largo_cm: 65, ancho_cm: null, alto_cm: null, condicion: "nuevo" }
    const { borrador } = normalizarLectura(crudo, cats, "repisa de 60 cm, 450 pesos, pesa 2000 gramos")
    expect(borrador).toMatchObject({ titulo: "Repisa de triplay de 60 cm", descripcion: "Repisa para pared.\n- Mide 60 cm", categoria_id: "c1", precio: 450, existencias: null, peso_kg: 2, largo_cm: null })
    expect(faltaEn(borrador as any)).toEqual(["existencias", "paquete"])
    expect(normalizarLectura({ ...crudo, paquete: "caja_chica" }, cats, "450, caja chica").borrador).toMatchObject({ peso_kg: 1, largo_cm: 20 })
    expect(normalizarLectura({ ...crudo, categoria: 7 }, cats, "").borrador.categoria_id).toBe("")
    expect(sinNumerosInventados("Figura en impresión 3D", "")).toBe("Figura en impresión 3D")
  })
  it("el resumen completo cabe en un mensaje de WhatsApp", () => {
    const t = textoResumen({ ...BORRADOR, titulo: "t".repeat(120), descripcion: "d".repeat(1500), sugerencia: "s".repeat(160) } as any, Array(10).fill({ blanco: false }))
    expect(t.length).toBeLessThan(3500)
    expect(t).toContain("d".repeat(1500))
  })
})

it("lo que arma el chat pasa la revisión real de Publicar producto", () => {
  const { validar } = jest.requireActual("../publicar-rapido")
  expect(validar({ ...BORRADOR, fotos: ["https://archivos.prueba/f1.jpg"] })).toMatchObject({ precio: 450, existencias: 5, condicion: "nuevo", peso_kg: 3 })
})

describe("la plática", () => {
  it("VENDER → álbum → datos → corrige → SÍ, y un segundo SÍ no publica otra vez", async () => {
    expect(await manda({ texto: "VENDER" })).toBe(true)
    await espera(50)
    await Promise.all([1, 2, 3].map(() => manda({ tipo: "imagen", base64: fotoB64 })))
    await espera()
    expect(enviados).toHaveLength(2) // bienvenida y UNA sola pregunta por el álbum
    expect(enviados[1]).toContain("Recibí 3 fotos")
    expect(enviados[1]).toContain("Precio por pieza")

    lectura = () => lee({ existencias: null })
    await manda({ texto: "repisa de triplay, 450 pesos, caja mediana" })
    await espera()
    expect(lecturas[0].fotos).toHaveLength(3)
    expect(enviados[2]).toContain("Cuántas piezas")
    expect(enviados[2]).not.toContain("Precio por pieza")

    lectura = () => lee()
    await manda({ texto: "🎤 tengo cinco" })
    await espera()
    expect(lecturas[1].fotos).toHaveLength(0) // ya las vio
    expect(lecturas[1].textos).toEqual(["repisa de triplay, 450 pesos, caja mediana", "tengo cinco"])
    expect(enviados[3]).toContain("*Repisa flotante de triplay para pared*")
    expect(enviados[3]).toContain("$450.00")
    expect(publicados).toHaveLength(0)

    await Promise.all([manda({ texto: "Sí" }), manda({ texto: "SÍ" })])
    await espera()
    expect(publicados).toHaveLength(1)
    expect(publicados[0]).toMatchObject({ seller: "s1", con: "whatsapp", precio: 450, existencias: 5 })
    expect(publicados[0].fotos).toHaveLength(3)
    expect(enviados[4]).toContain("/mx/products/repisa-ab12")
    expect(tablas[T_WA_PRODUCTO]).toHaveLength(0)
    expect(borradas).toHaveLength(0)
  })

  const hastaResumen = async () => {
    await manda({ texto: "VENDER" })
    await espera(50)
    await manda({ tipo: "imagen", base64: fotoB64 })
    await espera()
    await manda({ texto: "repisa, 450 pesos, 5 piezas, caja mediana" })
    await espera()
    expect(enviados.at(-1)).toContain("Así quedaría")
  }

  it("un SÍ escrito antes de ver el resumen corregido no publica", async () => {
    await hastaResumen()
    lectura = async () => (await espera(80), lee({ precio: 500 }))
    await manda({ texto: "precio 500" })
    await espera(20)
    await manda({ texto: "sí" })
    await espera()
    expect(publicados).toHaveLength(0)
    expect(enviados.at(-1)).toContain("$500.00")
    await manda({ texto: "sí" })
    await espera()
    expect(publicados[0].precio).toBe(500)
  })

  it("si el resumen no se pudo mandar, un SÍ no publica: se lo vuelve a enseñar", async () => {
    await hastaResumen()
    sinEnvio = /Así quedaría/
    lectura = () => lee({ precio: 900 })
    await manda({ texto: "precio 900" })
    await espera()
    sinEnvio = null
    await manda({ texto: "sí" })
    await espera()
    expect(publicados).toHaveLength(0)
    expect(enviados.at(-1)).toContain("$900.00")
    await manda({ texto: "sí" })
    await espera()
    expect(publicados[0].precio).toBe(900)
  })

  it("una foto suelta no interrumpe si alguien de HETNA tomó el chat o el Agente está apagado", async () => {
    tablas.hetna_whatsapp_chat = [{ numero: N, pausa_hasta: new Date(Date.now() + 3_600_000) }]
    await manda({ tipo: "imagen", mensaje_id: "m1" })
    tablas.hetna_whatsapp_chat = []
    bot = false
    await espera(50)
    await manda({ tipo: "imagen", mensaje_id: "m2" })
    await espera()
    expect(enviados).toHaveLength(0)
    expect(alAgente).toEqual(["imagen", "imagen"])
  })

  it("foto sin texto: pregunta primero; SÍ empieza y otra cosa la suelta al Agente", async () => {
    const antes = nFoto
    await manda({ tipo: "imagen", mensaje_id: "m1" })
    await espera()
    expect(enviados[0]).toContain("¿Es un producto que quieres vender")
    expect(nFoto).toBe(antes) // todavía no se guarda nada público
    await manda({ texto: "sí" })
    await espera()
    expect(enviados[1]).toContain("Recibí 1 foto.")
    await manda({ texto: "cancelar" })
    await espera()
    expect(borradas).toHaveLength(1)

    await manda({ tipo: "imagen", mensaje_id: "m2" })
    await espera()
    await manda({ texto: "¿tienen esta fresa?" })
    await espera()
    expect(alAgente).toEqual(["imagen", "¿tienen esta fresa?"])
    expect(tablas[T_WA_PRODUCTO]).toHaveLength(0)
  })

  it("no se mete con lo demás: solicitudes, verificación, BAJA, propuestas y números sin taller", async () => {
    solicitud = { id: "sol" }
    await manda({ tipo: "imagen", mensaje_id: "m1" })
    await espera()
    expect(alAgente).toEqual(["imagen"])
    solicitud = null
    tablas.hetna_whatsapp[0].esperando_fotos = true
    expect(await manda({ tipo: "imagen" })).toBe(false)
    expect(await manda({ texto: "hola" })).toBe(false)
    await hastaResumen()
    expect(await manda({ texto: "BAJA" })).toBe(false)
    await manda({ texto: "1500, 3 días" })
    await espera()
    expect(alAgente.at(-1)).toBe("1500, 3 días")
    // propuesta pendiente más nueva que el producto: el SÍ es de la propuesta
    tablas[T_WA_PROPUESTA] = [{ numero: N, created_at: new Date() }]
    await manda({ texto: "sí" })
    await espera()
    expect(alAgente.at(-1)).toBe("sí")
    expect(publicados).toHaveLength(0)
    tablas.hetna_whatsapp[0].seller_id = null
    expect(await manda({ texto: "VENDER" })).toBe(false)
  })

  it("una pregunta ajena a media publicación va al Agente y no ensucia el borrador", async () => {
    await hastaResumen()
    lectura = () => lee({}, { motivo: "otra_cosa" })
    await manda({ texto: "¿cuándo me depositan?" })
    await espera()
    expect(alAgente).toEqual(["¿cuándo me depositan?"])
    expect(tablas[T_WA_PRODUCTO][0].datos.textos).toHaveLength(1)
  })

  it("quien no puede publicar, el tope del día y la reserva de mensajes lo frenan", async () => {
    taller = { status: "pending" }
    await manda({ texto: "VENDER" })
    await espera(50)
    expect(enviados).toEqual(["Tu tienda está en revisión."])
    taller = { status: "open" }
    tablas.hetna_wa_producto_uso = [{ seller_id: "s1", dia: new Date().toISOString().slice(0, 10), ia: 0, publicados: 10 }]
    await manda({ texto: "VENDER" })
    await espera(50)
    expect(enviados[1]).toContain("Hoy ya publicaste 10")
    tablas.hetna_wa_producto_uso = []
    quedan = 20
    await manda({ texto: "VENDER" })
    await espera(50)
    expect(enviados[2]).toContain("Hoy ya no puedo")
    expect(tablas[T_WA_PRODUCTO] || []).toHaveLength(0)
  })

  it("con un tope diario bajo la reserva se achica: no frena desde el primer mensaje", async () => {
    tope = quedan = 50
    await manda({ texto: "Vender" })
    await espera(50)
    expect(enviados[0]).toContain("Vamos a publicar tu producto")
    await manda({ texto: "cancelar" })
    await espera(50)
    quedan = 14
    await manda({ texto: "Vender" })
    await espera(50)
    expect(enviados.at(-1)).toContain("Hoy ya no puedo")
  })

  it("si publicar falla conserva todo, no reintenta solo y no borra sus fotos", async () => {
    await hastaResumen()
    falla = new Error("se cayó la base")
    await Promise.all([manda({ texto: "sí" }), manda({ texto: "sí" })])
    await espera()
    expect(enviados.filter((t) => t.includes("No pude terminar"))).toHaveLength(1)
    falla = null
    await manda({ texto: "sí" })
    await espera()
    expect(publicados).toHaveLength(1)
  })

  it("quita la foto que pide y nunca publica archivos digitales", async () => {
    await manda({ texto: "VENDER" })
    await espera(50)
    await Promise.all([1, 2].map(() => manda({ tipo: "imagen", base64: fotoB64 })))
    await espera()
    lectura = () => lee({}, { quitar_fotos: [2] })
    await manda({ texto: "repisa 450, 5 piezas, caja mediana, quita la foto 2" })
    await espera()
    expect(tablas[T_WA_PRODUCTO][0].datos.fotos).toHaveLength(1)
    expect(borradas).toHaveLength(1)
    lectura = () => lee({}, { motivo: "digital_o_servicio" })
    await manda({ texto: "es el DXF descargable" })
    await espera()
    expect(tablas[T_WA_PRODUCTO]).toHaveLength(0)
    expect(enviados.at(-1)).toContain("sólo publico productos físicos")
  })
})

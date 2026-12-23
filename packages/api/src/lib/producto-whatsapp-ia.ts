// La parte de IA de «publicar un producto por WhatsApp» (lib/producto-whatsapp):
// ve las fotos, entiende lo que escribió el taller (precio, piezas, paquete…) y
// redacta título, descripción y categoría con las palabras que busca la gente.
//
// Regla: la IA no pone cifras. Precio, existencias, peso y medidas sólo valen si
// el número está en lo que escribió el taller; un renglón de la descripción con
// un número que nadie dijo se quita. Y nada sale sin el SÍ del taller.
import Anthropic from "@anthropic-ai/sdk"

import { IA_MODELO, modeloIA } from "./ia-modelo"

// Los mismos paquetes de la pantalla Publicar producto (apps/vendor/src/routes/publicar)
export const PAQUETES = {
  sobre: { nombre: "Sobre", peso_kg: 0.5, largo_cm: 30, ancho_cm: 25, alto_cm: 3 },
  caja_chica: { nombre: "Caja chica", peso_kg: 1, largo_cm: 20, ancho_cm: 15, alto_cm: 10 },
  caja_mediana: { nombre: "Caja mediana", peso_kg: 3, largo_cm: 40, ancho_cm: 30, alto_cm: 20 },
  caja_grande: { nombre: "Caja grande", peso_kg: 10, largo_cm: 60, ancho_cm: 40, alto_cm: 40 },
} as const

export type Borrador = {
  titulo: string
  descripcion: string
  categoria_id: string
  categoria: string
  precio: number | null
  existencias: number | null
  condicion: "nuevo" | "usado" | "reacondicionado"
  peso_kg: number | null
  largo_cm: number | null
  ancho_cm: number | null
  alto_cm: number | null
  sugerencia: string
}
export type Motivo = "ninguno" | "otra_cosa" | "digital_o_servicio" | "varias_medidas" | "prohibido" | "no_se_ve"
export type LecturaProducto = { motivo: Motivo; visto: string; borrador: Borrador; quitar_fotos: number[]; foto_principal: number | null }

type Categoria = { id: string; ruta: string }

// ── Números que sí dijo el taller ────────────────────────────────────────────

const LETRA: Record<string, number> = {
  dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
  dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70,
  ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600,
  setecientos: 700, ochocientos: 800, novecientos: 900, docena: 12,
}

/** Números dichos con letra (los audios): "mil doscientos cincuenta" → 1250. Pura. */
export function numerosConLetra(texto: string): number[] {
  const out: number[] = []
  let suma: number | null = null
  const cerrar = () => {
    if (suma !== null) out.push(suma)
    suma = null
  }
  const palabras = String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]+|\S/g) || []
  palabras.forEach((p, i) => {
    const v = LETRA[p] ?? LETRA[p.replace(/as$/, "os")]
    if (v !== undefined) {
      // "cuatrocientos cincuenta" se suma; "cinco diez" son dos números
      if (suma !== null && !(suma % (v < 10 ? 10 : v < 100 ? 100 : 1000) === 0)) cerrar()
      suma = (suma ?? 0) + v
    } else if (p === "mil") suma = (suma || 1) * 1000
    else if (/^medi[oa]$/.test(p)) {
      if (palabras[i - 1] === "y") suma = (suma ?? 1) + 0.5 // "kilo y medio", "dos y medio"
      else cerrar(), (suma = 0.5)
      cerrar()
    } else if (p === "uno" && suma !== null && suma >= 30) suma += 1
    else if (p !== "y" && !(/^(kilos?|metros?)$/.test(p) && palabras[i + 1] === "y")) cerrar()
  })
  cerrar()
  return out
}

/** Los números de un texto: "$1,500", "2.5 kg", "30x40", "2 mil", "cuatrocientos". Pura. */
export function numerosEn(texto: string): number[] {
  const t = String(texto || "").replace(/\b([23])\s?d\b/gi, " ") // "3D" no es una cifra
  const out = numerosConLetra(t)
  for (const m of t.matchAll(/(\d[\d.,]*)(\s*(?:mil|k)\b)?/gi)) {
    const crudo = m[1].replace(/[.,]+$/, "")
    const n = Number(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(crudo) ? crudo.replace(/,/g, "") : crudo.replace(",", "."))
    if (!Number.isFinite(n)) continue
    out.push(n)
    if (m[2]) out.push(n * 1000)
  }
  return out
}

/** ¿Ese número salió del taller? `escalas` admite cambio de unidad (gramos → kilos). Pura. */
export function loDijo(n: number, texto: string, escalas: number[] = [1]): boolean {
  if (n === 1 && /\bun[oa]?\b/i.test(texto)) return true
  const dichos = numerosEn(texto)
  return escalas.some((e) => dichos.some((d) => Math.abs(d - n * e) < 0.001))
}

/** Quita de la descripción los renglones con números que nadie dijo. Pura. */
export function sinNumerosInventados(texto: string, fuente: string): string {
  return String(texto || "")
    .split(/\r?\n/)
    .filter((l) => numerosEn(l).every((n) => loDijo(n, fuente)))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

const recortar = (t: string, max: number) => {
  if (t.length <= max) return t
  const c = t.slice(0, max)
  const corte = Math.max(c.lastIndexOf("\n"), c.lastIndexOf(". ") + 1)
  return c.slice(0, corte > max / 2 ? corte : c.lastIndexOf(" ")).trim()
}

/** Lo que regresó la IA → borrador con sólo lo que el taller dijo. Pura. */
export function normalizarLectura(d: any, categorias: Categoria[], fuente: string): LecturaProducto {
  const txt = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\*+/g, "").trim() : "").slice(0, n)
  const num = (v: unknown, escalas?: number[]) => {
    const n = typeof v === "number" ? v : NaN
    return n > 0 && loDijo(n, fuente, escalas) ? n : null
  }
  const paquete = PAQUETES[d?.paquete as keyof typeof PAQUETES]
  const visto = txt(d?.visto, 600)
  let titulo = txt(d?.titulo, 200).replace(/\s+/g, " ")
  // Un número que nadie dijo en el título: fuera, con su unidad
  for (const m of titulo.match(/\d[\d.,]*(?!\s?d\b)\s*(?:(?:mm|cm|m|kg|g|pzas?|piezas)\b|"|%)?/gi) || []) {
    if (!numerosEn(m).every((n) => loDijo(n, fuente))) titulo = titulo.replace(m, " ").replace(/\s+/g, " ").trim()
  }
  const cat = categorias[Math.round(Number(d?.categoria)) - 1]
  const cm = [1, 10, 0.01]
  const medidas = paquete
    ? { peso_kg: paquete.peso_kg, largo_cm: paquete.largo_cm, ancho_cm: paquete.ancho_cm, alto_cm: paquete.alto_cm }
    : { peso_kg: null, largo_cm: null, ancho_cm: null, alto_cm: null }
  const motivos: Motivo[] = ["ninguno", "otra_cosa", "digital_o_servicio", "varias_medidas", "prohibido", "no_se_ve"]
  return {
    motivo: motivos.includes(d?.motivo) ? d.motivo : "ninguno",
    visto,
    borrador: {
      titulo: recortar(titulo, 120),
      descripcion: recortar(sinNumerosInventados(txt(d?.descripcion, 4000), fuente), 1500),
      categoria_id: cat?.id || "",
      categoria: cat?.ruta || "",
      precio: num(d?.precio),
      existencias: (() => {
        const n = num(d?.existencias)
        return n && n >= 1 ? Math.floor(n) : null
      })(),
      condicion: ["usado", "reacondicionado"].includes(d?.condicion) ? d.condicion : "nuevo",
      // Lo que midió el taller manda sobre el paquete común
      peso_kg: num(d?.peso_kg, [1, 1000]) ?? medidas.peso_kg,
      largo_cm: num(d?.largo_cm, cm) ?? medidas.largo_cm,
      ancho_cm: num(d?.ancho_cm, cm) ?? medidas.ancho_cm,
      alto_cm: num(d?.alto_cm, cm) ?? medidas.alto_cm,
      sugerencia: txt(d?.sugerencia, 160),
    },
    quitar_fotos: (Array.isArray(d?.quitar_fotos) ? d.quitar_fotos : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0),
    foto_principal: Number.isInteger(d?.foto_principal) && d.foto_principal > 0 ? d.foto_principal : null,
  }
}

// ── Llamada ──────────────────────────────────────────────────────────────────

const NUM = { anyOf: [{ type: "number" }, { type: "null" }] }
const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["motivo", "visto", "titulo", "descripcion", "categoria", "precio", "existencias", "condicion", "paquete", "peso_kg", "largo_cm", "ancho_cm", "alto_cm", "quitar_fotos", "foto_principal", "sugerencia"],
  properties: {
    motivo: { type: "string", enum: ["ninguno", "otra_cosa", "digital_o_servicio", "varias_medidas", "prohibido", "no_se_ve"] },
    visto: { type: "string" },
    titulo: { type: "string" },
    descripcion: { type: "string" },
    categoria: { type: "integer" },
    precio: NUM,
    existencias: NUM,
    condicion: { type: "string", enum: ["nuevo", "usado", "reacondicionado"] },
    paquete: { type: "string", enum: ["sobre", "caja_chica", "caja_mediana", "caja_grande", "ninguno"] },
    peso_kg: NUM,
    largo_cm: NUM,
    ancho_cm: NUM,
    alto_cm: NUM,
    quitar_fotos: { type: "array", items: { type: "integer" } },
    foto_principal: { anyOf: [{ type: "integer" }, { type: "null" }] },
    sugerencia: { type: "string" },
  },
}

const INSTRUCCIONES = `Ayudas a un taller o vendedor mexicano a publicar UN producto físico en la tienda en línea HETNA CNC, por WhatsApp. Recibes las fotos (o lo que ya viste en ellas), todo lo que el vendedor ha escrito y el borrador anterior si lo hay. Regresa el borrador completo y actualizado: si el vendedor corrige algo, manda lo último que dijo y lo demás se queda como estaba.

Datos que dice el vendedor (si no los dijo, null; nunca los calcules ni los supongas por la foto):
- precio: por pieza, en pesos, con IVA. existencias: cuántas piezas tiene.
- paquete: sólo si nombró uno (sobre, caja chica, caja mediana, caja grande); si no, "ninguno". peso_kg, largo_cm, ancho_cm, alto_cm: del paquete ya empacado, sólo si los dio (convierte gramos a kilos y mm o m a cm). Las medidas del producto NO son las del paquete.
- condicion: "nuevo" si no dice otra cosa.

Lo que redactas tú, en español de México, para que la gente lo encuentre en Google y se anime a comprar:
- titulo: de 40 a 90 letras. Empieza con el nombre con que la gente lo busca, luego material, medida o uso si se conocen. Sin mayúsculas sostenidas, sin signos de admiración, sin "oferta" ni "el mejor".
- descripcion: texto simple, sin markdown, de 80 a 180 palabras. Un párrafo de qué es y para qué sirve, luego renglones con "- " para material, medidas, qué incluye y usos, y al final a quién le sirve. Usa de forma natural los sinónimos con que se busca. No menciones precio, existencias ni envío: la tienda ya los muestra.
- categoria: el número de la lista que mejor le queda.
- sugerencia: el dato que más falta para vender (por ejemplo "de qué material es" o "cuánto mide"), en pocas palabras; vacío si está completo.

Nunca inventes: ni medidas, ni material, ni marca, ni compatibilidad, ni garantía, ni certificaciones, ni descuentos. Si algo no lo dijo el vendedor ni se lee claramente en la foto, no lo pongas. El material y el acabado que sólo se suponen por la foto no se afirman.

- visto: en una o dos frases, qué se ve en las fotos y qué texto o marca se lee en el producto. Si no te llegan fotos, repite lo que ya habías visto.
- quitar_fotos / foto_principal: sólo si el vendedor lo pide, con el número de la foto (la primera es 1).
- motivo: "otra_cosa" si su ÚLTIMO mensaje no tiene que ver con publicar este producto (una pregunta de su cuenta, un pedido, un saludo suelto); "digital_o_servicio" si lo que vende es un archivo o un servicio y no un objeto; "varias_medidas" si quiere varias medidas o modelos con precios distintos en la misma publicación; "prohibido" si son armas, drogas, medicinas, contenido sexual, animales o copias de marca; "no_se_ve" si en ninguna foto se distingue un producto; en cualquier otro caso "ninguno".`

let ia: Anthropic | null = null

export async function leerProducto(d: {
  fotos: string[] // JPEG en base64; vacío si ya se vieron
  visto: string
  textos: string[]
  borrador: Borrador | null
  categorias: Categoria[]
}): Promise<LecturaProducto> {
  ia ??= new Anthropic()
  const previo = d.borrador ? { ...d.borrador, categoria_id: undefined, sugerencia: undefined } : null
  const r: any = await ia.beta.messages.create(
    {
      ...modeloIA(IA_MODELO()),
      max_tokens: 6000,
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA as Record<string, unknown> } },
      system: INSTRUCCIONES,
      messages: [
        {
          role: "user",
          content: [
            ...d.fotos.map((data) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } })),
            {
              type: "text",
              text:
                `Categorías:\n${d.categorias.map((c, i) => `${i + 1}. ${c.ruta}`).join("\n")}\n\n` +
                (d.visto ? `Lo que ya viste en las fotos: ${d.visto}\n\n` : "") +
                (previo ? `Borrador anterior: ${JSON.stringify(previo)}\n\n` : "") +
                `Mensajes del vendedor, del primero al último:\n${d.textos.map((t, i) => `${i + 1}) """${t}"""`).join("\n") || "(todavía no escribe nada)"}`,
            },
          ],
        },
      ],
    } as any,
    { timeout: 45_000, maxRetries: 1 }
  )
  if (r.stop_reason === "refusal" || r.stop_reason === "max_tokens") throw new Error(`la IA no terminó (${r.stop_reason})`)
  const texto = (r.content || []).flatMap((b: any) => (b.type === "text" ? [b.text] : [])).join("")
  const crudo = JSON.parse(texto)
  if (!crudo.visto) crudo.visto = d.visto
  // Lo que se lee en el producto ("6 mm" impreso) también cuenta; el precio y las piezas, sólo del vendedor
  const l = normalizarLectura(crudo, d.categorias, d.textos.join("\n"))
  const conFoto = normalizarLectura(crudo, d.categorias, `${d.textos.join("\n")}\n${crudo.visto}`)
  return { ...l, borrador: { ...l.borrador, titulo: conFoto.borrador.titulo, descripcion: conFoto.borrador.descripcion } }
}

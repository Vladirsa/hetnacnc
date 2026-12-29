// @ts-nocheck
// Estudio diario de HETNA: un video vertical al día para YouTube Shorts,
// Instagram Reels, TikTok y Facebook, hecho por una cadena de "agentes":
//
//   2. Guionista  — Claude escribe el guion con gancho en el primer segundo,
//                   usando fórmulas de copywriting (AIDA, FAB, titulares, CTA),
//                   lo aprendido en redes y las notas del analista de retención.
//                   Días de novela (mar/jue/sáb): "El Taller", historia FICTICIA
//                   con personajes fijos; los demás días, video educativo.
//   3. Voz        — narración (RunPod o voz local, la misma de la Fábrica).
//   4. Animador   — cada escena: imagen de arranque (FLUX) + animación con IA de
//                   video (MiniMax H3 Max Turbo en fal.ai). Toma y movimiento de
//                   cámara distintos en cada escena; no repite tomas recientes.
//   6. Publicador — arma el corto (subtítulos animados, música, gancho en
//                   pantalla) y lo deja en el Social Hub con título SEO,
//                   descripción y la hora que mejor ha funcionado.
//
// Gasto: cada video cuesta centavos de dólar (imagen ~0.04 + video ~0.0375 por
// segundo); hay un tope diario (ESTUDIO_TOPE_USD, por omisión 3) y si se
// pasa, no se hace. Llave: FAL_KEY en el .env del backend.
import Anthropic from "@anthropic-ai/sdk"
import fs from "fs"
import os from "os"
import path from "path"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { STORE_URL, nuevoId } from "../licitacion"
import { T_POST, asegurarSocial, crearPublicacion, dentroDeHorario, horaEn, iaSocial, leerConfig, zonaDe } from "../social-hub"
import { aprendizaje } from "../social-estadisticas"
import { modeloIA } from "../ia-modelo"
import { musicaAlAzar, subir } from "./index"
import { vozPara } from "./promociones"
import { carpetaFuentes } from "./render"
import { assKaraoke, correr, ffmpegDisponible } from "./video"
import { paraVoz } from "./hyperframes"
import { fal } from "./fal"
import { INSTRUCCION_CURIOSIDAD, candidatosCuriosidad, reglasCuriosidad, revisarCuriosidad } from "./estudio-curiosidad"
import { calificarVideo, escenaHiggsfield, motorHiggsfield } from "./higgsfield"

export const T_ESTUDIO = "hetna_estudio"
const FAL = () => (process.env.FAL_KEY || "").trim()
export const estudioListo = () => !!FAL() && iaSocial() && ffmpegDisponible()
/** La ruta casi gratis (clips reales) sólo necesita la IA del guion y FFmpeg. */
export const estudioRealListo = () => iaSocial() && ffmpegDisponible()
// 3 USD al día: un video de 7 escenas con H3 Max cuesta ≈ 1.9 USD
const TOPE_USD = () => Number(process.env.ESTUDIO_TOPE_USD || 3)
const MODELO_IMAGEN = () => process.env.ESTUDIO_MODELO_IMAGEN || "fal-ai/flux-pro/v1.1"
// H3 Max completo (23 nov 2026): más detalle en humo, chispas y metal que Turbo, al doble de precio por segundo (US$0.0375 vs 0.01875)
const MODELO_VIDEO = () => process.env.ESTUDIO_MODELO_VIDEO || "minimax/h3-max/image-to-video"
const USD_IMAGEN = 0.04
const USD_VIDEO_SEG = 0.05 // H3 Max: tarifa base de fal por segundo (23 dic 2026)

// ---------------------------------------------------------------------
// Fórmulas (de las guías de copywriting que dio el dueño)
// ---------------------------------------------------------------------

export const FORMULAS = {
  estructuras: [
    "AIDA: Atención (gancho con el problema) → Interés (detalles, historia o preguntas) → Deseo (cómo cambia su vida, beneficios) → Acción (qué hacer ahora).",
    "FAB: Característica (qué es) → Ventaja (qué hace mejor) → Beneficio (qué gana la persona).",
    "PAS: Problema → Agitación (por qué duele, cuánto cuesta) → Solución.",
    "Antes / Después / Puente: cómo estaba, cómo está ahora, qué lo cambió.",
  ],
  titulares: [
    "X técnicas/trucos/secretos de [rubro] que todo [público] debería conocer",
    "¿No quieres [miedo o problema]? [verbo] [solución]",
    "¿Quieres [resultado deseado]? [verbo] [producto]",
    "No necesitas [objeción] para [resultado deseado]",
    "El/La [producto] que te ayudará a [beneficio]",
    "[Beneficio] en [tiempo] con [producto]",
    "Si no [acción] ahora, vas a [resultado no deseado]",
    "El/La [producto] [3 adjetivos] para [beneficio]",
    "El/La [producto] [adjetivo] para [público ideal]",
    "[Verbo] el/la [producto] que [beneficio]",
  ],
  ganchos: [
    "Error que cuesta dinero: «Si tu fresa hace esto, estás tirando dinero»",
    "Pregunta directa: «¿Sabías que…?»",
    "Resultado primero: mostrar la pieza terminada y luego cómo se hizo",
    "Contradicción: «Todos lo hacen así… y está mal»",
    "Número concreto: «3 ajustes que…»",
    "Suspenso de novela: «Ese día en el taller nadie esperaba lo que pasó…»",
  ],
  cta: [
    "Cotiza gratis tu pieza en hetnacnc.com",
    "Guarda este video para no perderlo",
    "¿Qué otro tip agregarías? Te leo en los comentarios",
    "Síguenos para la siguiente parte",
    "Prueba gratis el Cotizador desde la liga del perfil",
    "Etiqueta a alguien del taller que necesita ver esto",
    "¿Conocías este truco?",
    "Activa las notificaciones para el próximo capítulo",
  ],
}

// Personajes FIJOS de la novela (ficción). La descripción visual es la misma en
// todas las escenas para que se vean consistentes.
export const PERSONAJES = [
  { nombre: "Don Chuy", rol: "maestro tornero y fresador, 58 años, 30 años de oficio", visual: "Mexican man in his late 50s, grey mustache, short grey hair, navy blue work overalls, safety glasses on forehead, strong hands" },
  { nombre: "Vale", rol: "ingeniera de diseño CAD/CAM, 28 años, recién llegada", visual: "Mexican woman in her late 20s, dark hair in a ponytail, black-framed glasses, grey company polo shirt, holding a tablet" },
  { nombre: "Beto", rol: "aprendiz de 19 años, curioso y a veces impulsivo", visual: "young Mexican man around 19, black baseball cap backwards, orange safety vest over a white t-shirt, slim build" },
  { nombre: "Doña Mari", rol: "dueña del taller, 47 años, sabe de números y clientes", visual: "Mexican woman in her late 40s, shoulder-length wavy hair, denim shirt, reading glasses hanging from a cord, confident posture" },
]

export const OFERTAS = [
  "Publicar gratis tu pieza en hetnacnc.com/mx/cotizar: varios talleres de tu zona te cotizan y eliges; pago protegido",
  "HETNA Cotizador para talleres: subes tu DXF y sale el precio con tus costos; empieza gratis (5 cotizaciones al mes) o prueba 14 días",
  "Registro gratis para talleres CNC: recibe solicitudes de trabajo de tu zona y cotiza gratis",
  "HETNA 3D Studio: de foto a modelo 3D y de SVG a STL para imprimir o tallar; el primero del mes es gratis",
  "Tienda HETNA: diseños listos para cortar (DXF, STL) y productos de talleres mexicanos, con pago protegido",
  "Calculadora CNC gratis: RPM, avance y potencia para router, láser, fibra, plasma e impresión 3D",
]
export const ofertaDelDia = (d = new Date()) => OFERTAS[Math.floor(Date.parse(diaMx(d)) / 86_400_000) % OFERTAS.length]

const CAMARAS = ["slow push-in", "slow dolly left", "orbit around the subject", "low angle tilt up", "overhead top-down slow rotation", "close-up macro with shallow depth of field", "handheld follow shot", "rack focus from foreground to subject", "slow pull-back reveal", "side tracking shot"]

const LUGAR = "a real small CNC machine shop in Mexico: CNC router, fiber laser, lathe, metal shavings, workbenches, warm practical lights, realistic, cinematic, 35mm film look, vertical 9:16"

// ---------------------------------------------------------------------
// Tabla
// ---------------------------------------------------------------------

let lista = false
export async function asegurarEstudio(knex: any) {
  if (lista) return
  await asegurarSocial(knex)
  if (!(await knex.schema.hasTable(T_ESTUDIO))) {
    await knex.schema.createTable(T_ESTUDIO, (t: any) => {
      t.text("id").primary()
      t.text("dia").notNullable() // YYYY-MM-DD (México)
      t.text("tipo") // educativo | novela
      t.text("estado").defaultTo("haciendo") // haciendo | listo | error
      t.jsonb("guion")
      t.jsonb("escenas")
      t.decimal("costo_usd", 8, 3).defaultTo(0)
      t.text("post_id")
      t.text("video_url")
      t.text("error")
      t.timestamp("created_at").defaultTo(knex.fn.now())
      t.timestamp("updated_at").defaultTo(knex.fn.now())
    })
  }
  // Notas del analista de retención (fase 2) para el guionista
  if (!(await knex.schema.hasTable("hetna_estudio_nota"))) {
    await knex.schema.createTable("hetna_estudio_nota", (t: any) => {
      t.increments("id").primary()
      t.text("nota").notNullable()
      t.text("fuente")
      t.timestamp("created_at").defaultTo(knex.fn.now())
    })
  }
  lista = true
}

export const diaMx = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(d)
const diaSemanaMx = (d = new Date()) => new Date(`${diaMx(d)}T12:00:00Z`).getUTCDay()
export const tocaNovela = (d = new Date()) => [2, 4, 6].includes(diaSemanaMx(d))

// ---------------------------------------------------------------------
// fal.ai (cola: se manda, se espera y se recoge)
// ---------------------------------------------------------------------

export { fal }

// ---------------------------------------------------------------------
// 2. Guionista
// ---------------------------------------------------------------------

const S = (d = "") => ({ type: "string", description: d })
const ESQUEMA = {
  type: "object", additionalProperties: false,
  required: ["tema", "titulo_seo", "descripcion", "hashtags", "gancho_pantalla", "escenas", "cta", "resumen_capitulo"],
  properties: {
    tema: S("tema en 5 a 10 palabras"),
    titulo_seo: S("título para YouTube, máximo 70 caracteres, palabra clave al inicio, sin clickbait falso"),
    descripcion: S("descripción para YouTube/Facebook: 2 a 4 líneas con palabras clave y {{liga}} al final"),
    hashtags: { type: "array", items: S() },
    gancho_pantalla: S("texto grande del primer segundo, máximo 6 palabras"),
    escenas: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["narracion", "toma", "personajes", "rotulo"],
        properties: {
          narracion: S("lo que dice la voz en esta escena: 5 a 12 palabras, una sola idea, frase corta y hablada"),
          toma: S("descripción VISUAL de la toma en inglés para la IA de video: qué se ve, acción, encuadre. Sin texto ni letreros en pantalla."),
          personajes: { type: "array", items: S("nombre exacto del personaje que aparece") },
          rotulo: S("Casi siempre cadena vacía \"\": etiqueta de 1 a 3 palabras si esta escena abre una parte de la historia (El problema, La causa, La solución, Paso 1, El resultado, Consejo)"),
        },
      },
    },
    cta: S("llamada a la acción final, una frase"),
    resumen_capitulo: S("si es novela: resumen de 1 a 2 líneas de lo que pasó, para el siguiente capítulo; si no, vacío"),
  },
}

// Rótulos del motor de diseño: los escribe el guionista en la misma llamada y se revisan al recibirlos
export const REGLAS_ROTULO =
  "Rótulos (campo «rotulo» de cada escena, opcional): una etiqueta de 1 a 3 palabras que se ve en pantalla cuando la escena ABRE una parte de la historia, por ejemplo «El problema», «La causa», «La solución», «Paso 1», «El resultado» o «Consejo». " +
  "La mayoría de las escenas NO llevan rótulo: déjalo vacío. Máximo 3 rótulos por video. Nunca en la escena 1 (el gancho) ni en la última (la llamada a la acción). " +
  "El rótulo debe corresponder a lo que dice esa escena. Sin precios, cifras, porcentajes, promesas, ofertas ni nombres de marca; el único número permitido es el del paso («Paso 1», «Paso 2»)."

/** Deja en cada escena sólo el rótulo que pasa la revisión (motor-diseno.ts); sin rótulo, quita el campo. */
export function conRotulos<T extends { rotulo?: unknown }>(escenas: T[]): T[] {
  const r: string[] = require("./motor-diseno").limpiarRotulos(escenas)
  return escenas.map((e, i) => { const { rotulo, ...x } = e as any; return (r[i] ? { ...x, rotulo: r[i] } : x) as T })
}

/** Lo que se le pide al guionista con cada tipo de gancho, por clave (los de siempre y los de curiosidad). */
export function instruccionGancho(clave: string): string {
  const i = require("./estudio-aprendizaje").GANCHOS.indexOf(clave)
  return i >= 0 ? FORMULAS.ganchos[i] : INSTRUCCION_CURIOSIDAD[clave] || ""
}

let ia: Anthropic | null = null
export async function guionista(knex: any, tipo: "educativo" | "novela", o: { real?: boolean; variantes?: number; curiosidad?: boolean; por_tema?: Record<string, number>; idea?: any } = {}) {
  ia ??= new Anthropic()
  // Tema y tipo de gancho del día según lo que ha funcionado (estudio-aprendizaje.ts); la novela sigue su historia
  const A = require("./estudio-aprendizaje")
  const nVar = Math.max(1, Math.min(A.MAX_VARIANTES, Number(o.variantes) || 1))
  // Modo «Curiosidad y problemas» (estudio-curiosidad.ts): sólo clips reales; la idea que eligió el dueño trae su tema y su gancho
  const curiosidad = !!o.real && tipo !== "novela" && (!!o.curiosidad || !!o.idea)
  let hoy = tipo === "novela" ? null : await A.temaDelDia(knex, undefined, nVar, { curiosidad, por_tema: o.por_tema }).catch(() => null)
  if (curiosidad && o.idea) {
    const validos = candidatosCuriosidad(o.idea.tema, o.por_tema)
    // Si ya no hay clips para su gancho (rescate), se cuenta con otro
    const suyo = validos.includes(o.idea.tipo_gancho) ? o.idea.tipo_gancho : validos[0]
    const otros = [...(hoy?.ganchos || []), ...validos].filter((x, i, xs) => x !== suyo && validos.includes(x) && xs.indexOf(x) === i)
    hoy = { tema: o.idea.tema, gancho: suyo, modo: "idea", ganchos: [suyo, ...otros].slice(0, nVar) }
  }
  // Tres ganchos por video: las aperturas alternativas salen en la MISMA llamada que el guion
  const extra: string[] = (hoy?.ganchos || []).slice(1, nVar)
  const esquema = extra.length
    ? {
        ...ESQUEMA, required: [...ESQUEMA.required, "aperturas"],
        properties: {
          ...ESQUEMA.properties,
          aperturas: {
            type: "array",
            items: {
              type: "object", additionalProperties: false, required: ["estilo", "narracion", "pantalla"],
              properties: { estilo: { type: "string", enum: extra }, narracion: S("lo que dice la voz en vez de la escena 1: 5 a 12 palabras, máximo 3 segundos"), pantalla: S("texto grande del primer segundo para esta apertura, máximo 6 palabras") },
            },
          },
        },
      }
    : ESQUEMA
  const recientes = await knex(T_ESTUDIO).whereIn("estado", ["listo", "haciendo"]).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).orderBy("created_at", "desc").limit(30).select("tipo", "guion")
  const temas = recientes.map((r: any) => r.guion?.tema).filter(Boolean)
  const tomas = recientes.flatMap((r: any) => (r.guion?.escenas || []).map((e: any) => e.toma)).slice(0, 60)
  const capitulos = recientes.filter((r: any) => r.tipo === "novela" && r.guion?.resumen_capitulo).map((r: any) => r.guion.resumen_capitulo).slice(0, 6).reverse()
  const notas = await knex("hetna_estudio_nota").orderBy("created_at", "desc").limit(8).pluck("nota").catch(() => [])
  const aprendido = (await aprendizaje(knex, 60).catch(() => null))?.resumen?.slice(0, 6) || []
  const ideas = await require("./estudio-datos").ideasParaGuion(knex).catch(() => ({ tendencias: [], referencias: [] }))
  const sistema =
    "Eres el guionista de videos cortos verticales de HETNA CNC (marketplace mexicano de fabricación CNC: tienda, talleres que cotizan piezas, Cotizador para talleres, herramientas 3D). " +
    (o.real
      ? "Escribe en español de México, natural y hablado, con ritmo rápido de Shorts. Duración total 20 a 30 segundos: SOLO 4 o 5 escenas. Escena 1 = gancho de máximo 3 segundos (una pregunta o un problema concreto). Escenas 2 a 4 = dos o tres golpes rápidos y útiles. Última escena = la llamada a la acción.\n\n"
      : "Escribe en español de México, natural y hablado, con ritmo rápido de Shorts. Duración total 20 a 32 segundos: de 6 a 9 escenas cortas (2 a 4 segundos cada una).\n\n") +
    "REGLA DE ORO: el primer segundo atrapa. La escena 1 abre con el gancho (sin saludos, sin «hola», sin «en este video»). Cada escena deja una pregunta abierta para que sigan viendo.\n" +
    "Enseña algo útil y verdadero de CNC, corte láser, router, plasma, impresión 3D, materiales, costos o cómo cobrar en un taller. Nunca inventes datos técnicos dudosos, precios, clientes ni testimonios.\n" +
    "MARKETING: cada video vende UNA oferta concreta de HETNA que se conecte con el tema (la de hoy: " + ofertaDelDia() + "). Presenta el problema, enseña algo útil y muestra cómo esa oferta lo resuelve con su beneficio real. La última escena es la llamada a la acción a esa oferta (con hetnacnc.com). Nada de anuncio aburrido: que se sienta como un consejo de un experto que además tiene la herramienta.\n\n" +
    `Estructuras: ${FORMULAS.estructuras.join(" | ")}\nFórmulas de títulos: ${FORMULAS.titulares.join(" | ")}\nTipos de gancho: ${(curiosidad ? Object.values(INSTRUCCION_CURIOSIDAD) : FORMULAS.ganchos).join(" | ")}\nIdeas de CTA: ${FORMULAS.cta.join(" | ")}\n\n` +
    (o.real
      ? "Tomas (campo toma, en español): el video se arma con clips REALES grabados en talleres (máquinas cortando, piezas terminadas); describe en pocas palabras qué clip va mejor en cada escena. " +
        (tipo === "novela" ? "Hoy NO es novela con personajes: usa un tono de historia corta de taller, sin nombres de personajes. " : "")
      : "Tomas (campo toma, en inglés): describe una escena real y concreta del taller; cada escena con encuadre y acción DIFERENTES; nada de texto en pantalla. ") +
    (tipo === "novela"
      ? "\n\nHOY ES NOVELA: «El Taller», serie FICTICIA de un taller CNC en México. Personajes fijos (usa sólo estos nombres): " +
        PERSONAJES.map((p) => `${p.nombre} (${p.rol})`).join("; ") +
        ". Narra como historia (narrador en tercera persona, puedes citar una frase corta de un personaje). Cada capítulo: conflicto del día a día del taller (un cliente difícil, un error de corte, una cotización mal hecha, una máquina que falla) y una ENSEÑANZA real de CNC o del negocio. Termina con suspenso para el siguiente capítulo." +
        (capitulos.length ? ` Capítulos anteriores (continúa la historia): ${capitulos.join(" / ")}` : " Es el capítulo 1: presenta el taller y a los personajes.")
      : "\n\nHOY ES EDUCATIVO: un tip, error común, comparación o mito de CNC/fabricación. Puedes usar personajes del taller en las tomas, pero no es novela.") +
    (curiosidad ? `\n\n${reglasCuriosidad(o.por_tema)}` : "")
  const usuario = [
    temas.length ? `No repitas estos temas recientes: ${temas.join("; ")}` : "",
    tomas.length ? `No repitas estas tomas recientes: ${tomas.slice(0, 40).join(" | ")}` : "",
    aprendido.length ? `Lo aprendido en redes: ${aprendido.join(" ")}` : "",
    notas.length ? `Notas del analista de retención (aplícalas): ${notas.join(" | ")}` : "",
    ideas.tendencias.length ? `Videos que están pegando en YouTube (toma el ángulo o la idea, NO copies): ${ideas.tendencias.join("; ")}` : "",
    ideas.referencias.length ? `Videos que le gustan al dueño (inspírate en su estilo y ritmo): ${ideas.referencias.join("; ")}` : "",
    hoy?.tema ? `El video de hoy trata de: ${A.TEMA_GUION[hoy.tema]}.` : "",
    hoy?.gancho ? `Tipo de gancho de hoy: ${instruccionGancho(hoy.gancho)}` : "",
    curiosidad && o.idea
      ? `El dueño eligió esta idea para el video de hoy: «${o.idea.titulo}». Gancho propuesto: «${o.idea.gancho}» (mejóralo si hace falta, sin prometer más). Tomas sugeridas: ${(o.idea.que_grabar || []).join("; ")}. Esas tomas pueden no estar en el banco: no afirmes que se ven.`
      : "",
    o.real ? REGLAS_ROTULO : "",
    extra.length
      ? `Además, en «aperturas», escribe ${extra.length} ${extra.length > 1 ? "aperturas alternativas" : "apertura alternativa"} para la escena 1 del MISMO video, una por cada tipo de gancho: ${extra.map((e) => `${e} (${instruccionGancho(e)})`).join("; ")}. ` +
        "Cada apertura sustituye sólo a la escena 1: debe anunciar lo mismo que enseña el video y encadenar con la escena 2 tal como está escrita. No agregues cifras, precios, ofertas ni promesas que no estén en el resto del guion."
      : "",
    "Escribe el guion de hoy.",
  ].filter(Boolean).join("\n")
  let g: any = null
  for (let intento = 0; intento < 2 && !g; intento++) {
    const resp = await ia.beta.messages.create({
      ...modeloIA(process.env.IA_MODELO_ESTUDIO || undefined),
      max_tokens: 10000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: esquema } },
      system: sistema,
      messages: [{ role: "user", content: usuario }],
    } as any)
    if (resp.stop_reason === "refusal") throw new Error("La IA no quiso escribir este guion.")
    try {
      g = JSON.parse(resp.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(""))
    } catch {
      g = null // salió cortado: se intenta una vez más
    }
  }
  if (!g) throw new Error("La IA entregó el guion incompleto dos veces.")
  g.escenas = (g.escenas || []).filter((e: any) => e.narracion && e.toma).slice(0, 7)
  if (g.escenas.length < 3) throw new Error("El guion salió con muy pocas escenas.")
  g.escenas = conRotulos(g.escenas)
  if (hoy?.tema) Object.assign(g, { tema_clip: hoy.tema, gancho_estilo: hoy.gancho, eleccion: hoy.modo })
  g.aperturas = extra.length ? A.limpiarAperturas(g.aperturas, extra, g) : undefined
  if (curiosidad) {
    g.modo = "curiosidad"
    if (o.idea) g.idea = o.idea.id
    revisarCuriosidad(g, o.por_tema)
  }
  return g
}

/** Prompt final de una escena: toma + personajes (descripción fija) + lugar + cámara distinta. */
export function promptEscena(e: { toma: string; personajes?: string[] }, i: number, dia = 0) {
  const gente = (e.personajes || []).map((n) => PERSONAJES.find((p) => p.nombre.toLowerCase() === String(n).toLowerCase())).filter(Boolean)
  const camara = CAMARAS[(i + dia) % CAMARAS.length]
  return {
    imagen: `${e.toma}. ${gente.map((p: any) => `${p.nombre}: ${p.visual}`).join(". ")}${gente.length ? ". " : ""}Setting: ${LUGAR}. No text, no letters, no logos.`,
    video: `${e.toma}. Camera: ${camara}. Natural realistic motion, cinematic lighting.`,
  }
}

// ---------------------------------------------------------------------
// 3. Voz (MiniMax Speech en fal.ai: voz natural en español; ~0.05 USD por video)
// ---------------------------------------------------------------------

const MODELO_VOZ = () => process.env.ESTUDIO_MODELO_VOZ || "fal-ai/minimax/speech-2.8-hd"
const VOZ_ID = () => process.env.ESTUDIO_VOZ || "Determined_Man"
const USD_VOZ_MIL = 0.1

export async function vozEscena(texto: string, voz?: string, velocidad = 1.08, ajustes: { pitch?: number; emotion?: string } = {}) {
  const out = await fal(MODELO_VOZ(), {
    prompt: texto,
    voice_setting: { voice_id: voz || VOZ_ID(), speed: velocidad, vol: 1, pitch: ajustes.pitch || 0, ...(ajustes.emotion ? { emotion: ajustes.emotion } : {}) },
    language_boost: "Spanish",
    output_format: "url",
    audio_setting: { format: "mp3", sample_rate: 44100, bitrate: 128000, channel: 1 },
  }, 4)
  const url = out?.audio?.url
  if (!url) throw new Error("La IA de voz no regresó audio")
  return { url, segundos: Number(out.duration_ms || 0) / 1000, costo: (texto.length / 1000) * USD_VOZ_MIL }
}

// ---------------------------------------------------------------------
// 4. Animador + armado
// ---------------------------------------------------------------------

async function bajar(url: string, archivo: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(180_000) })
  if (!r.ok) throw new Error(`No se pudo bajar ${url.slice(0, 60)} (${r.status})`)
  fs.writeFileSync(archivo, Buffer.from(await r.arrayBuffer()))
}

/** ASS: subtítulos karaoke + el gancho grande arriba en el primer segundo y la CTA al final. */
/** Bloques de pocas palabras (subtítulo estilo Shorts: grandes, 1 línea, cambian rápido). */
export function bloquesSub(texto: string, inicio: number, fin: number, max = 3) {
  const w = String(texto || "").replace(/[{}\\\n]/g, " ").trim().split(/\s+/).filter(Boolean)
  if (!w.length || fin <= inicio) return []
  const grupos: string[][] = []
  for (let i = 0; i < w.length; i += max) grupos.push(w.slice(i, i + max))
  const peso = grupos.map((g) => g.join(" ").length + 4)
  const total = peso.reduce((a, b) => a + b, 0)
  let t = inicio
  return grupos.map((g, k) => {
    const d = ((fin - inicio) * peso[k]) / total
    const b = { texto: g.join(" "), inicio: t, fin: t + d }
    t += d
    return b
  })
}

/** ASS del Estudio: gancho grande en caja arriba, subtítulos cortos y gruesos abajo, CTA al final. */
export function assEstudio(subs: { texto: string; inicio: number; fin: number }[], gancho: string, cta: { texto: string; inicio: number; fin: number }) {
  const t = (s: number) => { const cs = Math.max(0, Math.round(s * 100)); return `0:${String(Math.floor(cs / 6000)).padStart(2, "0")}:${String(Math.floor((cs % 6000) / 100)).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}` }
  const limpio = (x: string) => String(x || "").replace(/[{}\\\n]/g, " ").trim()
  const cab = [
    "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    // Subtítulo: blanco grueso con contorno negro; la palabra que se dice, en naranja HETNA
    "Style: Sub,Archivo ExtraBold,122,&H005FA2F2,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,9,4,2,60,60,560,1",
    // Gancho: texto negro sobre caja blanca, arriba
    "Style: Gancho,Archivo ExtraBold,96,&H00141414,&H00141414,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,0,0,3,26,0,8,70,70,230,1",
    // CTA: caja naranja al centro
    "Style: Cta,Archivo ExtraBold,112,&H00FFFFFF,&H00FFFFFF,&H000A56C2,&H000A56C2,-1,0,0,0,100,100,0,0,3,30,0,5,80,80,0,1",
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ]
  const lineas: string[] = []
  for (const sb of subs) {
    for (const b of bloquesSub(sb.texto, sb.inicio, sb.fin)) {
      const palabras = b.texto.split(" ")
      const dur = Math.max(0.2, b.fin - b.inicio)
      const k = palabras.map((p) => `{\\kf${Math.max(6, Math.round((dur * 100) / palabras.length))}}${p}`).join(" ")
      lineas.push(`Dialogue: 0,${t(b.inicio)},${t(b.fin)},Sub,,0,0,0,,{\\fscx92\\fscy92\\t(0,90,\\fscx100\\fscy100)}${k}`)
    }
  }
  lineas.push(`Dialogue: 1,${t(0)},${t(2.4)},Gancho,,0,0,0,,{\\fad(0,180)\\fscx85\\fscy85\\t(0,140,\\fscx100\\fscy100)}${limpio(gancho).toUpperCase()}`)
  lineas.push(`Dialogue: 1,${t(cta.inicio)},${t(cta.fin)},Cta,,0,0,0,,{\\fad(150,0)}${limpio(cta.texto)}\\N{\\fs84}hetnacnc.com`)
  return [...cab, ...lineas].join("\n") + "\n"
}

const ZOOMS = [1, 1.28, 1.12, 1.2]
/** Tramos de una escena: cortes de 1.6 a 2.6 s que suman exactamente la duración. */
export function cortesDe(d: number) {
  const n = Math.max(1, Math.round(d / 2.1))
  const paso = d / n
  return Array.from({ length: n }, (_, k) => ({ desde: k * paso, hasta: k === n - 1 ? d : (k + 1) * paso }))
}

/** Logo de la marca (PNG) para la tarjeta final; null si no está en el servidor. */
export function logoMarca() {
  const f = path.resolve(carpetaFuentes(), "..", "marca", "logo-hetna.png")
  if (!fs.existsSync(f)) return null
  const b = fs.readFileSync(f)
  const ancho = b.readUInt32BE(16), alto = b.readUInt32BE(20)
  return ancho > 0 && alto > 0 ? { archivo: f, ancho, alto } : null
}

/** Filtro que pone el logo (sobre una tarjeta blanca) arriba de la CTA mientras dura la última escena. */
export function filtroLogo(entrada: number, logo: { ancho: number; alto: number }, desde: number, hasta: number) {
  const w = 620, h = Math.round((w * logo.alto) / logo.ancho / 2) * 2
  return [
    `color=c=white:s=${w + 80}x${h + 60}:r=30[lgf]`,
    `[${entrada}:v]scale=${w}:${h},format=rgba[lgi]`,
    `[lgf][lgi]overlay=40:30:shortest=1[lg]`,
    `[va][lg]overlay=(W-w)/2:440:enable='between(t,${desde.toFixed(2)},${hasta.toFixed(2)})'[vout]`,
  ]
}

/**
 * Audio del video del Estudio: una pista de voz por escena (o una sola), y la música
 * por debajo, que baja cuando hay voz. `idx` = número de la primera entrada de audio.
 * Lo comparten el armado de siempre y el motor de diseño.
 */
export function audioArmado(voz: string | string[] | null, musica: string | null, durs: number[], idx: number) {
  const entradas: string[] = []
  const total = durs.reduce((a, b) => a + b, 0)
  const audio: string[] = []
  if (musica) {
    entradas.push("-stream_loop", "-1", "-i", musica)
    audio.push(`[${idx}:a]atrim=0:${total.toFixed(2)},asetpts=PTS-STARTPTS,volume=${(Array.isArray(voz) ? voz.length : voz) ? 0.14 : 0.6},afade=t=in:d=0.4,afade=t=out:st=${Math.max(0, total - 1.5).toFixed(2)}:d=1.5[mus]`)
    idx++
  }
  if (Array.isArray(voz) && voz.length) {
    // Una pista por escena: cada una se rellena con silencio hasta lo que dura su escena y se pegan
    const partes: string[] = []
    voz.forEach((v, k) => {
      entradas.push("-i", v)
      audio.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=mono,apad,atrim=0:${durs[k].toFixed(2)},asetpts=PTS-STARTPTS[vz${k}]`)
      partes.push(`[vz${k}]`)
      idx++
    })
    audio.push(`${partes.join("")}concat=n=${partes.length}:v=0:a=1,volume=1.15[voz]`)
  } else if (voz) {
    entradas.push("-i", voz as string)
    audio.push(`[${idx}:a]apad,atrim=0:${total.toFixed(2)},volume=1.0[voz]`)
  }
  let mapa: string[] = []
  const hayVoz = Array.isArray(voz) ? voz.length > 0 : !!voz
  if (musica && hayVoz) {
    // La voz se usa dos veces (para bajar la música y en la mezcla): hay que duplicarla,
    // FFmpeg no deja conectar la misma salida a dos filtros
    audio.push(`[voz]asplit=2[vzA][vzB]`, `[mus][vzA]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[musb]`, `[musb][vzB]amix=inputs=2:duration=first:dropout_transition=0[aout]`)
    mapa = ["-map", "[aout]"]
  } else if (musica) mapa = ["-map", "[mus]"]
  else if (hayVoz) mapa = ["-map", "[voz]"]
  return { entradas, filtros: audio, mapa }
}

export async function armar(clips: string[], durs: number[], voz: string | string[] | null, musica: string | null, ass: string, dir: string, tarjeta?: { desde: number; hasta: number } | null) {
  const fps = 30
  const entradas: string[] = []
  const filtros: string[] = []
  // Ritmo de Short: cada escena se parte en cortes de ~2 s con encuadres distintos
  // (plano, acercamiento fuerte, medio), como haría un editor; sin cuadros congelados.
  const etiquetas: string[] = []
  clips.forEach((c, i) => {
    entradas.push("-i", c)
    const tramos = cortesDe(durs[i])
    filtros.push(`[${i}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=${fps},setsar=1,tpad=stop_mode=clone:stop_duration=6,format=yuv420p,split=${tramos.length}${tramos.map((_, k) => `[s${i}_${k}]`).join("")}`)
    tramos.forEach((tr, k) => {
      const z = ZOOMS[(i + k) % ZOOMS.length]
      const w = Math.round(1080 * z), h = Math.round(1920 * z)
      const x = Math.round((w - 1080) * (k % 2 ? 0.62 : 0.4)), y = Math.round((h - 1920) * 0.45)
      filtros.push(`[s${i}_${k}]trim=${tr.desde.toFixed(2)}:${tr.hasta.toFixed(2)},setpts=PTS-STARTPTS,scale=${w}:${h}:flags=lanczos,crop=1080:1920:${x}:${y},setsar=1[c${i}_${k}]`)
      etiquetas.push(`[c${i}_${k}]`)
    })
  })
  filtros.push(`${etiquetas.join("")}concat=n=${etiquetas.length}:v=1:a=0[vb]`)
  const assArchivo = path.join(dir, "subs.ass")
  fs.writeFileSync(assArchivo, ass)
  const esc = (x: string) => x.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'")
  const logo = tarjeta ? logoMarca() : null
  filtros.push(`[vb]ass='${esc(assArchivo)}':fontsdir='${esc(carpetaFuentes())}'[${logo ? "va" : "vout"}]`)
  const total = durs.reduce((a, b) => a + b, 0)
  let idx = clips.length
  if (logo) {
    entradas.push("-loop", "1", "-i", logo.archivo)
    filtros.push(...filtroLogo(idx, logo, tarjeta!.desde, tarjeta!.hasta))
    idx++
  }
  const { entradas: entAudio, filtros: audio, mapa } = audioArmado(voz, musica, durs, idx)
  entradas.push(...entAudio)
  const salida = path.join(dir, "estudio.mp4")
  await correr([
    ...entradas, "-filter_complex", [...filtros, ...audio].join(";"), "-map", "[vout]", ...mapa,
    "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-r", String(fps), "-maxrate", "12M", "-bufsize", "24M",
    ...(mapa.length ? ["-c:a", "aac", "-b:a", "192k", "-ar", "48000"] : []),
    "-movflags", "+faststart", "-t", total.toFixed(2), salida,
  ], 15 * 60_000)
  return fs.readFileSync(salida)
}

// ---------------------------------------------------------------------
// 6. Publicador: la hora que mejor ha funcionado
// ---------------------------------------------------------------------

export async function mejorHora(knex: any) {
  const a = await aprendizaje(knex, 90).catch(() => null)
  const h = (a?.por_hora || []).filter((g: any) => ["youtube", "instagram", "tiktok"].includes(g.red) && g.n >= 3)
  return h.length ? Number(h[0].hora) : 19
}

export async function cuandoPublicar(knex: any) {
  const cfg = await leerConfig(knex)
  const hora = await mejorHora(knex)
  const zona = zonaDe("mx")
  let d = new Date(Date.now() + 60 * 60_000)
  for (let i = 0; i < 30 && horaEn(d, zona) !== hora; i++) d = new Date(d.getTime() + 60 * 60_000)
  return { estado: cfg.automatico.promociones ? "programada" : "borrador", fecha: dentroDeHorario(d, cfg.horario, zona), hora, horario: cfg.horario, cortos_dia: cfg.cortos_dia }
}

// ---------------------------------------------------------------------
// La cadena completa
// ---------------------------------------------------------------------

/** Deja el video en el Social Hub con título SEO, descripción, hashtags y la mejor hora. */
export async function publicarVideoEstudio(knex: any, f: { id: string; tipo: string; guion: any; video_url: string }, logger?: any) {
  const g = f.guion || {}
  if (!f.video_url || !g.titulo_seo) throw new Error("Ese video no tiene guion o archivo para publicar.")
  const c = await cuandoPublicar(knex)
  const etiqueta = f.tipo === "novela" ? "\n\n(Historia ficticia: personajes y situaciones inventados para enseñar.)" : ""
  const tags = (g.hashtags || []).slice(0, 5).map((h: string) => `#${String(h).replace(/^#/, "").replace(/\s+/g, "")}`).join(" ")
  // «Comenta GUIA y te la mando»: sólo en Instagram y Facebook, donde el lector de comentarios puede cumplirlo
  const pide = await require("../social-palabras").ctaDeHoy(knex).catch(() => null)
  const comenta = pide ? `\n\n💬 ${pide}` : ""
  // Tres ganchos: cada red sale con el video de su variante y su gancho como primera línea.
  // YouTube conserva el título SEO al inicio (esa primera línea es el título del video).
  const A = require("./estudio-aprendizaje")
  const variantes: any[] = (Array.isArray(g.variantes) ? g.variantes : []).filter((v: any) => v?.video_url && v.redes?.length)
  const conVariantes = variantes.length > 1
  const abre = (red: string) => {
    const l = conVariantes ? String(A.varianteDeRed(variantes, red)?.linea || "").trim() : ""
    return l ? `${l}\n\n` : ""
  }
  const textos = {
    youtube: `${g.titulo_seo}\n${g.descripcion}${etiqueta}\n\n${tags}`,
    facebook: `${abre("facebook")}${g.titulo_seo}\n\n${g.descripcion}${etiqueta}${comenta}`,
    instagram: `${abre("instagram")}${g.titulo_seo}\n\n${String(g.descripcion).replace(/\{\{liga\}\}/g, "liga en el perfil")}${etiqueta}${comenta}\n\n${tags}`,
    instagram_historia: g.titulo_seo,
    ...A.textosExtra(g, etiqueta),
    tiktok: `${abre("tiktok").trim() ? `${abre("tiktok").trim()} ` : ""}${g.titulo_seo} ${tags}${f.tipo === "novela" ? " (historia ficticia)" : ""}`,
  }
  // El primer medio es el video principal; los demás llevan las redes donde salen (social-hub.ts → publicar)
  const medios = conVariantes
    ? [{ url: f.video_url, tipo: "video" }, ...variantes.filter((v) => v.video_url !== f.video_url).map((v) => ({ url: v.video_url, tipo: "video", redes: v.redes }))]
    : [{ url: f.video_url, tipo: "video" }]
  const post = await crearPublicacion(knex, {
    origen: "manual", fuente: "estudio", titulo: `${f.tipo === "novela" ? "🎬 El Taller" : "🎓 Estudio"} · ${g.tema}`, texto_base: textos.facebook,
    // Liga medida: utm_campaign=estudio y utm_content=<id del video>; la liga corta le pone la red
    textos, url: A.ligaVideo(f.id), redes: A.redesVideo({ threads: require("../threads").threadsListo() }), medios,
    estado: c.estado, programada_para: c.fecha, mercado: "mx",
  } as any, logger)
  await knex(T_ESTUDIO).where({ id: f.id }).update({ estado: "listo", post_id: post, video_url: f.video_url, error: null, updated_at: new Date() })
  return { post, hora: c.hora, estado: c.estado }
}

/** Videos que se hicieron pero no quedaron guardados (falla al publicar): se buscan en el almacenamiento. */
export async function recuperarVideos(knex: any) {
  await asegurarEstudio(knex)
  const dir = path.resolve(process.env.FILE_UPLOAD_DIR || "static")
  const base = (process.env.FILE_BACKEND_URL || "http://localhost:9000/static").replace(/\/$/, "")
  const archivos = fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /-estudio-estudio_[\w]+\.mp4$/.test(n)) : []
  const filas = await knex(T_ESTUDIO).whereNull("video_url").select("id")
  let n = 0
  for (const f of filas) {
    const a = archivos.find((x) => x.endsWith(`-estudio-${f.id}.mp4`))
    if (!a) continue
    await knex(T_ESTUDIO).where({ id: f.id }).update({ video_url: `${base}/${a}`, updated_at: new Date() })
    n++
  }
  return { recuperados: n }
}

/** Un solo video a la vez (el diario y el explicativo comparten el candado). */
export const VUELTA = { activa: false }

export async function gastoDeHoy(knex: any) {
  const r = await require("./ninos-diario").sinNinos(knex(T_ESTUDIO).where({ dia: diaMx() })).sum({ s: "costo_usd" }).first().catch(() => null)
  return Number(r?.s || 0)
}

export async function videoDelDia(scope: any, logger?: any, o: { forzar?: boolean; tipo?: "educativo" | "novela"; especial?: boolean } = {}) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  await asegurarEstudio(knex)
  const R = require("./clips-reales")
  // Ruta casi gratis (por omisión): clips reales del banco, sin fal
  const conReales = async (nota?: string) => {
    if (!estudioRealListo()) return { hecho: false, motivo: !iaSocial() ? "Falta la IA (ANTHROPIC_API_KEY)" : "Falta FFmpeg en el servidor" }
    if (VUELTA.activa) return { hecho: false, motivo: "Ya se está haciendo uno" }
    if (!o.forzar) {
      const cfgS = await require("../social-hub").leerConfig(knex)
      // Con el ritmo semanal, los videos con clips reales sí salen aunque esté «Sólo imágenes», en sus días
      if (cfgS.solo_imagenes && !cfgS.ritmo_semanal.activo) return { hecho: false, motivo: "Sólo imágenes: los videos automáticos están apagados" }
      if (!require("../social-ritmo").tocaVideo(cfgS.ritmo_semanal, diaSemanaMx())) return { hecho: false, motivo: `Hoy no toca: son ${cfgS.ritmo_semanal.videos} videos por semana` }
    }
    if (!o.forzar) {
      const ult = await knex(T_ESTUDIO).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).orderBy("created_at", "desc").limit(2).pluck("estado")
      if (ult.length === 2 && ult.every((x: string) => x === "error")) return { hecho: false, motivo: "Los dos últimos videos fallaron: el automático se detuvo. Revisa el error y aprieta 'Hacer el de hoy'." }
    }
    if (!o.forzar && (await knex(T_ESTUDIO).where({ dia: diaMx() }).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).whereIn("estado", ["listo", "haciendo"]).first())) return { hecho: false, motivo: "Ya se hizo el video de hoy" }
    VUELTA.activa = true
    try {
      return await R.videoReal(scope, logger, { tipo: o.tipo, nota })
    } finally {
      VUELTA.activa = false
    }
  }
  if (!o.especial) return conReales()
  // Especial con IA: sólo si cabe en el tope de gasto del mes; si no, con clips reales
  const mesFal = await require("./ninos-diario").sinNinos(knex(T_ESTUDIO).where("created_at", ">=", knex.raw("date_trunc('month', now())")).whereNot({ tipo: "real" })).sum({ s: "costo_usd" }).first().catch(() => null)
  const permiso = R.puedeGastarFal(Number(mesFal?.s || 0), R.estimadoEspecial(7))
  if (!permiso.ok) {
    logger?.info?.(`[estudio] especial con IA no: ${permiso.motivo} Se hace con clips reales.`)
    return conReales(`Especial con IA no se hizo: ${permiso.motivo}`)
  }
  if (!estudioListo()) return { hecho: false, motivo: !FAL() ? "Falta FAL_KEY en el .env del backend" : !iaSocial() ? "Falta la IA (ANTHROPIC_API_KEY)" : "Falta FFmpeg en el servidor" }
  if (VUELTA.activa) return { hecho: false, motivo: "Ya se está haciendo uno" }
  // "Sólo imágenes" (1 dic 2026): el automático no gasta en videos; el botón sí funciona
  if (!o.forzar && (await require("../social-hub").leerConfig(knex)).solo_imagenes) return { hecho: false, motivo: "Sólo imágenes: los videos automáticos están apagados" }
  const hoy = diaMx()
  if (!o.forzar && (await knex(T_ESTUDIO).where({ dia: hoy }).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).whereIn("estado", ["listo", "haciendo"]).first())) return { hecho: false, motivo: "Ya se hizo el video de hoy" }
  // Freno: si los dos últimos fallaron, el automático no gasta más hasta que alguien lo revise (el botón sí funciona)
  if (!o.forzar) {
    const ult = await knex(T_ESTUDIO).whereNotIn("tipo", ["explicativo", "explicativo_largo"]).orderBy("created_at", "desc").limit(2).pluck("estado")
    if (ult.length === 2 && ult.every((x: string) => x === "error")) return { hecho: false, motivo: "Los dos últimos videos fallaron: el automático se detuvo. Revisa el error y aprieta 'Hacer el de hoy'." }
  }
  const tipo = o.tipo || (tocaNovela() ? "novela" : "educativo")
  const estimado = 7 * (USD_IMAGEN + 6 * USD_VIDEO_SEG)
  if ((await gastoDeHoy(knex)) + estimado > TOPE_USD()) return { hecho: false, motivo: `Se pasaría del tope diario de ${TOPE_USD()} USD (ESTUDIO_TOPE_USD)` }
  VUELTA.activa = true
  const id = nuevoId("estudio")
  await knex(T_ESTUDIO).insert({ id, dia: hoy, tipo, estado: "haciendo" })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-estudio-"))
  let costo = 0
  try {
    // 2. Guion
    const g = await guionista(knex, tipo)
    await knex(T_ESTUDIO).where({ id }).update({ guion: JSON.stringify(g), updated_at: new Date() })
    logger?.info?.(`[estudio] guion (${tipo}): ${g.tema}`)
    // 3. Voz (una frase por escena; la duración de cada escena sale de la voz)
    const narraciones = g.escenas.map((e: any) => e.narracion)
    // Una voz por escena (así cada escena dura lo que dura su frase); si la IA de voz falla, la voz de la Fábrica
    let vocesEscena: (string | null)[] = []
    let durVoz: number[] = []
    try {
      const vs = await Promise.all(narraciones.map((n: string) => vozEscena(paraVoz(n))))
      for (const [i, v] of vs.entries()) {
        const archivo = path.join(dir, `v${i}.mp3`)
        await bajar(v.url, archivo)
        vocesEscena.push(archivo)
        durVoz.push(v.segundos)
        costo += v.costo
      }
    } catch (e) {
      logger?.warn?.(`[estudio] voz IA: ${(e as Error).message}; uso la voz de la Fábrica`)
      vocesEscena = []
      durVoz = []
    }
    const voz: any = vocesEscena.length ? null : await vozPara(`estudio-${id}`, narraciones.map((n: string) => paraVoz(n)), "mx", logger).catch(() => null)
    const durs = narraciones.map((n: string, i: number) => Math.max(1.6, Math.min(8, durVoz[i] ? durVoz[i] + 0.25 : voz?.duraciones?.[i] ? voz.duraciones[i] + 0.1 : n.split(/\s+/).length * 0.42)))
    // 4. Escenas: imagen de arranque + animación (en paralelo de 3 en 3)
    const ndia = Number(hoy.slice(-2))
    const cfgVideo = (await leerEstudioCfg(knex)).video
    const escenas: any[] = []
    const clips: string[] = new Array(g.escenas.length)
    for (let k = 0; k < g.escenas.length; k += 3) {
      await Promise.all(g.escenas.slice(k, k + 3).map(async (e: any, j: number) => {
        const i = k + j
        const p = promptEscena(e, i, ndia)
        const img = await fal(MODELO_IMAGEN(), { prompt: p.imagen, image_size: { width: 768, height: 1344 }, num_images: 1, output_format: "jpeg" }, 5)
        costo += USD_IMAGEN
        const imagen = img?.images?.[0]?.url
        if (!imagen) throw new Error("La IA de imagen no regresó imagen")
        const seg = Math.min(10, Math.max(3, Math.ceil(durs[i] + 0.5)))
        const W = require("./video-wan")
        const r = await W.clipEscena(cfgVideo, { prompt: p.video, imagen }, async () => {
        let url: string | null = null
        if (motorHiggsfield()) {
          // Higgsfield (Seedance 2.5): se le pasa la imagen de arranque como archivo
          const ini = path.join(dir, `i${i}.jpg`)
          await bajar(imagen, ini)
          url = await escenaHiggsfield(p.video, ini, Math.max(4, seg))
        } else {
          const res = W.resolucionPara(MODELO_VIDEO())
          const vid = await fal(MODELO_VIDEO(), { prompt: p.video, image_url: imagen, duration: seg, ...(res ? { resolution: res } : {}), prompt_expansion_mode: "balanced" }, 15)
          costo += seg * USD_VIDEO_SEG
          url = vid?.video?.url
        }
        return url
        }, logger)
        const url = r.url
        // Lo que cobra fal por el clip de Wan también cuenta para el tope del día y del mes
        if (r.modelo === "wan" && url) costo += W.usdClipWan()
        if (!url) throw new Error("La IA de video no regresó video")
        const archivo = path.join(dir, `c${i}.mp4`)
        await bajar(url, archivo)
        clips[i] = archivo
        escenas[i] = { imagen, video: url, modelo: r.modelo, segundos: seg, toma: e.toma, camara: p.video.match(/Camera: ([^.]+)/)?.[1] || null }
      }))
      await knex(T_ESTUDIO).where({ id }).update({ costo_usd: costo, escenas: JSON.stringify(escenas), updated_at: new Date() })
    }
    // Armado: subtítulos karaoke, gancho arriba, CTA al final, música y voz
    let t = 0
    const subs = narraciones.map((n: string, i: number) => { const s = { texto: n, inicio: t + 0.1, fin: t + durs[i] }; t += durs[i]; return s })
    const ultimo = t - durs[durs.length - 1]
    const ass = assEstudio(subs.slice(0, -1).concat([{ ...subs[subs.length - 1], fin: ultimo + 0.01 }]).filter((s) => s.fin > s.inicio), g.gancho_pantalla, { texto: g.cta, inicio: ultimo, fin: t })
    const musica = await musicaAlAzar(knex).catch(() => null)
    const mp4 = await armar(clips, durs, vocesEscena.length ? vocesEscena : voz?.url || null, musica, ass, dir, { desde: ultimo, hasta: t })
    const videoUrl = await subir(scope, `estudio-${id}.mp4`, "video/mp4", mp4)
    // Virality Predictor (si Higgsfield está activo): calificación antes de publicar
    if (motorHiggsfield()) {
      try {
        const archivo = path.join(dir, "final.mp4")
        fs.writeFileSync(archivo, mp4)
        const cal = await calificarVideo(archivo)
        g.viralidad = cal
        await knex(T_ESTUDIO).where({ id }).update({ guion: JSON.stringify(g) })
        const { mandarPrivado } = require("../social-telegram")
        await mandarPrivado(knex, { texto: `🧠 Virality Predictor · «${g.titulo_seo}»\n\n${cal.texto.slice(0, 900)}${cal.informe ? `\n\nInforme: ${cal.informe}` : ""}` }).catch(() => null)
      } catch (e) {
        logger?.warn?.(`[estudio] Virality Predictor: ${(e as Error).message}`)
      }
    }
    // El video ya existe: se guarda antes de publicar (si algo falla después, no se pierde lo pagado)
    await knex(T_ESTUDIO).where({ id }).update({ video_url: videoUrl, costo_usd: costo, updated_at: new Date() })
    // 6. Publicación (título SEO, descripción, hashtags, mejor hora)
    const { post, hora } = await publicarVideoEstudio(knex, { id, tipo, guion: g, video_url: videoUrl }, logger)
    const c = { hora }
    await knex(T_ESTUDIO).where({ id }).update({ costo_usd: costo, updated_at: new Date() })
    logger?.info?.(`[estudio] listo: ${g.tema} · ${costo.toFixed(2)} USD · sale a las ${c.hora}:00`)
    return { hecho: true, id, tipo, tema: g.tema, costo_usd: +costo.toFixed(2), post, hora: c.hora }
  } catch (e) {
    await knex(T_ESTUDIO).where({ id }).update({ estado: "error", costo_usd: costo, error: (e as Error).message.slice(0, 500), updated_at: new Date() })
    try {
      const { mandarPrivado } = require("../social-telegram")
      await mandarPrivado(knex, { texto: `⚠️ Estudio: el video de hoy falló (${costo.toFixed(2)} USD gastados): ${(e as Error).message.slice(0, 300)}` })
    } catch {}
    logger?.warn?.(`[estudio] ${(e as Error).message}`)
    return { hecho: false, motivo: (e as Error).message }
  } finally {
    VUELTA.activa = false
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

// ---------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------

export async function leerEstudioCfg(knex: any) {
  await asegurarEstudio(knex)
  const { T_CONFIG_S } = require("../social-hub")
  return (await knex(T_CONFIG_S).where({ clave: "estudio" }).first())?.valor || { activo: false }
}
export async function guardarEstudioCfg(knex: any, v: any) {
  const { T_CONFIG_S } = require("../social-hub")
  await knex.raw(`insert into ?? (clave, valor) values ('estudio', ?::jsonb) on conflict (clave) do update set valor = excluded.valor`, [T_CONFIG_S, JSON.stringify({ ...(await leerEstudioCfg(knex)), ...v })])
}

export async function resumenEstudio(knex: any) {
  await asegurarEstudio(knex)
  const videos = await knex(T_ESTUDIO).orderBy("created_at", "desc").limit(10).select("id", "dia", "tipo", "estado", "costo_usd", "video_url", "post_id", "error", "guion")
  const mes = await knex(T_ESTUDIO).where("created_at", ">=", knex.raw("date_trunc('month', now())")).sum({ s: "costo_usd" }).first().catch(() => null)
  // Medición por video y lo aprendido (estudio-aprendizaje.ts); si falla la lectura, el panel dice "sin datos"
  const A = require("./estudio-aprendizaje")
  const { videos: medidos, pubs } = await A.medicionCompleta(knex).catch(() => ({ videos: [], pubs: [] }))
  return {
    aprendizaje: A.resumenAprendizaje(medidos),
    aprendizaje_ganchos: A.resumenGanchos(pubs),
    // Los seis ganchos de curiosidad: cuál trae más, o cuántas publicaciones faltan para saberlo
    aprendizaje_curiosidad: A.resumenCuriosidad(pubs),
    // Modo «Curiosidad y problemas» (clips reales): prendido salvo que se apague
    modo_curiosidad: (await leerEstudioCfg(knex)).modo_curiosidad !== false,
    // Tres ganchos por video (clips reales): prendido salvo que se apague
    tres_ganchos: (await leerEstudioCfg(knex)).tres_ganchos !== false,
    // Motor de diseño del video del día (plantilla con animaciones): prendido salvo que se apague
    motor_diseno: (await leerEstudioCfg(knex)).motor_diseno !== false,
    plantillas: require("./motor-diseno").listaPlantillas(),
    listo: estudioRealListo(),
    especial_listo: estudioListo(),
    tope_fal_mes: require("./clips-reales").TOPE_FAL_MES(),
    gasto_fal_mes: +Number((await require("./ninos-diario").sinNinos(knex(T_ESTUDIO).where("created_at", ">=", knex.raw("date_trunc('month', now())")).whereNot({ tipo: "real" })).sum({ s: "costo_usd" }).first().catch(() => null))?.s || 0).toFixed(2),
    banco: await require("./clips-reales").resumenBanco(knex),
    motor: motorHiggsfield() ? "Higgsfield (Seedance 2.5 + Virality Predictor)" : "fal.ai (MiniMax H3)",
    falta: !iaSocial() ? "ANTHROPIC_API_KEY" : !ffmpegDisponible() ? "FFmpeg" : null,
    falta_especial: !FAL() ? "FAL_KEY" : null,
    activo: !!(await leerEstudioCfg(knex)).activo,
    // Voz, personaje, lugar y temas de los videos para niños
    ninos: { ...require("./ninos-config").panelNinos((await leerEstudioCfg(knex)).ninos), gasto: await require("./ninos-diario").gastoNinosMes(knex).catch(() => null), hechos: await require("./ninos-diario").temasHechos(knex).catch(() => []) },
    // Carrusel de láminas (explicativo): ya no es el diario por omisión; sólo si se prende
    explicativo: (await leerEstudioCfg(knex)).explicativo === true,
    largo: (await leerEstudioCfg(knex)).largo !== false,
    voz: require("./voz-eleven").normalizarVoz((await leerEstudioCfg(knex)).voz),
    voz_activa: require("./voz-eleven").proveedorVozVideo((await leerEstudioCfg(knex)).voz),
    eleven_listo: require("./voz-eleven").elevenVideoListo(),
    video: require("./video-wan").normalizarVideo((await leerEstudioCfg(knex)).video),
    video_activo: require("./video-wan").proveedorVideo((await leerEstudioCfg(knex)).video),
    tope_dia: TOPE_USD(),
    gasto_hoy: +(await gastoDeHoy(knex)).toFixed(2),
    gasto_mes: +Number(mes?.s || 0).toFixed(2),
    toca_hoy: tocaNovela() ? "novela" : "educativo",
    personajes: PERSONAJES.map((p) => ({ nombre: p.nombre, rol: p.rol })),
    videos: videos.map((v: any) => ({ id: v.id, dia: v.dia, tipo: v.tipo, estado: v.estado, costo: Number(v.costo_usd || 0), video: v.video_url, post: v.post_id, error: v.error, tema: v.guion?.tema || null, ...(v.guion?.historia ? { historia: true, ninos: !!v.guion.ninos, cortos: v.guion.ninos ? v.guion.cortos || [] : undefined, descripcion: v.guion.ninos && v.guion.titulo_seo ? require("./historia-ninos").descripcionNinos(v.guion) : null, miniatura: v.guion.miniatura || null, opciones: v.guion.opciones || [], opcion: v.guion.opcion ?? null, opciones_error: v.guion.opciones_error || null, haciendo_opciones: require("./historia-opciones").haciendoOpciones(v.id), avisos: v.guion.segundos ? require("./historia").avisosHistoria(v.guion) || null : null } : {}), titulo: v.guion?.titulo_seo || null, plantilla: require("./motor-diseno").nombrePlantilla(v.guion?.plantilla), plantilla_motivo: v.guion?.plantilla_motivo || null, revision_gancho: v.guion?.revision_gancho || null, publicable: !!(v.video_url && !v.guion?.ninos && !v.post_id && v.guion?.titulo_seo),
      // Liga medida por red (para el perfil o un comentario) y lo que ha traído; null = sin datos
      ligas: v.video_url && v.guion?.titulo_seo && !["explicativo", "explicativo_largo"].includes(v.tipo) ? Object.fromEntries(A.REDES_VIDEO.map((r: string) => [r, A.ligaVideo(v.id, r)])) : null,
      medicion: medidos.find((m: any) => m.id === v.id) || null,
      variantes: A.variantesConMedicion(v.guion, pubs, v.id),
    })),
  }
}

// @ts-nocheck
// Póster "de marca" para redes (29 nov 2026): el diseño que le gusta al dueño
// (ejemplo «Cotiza desde tu celular»):
//
//   fondo azul marino con líneas naranjas finas · logo HETNA arriba ·
//   título grande en blanco · remate en naranja · foto en un marco redondeado ·
//   frase en blanco · llamada a la acción · dato destacado en naranja ·
//   línea naranja · abajo la web y el WhatsApp.
//
// - Productos: la foto REAL del producto, sobre una tarjeta blanca (no se
//   inventa cómo se ve lo que se vende).
// - Herramientas, talleres, foro, blog: foto hecha con IA de una persona en un
//   taller (misma foto que el póster pro, FLUX en fal.ai). Sin FAL_KEY usa la
//   foto de tema que le pasen o regresa null.
// - El texto lo escribe la IA en un JSON corto; nunca inventa precios: sólo los
//   que vienen en la publicación. Sin IA, sale del título.
// Formatos 4:5 (feed, 1080×1350) y 9:16 (historias, 1080×1920).
import Anthropic from "@anthropic-ai/sdk"
import fs from "fs"
import os from "os"
import path from "path"
import { spawn } from "child_process"
import sharp from "sharp"

import { modeloIA } from "../ia-modelo"
import { EMPRESA_WHATSAPP_TEXTO } from "./poster-pro-datos"
import { fal } from "./fal"
import { chromeBin } from "./poster"
import { carpetaFuentes } from "./render"

const ASSETS = () => path.resolve(carpetaFuentes(), "..")
const MODELO_FOTO = () => process.env.POSTER_PRO_MODELO || "fal-ai/flux-pro/v1.1"
const TOPE_IA_DIA = () => Number(process.env.POSTER_MARCA_IA_DIA || process.env.POSTER_PRO_DIA || 8)
const hechas = { dia: "", n: 0 }

export const posterMarcaListo = () => !!chromeBin() && process.env.POSTER_MARCA !== "0"

export type IdeaMarca = {
  titulo: string // 2 a 5 palabras, MAYÚSCULAS, en blanco (ej. COTIZA DESDE TU CELULAR)
  remate: string // 2 a 6 palabras, en naranja (ej. Cotizador app para talleres)
  frase: string // 4 a 9 palabras debajo de la foto
  accion: string // llamada a la acción con la página (ej. Instálala en hetnacnc.com/app)
  destaque: string // dato corto en naranja: precio real, "Envío a todo México", "Gratis"…
  foto: string // descripción en inglés de la foto (sólo si no hay foto real)
}

const ESQUEMA = {
  type: "object", additionalProperties: false, required: ["titulo", "remate", "frase", "accion", "destaque", "foto"],
  properties: {
    titulo: { type: "string", description: "2 a 5 palabras en MAYÚSCULAS, directo, como anuncio (ej. COTIZA DESDE TU CELULAR, RODILLO TEXTURIZADOR DE HUELLITAS)" },
    remate: { type: "string", description: "2 a 6 palabras que completan el título, en tipo oración (ej. Cotizador app para talleres, Impreso en 3D para tus galletas)" },
    frase: { type: "string", description: "4 a 9 palabras con el beneficio concreto (ej. Manda tu cotización en PDF por WhatsApp)" },
    accion: { type: "string", description: "llamada a la acción corta que diga dónde (ej. Cómpralo en hetnacnc.com, Instálala en hetnacnc.com/app). Máx 34 caracteres." },
    destaque: { type: "string", description: "dato corto (máx 30 caracteres): el precio SOLO si viene en el texto (ej. $640 MXN · Envío a todo México); si no, un beneficio real (ej. Desde $0 · Plan Free sólo si lo dice el texto). Nunca inventes precios ni descuentos." },
    foto: { type: "string", description: "descripción EN INGLÉS de una foto: dos o una persona mexicana en un taller CNC real, sonriendo a cámara, con equipo de seguridad (casco o gafas, chaleco), relacionada con el tema; máquina CNC al fondo. Sin texto ni logos." },
  },
}

let ia: Anthropic | null = null
export async function ideaMarca(texto: string, titulo = "", producto = false): Promise<IdeaMarca> {
  ia ??= new Anthropic()
  const r = await ia.beta.messages.create({
    ...modeloIA(),
    max_tokens: 1200,
    output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
    system:
      "Eres director de arte de HETNA CNC (marketplace mexicano de fabricación CNC, hetnacnc.com). Escribe el texto de una imagen publicitaria profesional, " +
      "corta y clara, en español de México. No inventes precios, descuentos, cifras ni datos que no estén en la publicación." +
      (producto ? " Es un producto de la tienda: el título nombra el producto tal cual." : ""),
    messages: [{ role: "user", content: `Título: ${titulo}\nPublicación:\n${String(texto).slice(0, 1500)}` }],
  } as any)
  return JSON.parse(r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(""))
}

/** Idea sin IA (respaldo): del título. */
export function ideaBasica(titulo: string, o: { producto?: boolean; precio?: string } = {}): IdeaMarca {
  const t = String(titulo || "HETNA CNC").replace(/\s+/g, " ").trim()
  const pal = t.split(" ")
  const corte = Math.min(pal.length, pal.length > 5 ? 3 : pal.length)
  return {
    titulo: pal.slice(0, corte).join(" ").toUpperCase(),
    remate: pal.slice(corte, corte + 7).join(" ") || (o.producto ? "Nuevo en la tienda" : "En HETNA CNC"),
    frase: o.producto ? "Hecho por talleres CNC de México" : "Fabricación CNC en todo México",
    accion: o.producto ? "Cómpralo en hetnacnc.com" : "Entra a hetnacnc.com",
    destaque: o.precio ? `${o.precio} · Envío a todo México` : "Envío a todo México",
    foto: "",
  }
}

const esc = (s: string) => String(s || "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] as string)

/** HTML del póster (se exporta para probarlo). `producto` = foto real sobre tarjeta blanca. */
export function htmlMarca(d: IdeaMarca, o: { alto: number; producto?: boolean; web?: string; whatsapp?: string }) {
  const W = 1080, H = o.alto
  const vertical = H >= 1800
  const k = vertical ? 1 : 0.8 // escala de letra en 4:5
  const largo = d.titulo.length
  const tT = Math.round((largo > 34 ? 84 : largo > 22 ? 100 : 118) * k)
  const tR = Math.round((d.remate.length > 30 ? 54 : 64) * k)
  const pad = vertical ? 72 : 60
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: "Archivo N"; src: url("Archivo-900.ttf"); }
@font-face { font-family: "Archivo XB"; src: url("Archivo-800.ttf"); }
@font-face { font-family: "Archivo M"; src: url("Archivo-500.ttf"); }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
body { background: radial-gradient(120% 80% at 50% 0%, #1B2F55 0%, #13254A 45%, #0E1D3D 100%); color: #fff; font-family: "Archivo XB";
  position: relative; display: flex; flex-direction: column; padding: ${vertical ? 76 : 48}px ${pad}px ${vertical ? 64 : 40}px; }
.lineas { position: absolute; inset: 0; z-index: 0; }
body > div { position: relative; z-index: 1; }
.cab { text-align: center; }
.cab img { width: ${vertical ? 620 : 470}px; }
.txt { margin-top: ${vertical ? 70 : 30}px; }
.t { font-family: "Archivo N"; font-size: ${tT}px; line-height: 1.02; letter-spacing: -1px; text-transform: uppercase; }
.r { margin-top: ${Math.round(14 * k)}px; font-family: "Archivo XB"; color: #F07A1E; font-size: ${tR}px; line-height: 1.1; }
.foto { flex: 1 1 auto; min-height: 0; margin-top: ${vertical ? 56 : 28}px; border-radius: 26px; overflow: hidden;
  box-shadow: 0 24px 60px rgba(0,0,0,.45); ${o.producto ? "background: #fff;" : ""} }
.foto img { display: block; width: 100%; height: 100%; object-fit: ${o.producto ? "contain" : "cover"}; ${o.producto ? "padding: 28px;" : ""} }
.abajo { margin-top: ${vertical ? 52 : 26}px; text-align: center; }
.f { font-family: "Archivo XB"; font-size: ${Math.round(50 * k)}px; line-height: 1.15; }
.a { margin-top: ${vertical ? 40 : 16}px; font-family: "Archivo M"; font-size: ${Math.round(54 * k)}px; }
.a b { font-family: "Archivo N"; font-weight: normal; }
.d { margin-top: 6px; font-family: "Archivo N"; color: #F07A1E; font-size: ${Math.round(58 * k)}px; }
.pie { margin-top: ${vertical ? 44 : 24}px; border-top: 3px solid #F07A1E; padding-top: ${vertical ? 30 : 18}px;
  display: flex; justify-content: space-between; font-family: "Archivo XB"; font-size: ${Math.round(34 * k)}px; }
</style></head><body>
${lineas(W, H)}
<div class="cab"><img src="logo.png"></div>
<div class="txt"><div class="t">${esc(d.titulo)}</div><div class="r">${esc(d.remate)}</div></div>
<div class="foto"><img src="foto.jpg"></div>
<div class="abajo"><div class="f">${esc(d.frase)}</div><div class="a">${accion(d.accion)}</div>${d.destaque ? `<div class="d">${esc(d.destaque)}</div>` : ""}</div>
<div class="pie"><span>${esc(o.web || "www.hetnacnc.com")}</span>${o.whatsapp ? `<span>WhatsApp: ${esc(o.whatsapp)}</span>` : ""}</div>
</body></html>`
}

// «Instálala en hetnacnc.com/app» → la página en negritas
const accion = (s: string) => esc(s).replace(/((?:www\.)?hetnacnc\.com[^\s]*)/i, "<b>$1</b>")

/** Líneas naranjas finas en diagonal, como el ejemplo. */
function lineas(W: number, H: number) {
  const l = (x1: number, y1: number, x2: number, y2: number, o = 0.35) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#F07A1E" stroke-opacity="${o}" stroke-width="1.6"/>`
  return `<svg class="lineas" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
${l(W - 320, 0, W, 260)}${l(W - 180, 0, W, 140, 0.25)}${l(W, H * 0.33, W - 260, H * 0.5, 0.3)}${l(0, H * 0.58, 220, H * 0.72, 0.3)}
${l(0, H - 380, 300, H - 120, 0.25)}${l(W, H - 460, W - 340, H - 180, 0.28)}
<circle cx="${W - 300}" cy="${Math.round(H * 0.28)}" r="2.5" fill="#F07A1E" fill-opacity=".5"/><circle cx="60" cy="${Math.round(H * 0.6)}" r="2.5" fill="#F07A1E" fill-opacity=".5"/>
</svg>`
}

async function bajar(url: string, archivo: string) {
  if (/^https?:/i.test(url)) {
    const r = await fetch(url, { signal: AbortSignal.timeout(120_000) })
    if (!r.ok) throw new Error(`No se pudo bajar la foto (${r.status})`)
    fs.writeFileSync(archivo, Buffer.from(await r.arrayBuffer()))
  } else fs.copyFileSync(url, archivo)
}

function capturar(html: string, ancho: number, alto: number, salida: string) {
  return new Promise<boolean>((res) => {
    const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", `--window-size=${ancho},${alto}`, "--virtual-time-budget=5000", `--screenshot=${salida}`, `file://${html}`]
    const c = spawn(chromeBin()!, args, { stdio: "ignore", detached: true })
    const t = setTimeout(() => { try { process.kill(-c.pid!, "SIGKILL") } catch {} ; res(false) }, 60_000)
    c.on("close", () => { clearTimeout(t); try { process.kill(-c.pid!, "SIGKILL") } catch {} ; res(fs.existsSync(salida)) })
    c.on("error", () => { clearTimeout(t); res(false) })
  })
}

/**
 * Hace el póster de marca. Con `foto` (producto) usa esa foto real; sin foto
 * pide una a la IA (tope diario). Regresa { png, idea, costo } o null.
 */
export async function posterMarca(
  d: { texto: string; titulo?: string; formato?: "9:16" | "4:5"; foto?: string | null; producto?: boolean; precio?: string; idea?: IdeaMarca; fotoRespaldo?: string | null },
  logger?: any
) {
  if (!posterMarcaListo()) return null
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-marca-"))
  try {
    const producto = !!(d.producto && d.foto)
    let idea = d.idea || null
    if (!idea && (process.env.ANTHROPIC_API_KEY || "").trim() && process.env.SOCIAL_IA !== "off")
      idea = await ideaMarca(d.texto, d.titulo || "", producto).catch((e) => { logger?.warn?.(`[poster-marca] IA: ${e.message}`); return null })
    idea ||= ideaBasica(d.titulo || d.texto, { producto, precio: d.precio })
    const alto = d.formato === "9:16" ? 1920 : 1350
    let costo = 0
    let fotoUrl = d.foto || null
    if (!fotoUrl && (process.env.FAL_KEY || "").trim() && idea.foto) {
      const hoy = new Date().toISOString().slice(0, 10)
      if (hechas.dia !== hoy) { hechas.dia = hoy; hechas.n = 0 }
      if (hechas.n < TOPE_IA_DIA()) {
        hechas.n++
        const out = await fal(MODELO_FOTO(), {
          prompt: `${idea.foto}. Editorial advertising photograph, bright natural light, realistic skin, sharp focus, authentic Mexican machine shop. No text, no letters, no logos, no watermark.`,
          image_size: { width: 1280, height: 896 }, num_images: 1, output_format: "jpeg", safety_tolerance: "2",
        }, 5).catch(() => null)
        fotoUrl = out?.images?.[0]?.url || null
        if (fotoUrl) costo += 0.06
      }
    }
    fotoUrl ||= d.fotoRespaldo || null
    if (!fotoUrl) throw new Error("sin foto")
    const crudo = path.join(dir, "foto-original")
    await bajar(fotoUrl, crudo)
    const img = sharp(crudo).rotate()
    await (producto ? img.resize(1200, 1200, { fit: "inside" }).flatten({ background: "#ffffff" }) : img.resize(1200, 900, { fit: "cover", position: "attention" }))
      .jpeg({ quality: 90 }).toFile(path.join(dir, "foto.jpg"))
    for (const f of ["Archivo-900.ttf", "Archivo-800.ttf", "Archivo-500.ttf"]) fs.copyFileSync(path.join(carpetaFuentes(), f), path.join(dir, f))
    fs.copyFileSync(path.join(ASSETS(), "marca", "logo-hetna.png"), path.join(dir, "logo.png"))
    fs.writeFileSync(path.join(dir, "index.html"), htmlMarca(idea, { alto, producto, whatsapp: EMPRESA_WHATSAPP_TEXTO }))
    const salida = path.join(dir, "marca.png")
    if (!(await capturar(path.join(dir, "index.html"), 1080, alto, salida))) throw new Error("Chrome no tomó la imagen")
    const png = await sharp(salida).resize(1080, alto, { fit: "cover", position: "top" }).png().toBuffer()
    return { png, idea, costo, foto: fotoUrl }
  } catch (e) {
    logger?.warn?.(`[poster-marca] ${(e as Error).message}; se usa el póster de siempre`)
    return null
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

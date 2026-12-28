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
//
// 25 dic 2026 · Productos: diseño propio (htmlProducto). La pieza ocupa más de
// la mitad de la imagen, de orilla a orilla, sacada de su hoja o su fondo blanco
// (./foto-pieza); antes la portada del PDF iba completa en un recuadro y no se
// alcanzaba a ver qué era.
import Anthropic from "@anthropic-ai/sdk"
import fs from "fs"
import os from "os"
import path from "path"
import { spawn } from "child_process"
import sharp from "sharp"

import { modeloIA } from "../ia-modelo"
import { EMPRESA_WHATSAPP_TEXTO } from "./poster-pro-datos"
import { fal } from "./fal"
import { sacarPieza, type Pieza } from "./foto-pieza"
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
      (producto
        ? " Es un producto de la tienda: el título nombra el producto (sin su número de práctica ni «PDF gratis»). " +
          "Si es una guía, curso o práctica en PDF, el título dice lo que la persona va a lograr hacer, con verbo (ej. TALLA UN MEDALLÓN EN RELIEVE), y el remate dice de qué es (ej. Práctica 16 de Vectric Aspire). " +
          "En «destaque» va «PDF gratis», «Plano gratis» o el precio, sólo si la publicación lo dice."
        : ""),
    messages: [{ role: "user", content: `Título: ${titulo}\nPublicación:\n${String(texto).slice(0, 1500)}` }],
  } as any)
  return JSON.parse(r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(""))
}

/** Idea sin IA (respaldo): del título. */
export function ideaBasica(titulo: string, o: { producto?: boolean; precio?: string } = {}): IdeaMarca {
  const t = String(titulo || "HETNA CNC").replace(/\s+/g, " ").trim()
  // «Práctica 16 de Vectric Aspire: relieve 3D desde cero (PDF gratis)»
  const guia = o.producto && /^(.{4,60}?):\s*(.+?)\s*\((PDF gratis|plano gratis)\)$/i.exec(t)
  if (guia) return { titulo: guia[2].toUpperCase(), remate: guia[1], frase: "Guía paso a paso con capturas", accion: "Descárgala en hetnacnc.com", destaque: guia[3], foto: "" }
  // Un archivo o un plano no se envía ni lo fabrica un taller: se descarga
  const digital = !!o.producto && /\b(dxf|stl|svg|pdf|archivos?|planos?|plantillas?)(?![a-zñáéíóú])/i.test(t)
  const beneficio = digital ? "Archivo digital" : "Envío a todo México"
  const pal = t.split(" ")
  const corte = Math.min(pal.length, pal.length > 5 ? 3 : pal.length)
  return {
    titulo: pal.slice(0, corte).join(" ").toUpperCase(),
    remate: pal.slice(corte, corte + 7).join(" ") || (o.producto ? "Nuevo en la tienda" : "En HETNA CNC"),
    frase: digital ? "Listo para usar en tu taller" : o.producto ? "Hecho por talleres CNC de México" : "Fabricación CNC en todo México",
    accion: digital ? "Descárgalo en hetnacnc.com" : o.producto ? "Cómpralo en hetnacnc.com" : "Entra a hetnacnc.com",
    destaque: o.precio ? `${o.precio} · ${beneficio}` : beneficio,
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

/** Tamaño del título para que quepa en los renglones dados (Archivo Black mide ~0.66 de ancho por letra). */
export function tamTitulo(t: string, ancho: number, max: number, renglones = 2) {
  for (let tam = max; tam > 44; tam -= 2) {
    const caben = ancho / (tam * 0.68)
    let n = 1
    let van = 0
    for (const p of t.split(" ")) {
      if (p.length > caben) { n = 99; break }
      if (van && van + 1 + p.length > caben) { n++; van = p.length } else van += (van ? 1 : 0) + p.length
    }
    if (n <= renglones) return tam
  }
  return 44
}

const altoFotoDe = (H: number) => Math.round(H * (H >= 1800 ? 0.58 : 0.57))

/**
 * HTML del póster de un producto: la pieza de orilla a orilla arriba, sello con
 * el precio o «PDF gratis», título grande, botón y contacto.
 */
export function htmlProducto(d: IdeaMarca, o: { alto: number; pieza: Pick<Pieza, "modo" | "ancho" | "alto" | "hoja">; web?: string; whatsapp?: string }) {
  const W = 1080, H = o.alto
  const vertical = H >= 1800
  const k = vertical ? 1.12 : 1
  const altoFoto = altoFotoDe(H)
  const { modo, ancho, alto, hoja } = o.pieza
  // Una foto cubre todo si se pierde poca orilla. La que salió de una hoja ya viene
  // al ras de la pieza y casi no se puede cortar: va completa, y su orilla
  // se alarga (atras.jpg) para llenar los lados
  const rel = ancho / alto / (W / altoFoto)
  const cubre = modo === "llena" && rel > (hoja ? 0.85 : 0.68) && rel < 1.17
  const angosta = ancho / alto < 1.15 // no llega a la esquina del logo: puede ser más alta
  const caja = modo === "suelta"
    ? `left: 64px; right: 64px; top: ${angosta ? 48 : 128}px; bottom: ${angosta ? 84 : 100}px; mix-blend-mode: multiply;`
    : cubre ? "inset: 0;" : `left: 0; right: 0; top: ${angosta ? 0 : 60}px; bottom: ${angosta ? 0 : 20}px;`
  // Medidas reales de la foto ya acomodada, para difuminarle la orilla
  const [bw, bh] = [W, altoFoto - (angosta ? 0 : 80)]
  const esc1 = Math.min(bw / ancho, bh / alto)
  const [fw, fh] = [Math.round(ancho * esc1), Math.round(alto * esc1)]
  const difumina = modo === "llena" && !cubre
    ? `-webkit-mask-image: linear-gradient(90deg, transparent 0, #000 ${fw < bw - 4 ? 46 : 0}px, #000 calc(100% - ${fw < bw - 4 ? 46 : 0}px), transparent 100%), linear-gradient(180deg, transparent 0, #000 ${fh < bh - 4 ? 40 : 0}px, #000 calc(100% - ${fh < bh - 4 ? 40 : 0}px), transparent 100%); -webkit-mask-composite: source-in; width: ${fw}px; height: ${fh}px; margin: auto;`
    : ""
  const tT = tamTitulo(d.titulo, W - 120, Math.round(104 * k), vertical ? 3 : 2)
  // «$640 MXN · Envío a todo México»: lo primero grande en el sello, lo demás chico
  const [sello, ...resto] = String(d.destaque || "").split(/\s*·\s*/)
  const tS = Math.max(24, Math.min(58, Math.floor(600 / (sello.length * 0.7 || 1)))) // en un renglón
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: "Archivo N"; src: url("Archivo-900.ttf"); }
@font-face { font-family: "Archivo XB"; src: url("Archivo-800.ttf"); }
@font-face { font-family: "Archivo M"; src: url("Archivo-500.ttf"); }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
body { position: relative; background: radial-gradient(120% 70% at 50% 60%, #1B2F55 0%, #13254A 50%, #0C1833 100%); color: #fff; font-family: "Archivo XB"; }
.foto { position: absolute; left: 0; top: 0; width: ${W}px; height: ${altoFoto}px; overflow: hidden; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 64px), 0 100%);
  background: ${modo === "suelta" ? "radial-gradient(75% 75% at 50% 48%, #FFFFFF 0%, #F3F5F9 55%, #D5DCE8 100%)" : "#0E1D3D"}; }
.raya { position: absolute; left: 0; top: 0; width: ${W}px; height: ${altoFoto + 12}px; background: #F07A1E; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 64px), 0 100%); }
.atras { position: absolute; inset: -30px; background: url("atras.jpg") center / 100% 100%; filter: blur(18px) brightness(.94); }
.pieza { position: absolute; ${caja} ${difumina} background: url("foto.jpg") center / ${cubre ? "cover" : "contain"} no-repeat; }
.logo { position: absolute; left: 0; top: 36px; background: #fff; border-radius: 0 20px 20px 0; padding: 14px 30px 14px 40px; box-shadow: 0 10px 30px rgba(0,0,0,.3); }
.logo img { display: block; width: ${Math.round(300 * k)}px; }
.sello { position: absolute; right: 44px; top: ${altoFoto - 128}px; white-space: nowrap; background: #F07A1E; color: #fff; border-radius: 22px; padding: 18px 34px; transform: rotate(-3.4deg);
  font-family: "Archivo N"; font-size: ${Math.round(tS * k)}px; line-height: 1; text-transform: uppercase; box-shadow: 0 16px 36px rgba(0,0,0,.4); border: 5px solid #fff; }
.txt { position: absolute; left: 60px; right: 60px; top: ${altoFoto + 34}px; bottom: ${vertical ? 90 : 38}px; display: flex; flex-direction: column; }
.r { color: #FF9A3D; font-size: ${Math.round((d.remate.length > 34 ? 32 : 38) * k)}px; line-height: 1.12; }
.t { margin-top: 10px; font-family: "Archivo N"; font-size: ${tT}px; line-height: 1; letter-spacing: -1.5px; text-transform: uppercase; text-wrap: balance; }
.f { margin-top: 16px; font-family: "Archivo M"; font-size: ${Math.round(37 * k)}px; line-height: 1.16; color: #DCE4F2; }
.fin { margin-top: auto; }
.boton { background: #F07A1E; border-radius: 18px; padding: ${Math.round(21 * k)}px 26px; text-align: center; font-size: ${Math.round((d.accion.length > 30 ? 38 : 43) * k)}px; line-height: 1.05; }
.pie { margin-top: 20px; display: flex; justify-content: space-between; font-size: ${Math.round(27 * k)}px; color: #DCE4F2; }
</style></head><body>
<div class="raya"></div>
<div class="foto">${modo === "llena" && !cubre ? '<div class="atras"></div>' : ""}<div class="pieza"></div></div>
<div class="logo"><img src="logo.png"></div>
${sello ? `<div class="sello">${esc(sello)}</div>` : ""}
<div class="txt"><div class="r">${esc(d.remate)}</div><div class="t">${esc(d.titulo)}</div><div class="f">${esc([d.frase, ...resto].filter(Boolean).join(" · "))}</div>
<div class="fin"><div class="boton">${esc(d.accion)}</div><div class="pie"><span>${esc(o.web || "www.hetnacnc.com")}</span>${o.whatsapp ? `<span>WhatsApp: ${esc(o.whatsapp)}</span>` : ""}</div></div></div>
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
    const pieza = producto ? await sacarPieza(fs.readFileSync(crudo)) : null
    await (pieza
      ? sharp(pieza.buf).resize(1400, 1400, { fit: "inside", kernel: "lanczos3" }).sharpen({ sigma: 0.8 })
      : sharp(crudo).rotate().resize(1200, 900, { fit: "cover", position: "attention" })
    ).jpeg({ quality: 92 }).toFile(path.join(dir, "foto.jpg"))
    // Orilla de la foto alargada: rellena lo que la foto no cubre sin bordes a la vista
    if (pieza?.modo === "llena") {
      // 2 % adentro: la mera orilla puede traer un filo blanco del recorte
      const [mx, my] = [Math.round(pieza.ancho * 0.02), Math.round(pieza.alto * 0.02)]
      const chica = await sharp(pieza.buf)
        .extract({ left: mx, top: my, width: pieza.ancho - 2 * mx, height: pieza.alto - 2 * my })
        .resize(400, 400, { fit: "inside" }).toBuffer({ resolveWithObject: true })
      const [aw, ah] = [chica.info.width, chica.info.height]
      const meta = 1080 / altoFotoDe(alto)
      const dx = Math.max(0, Math.round((ah * meta - aw) / 2))
      const dy = Math.max(0, Math.round((aw / meta - ah) / 2))
      await sharp(chica.data).extend({ left: dx, right: dx, top: dy, bottom: dy, extendWith: "copy" }).jpeg({ quality: 85 }).toFile(path.join(dir, "atras.jpg"))
    }
    for (const f of ["Archivo-900.ttf", "Archivo-800.ttf", "Archivo-500.ttf"]) fs.copyFileSync(path.join(carpetaFuentes(), f), path.join(dir, f))
    fs.copyFileSync(path.join(ASSETS(), "marca", "logo-hetna.png"), path.join(dir, "logo.png"))
    fs.writeFileSync(path.join(dir, "index.html"), pieza ? htmlProducto(idea, { alto, pieza, whatsapp: EMPRESA_WHATSAPP_TEXTO }) : htmlMarca(idea, { alto, whatsapp: EMPRESA_WHATSAPP_TEXTO }))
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

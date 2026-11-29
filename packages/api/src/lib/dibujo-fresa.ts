// Dibujo con medidas de una fresa o broca (29 nov 2026). Vertical, como las
// fichas de los fabricantes: la fresa en gris metálico, a escala, con flechas de
// largo de corte (izquierda), largo total (derecha), zanco (abajo) y radio,
// diámetro o ángulo de la punta (arriba). Medidas en mm y en pulgadas.
//
// Sólo se dibuja con medidas explícitas (las que llena el taller). Nunca se
// adivinan del nombre: una medida mal puesta en una herramienta es peor que no
// tener dibujo.
import sharp from "sharp"

export const TIPOS_FRESA = [
  "plana", "bola", "conica_bola", "v", "media_cana", "redondeo", "recta_madera", "espiral", "desbaste", "piedra", "diamante",
] as const
export type TipoFresa = (typeof TIPOS_FRESA)[number]

export const NOMBRE_TIPO: Record<TipoFresa, string> = {
  plana: "Fresa plana (end mill)",
  bola: "Fresa punta bola (ball nose)",
  conica_bola: "Fresa cónica punta bola",
  v: "Fresa en V",
  media_cana: "Fresa de media caña",
  redondeo: "Fresa de redondeo",
  recta_madera: "Fresa recta para madera",
  espiral: "Fresa espiral (1 filo)",
  desbaste: "Fresa de desbaste",
  piedra: "Fresa para piedra",
  diamante: "Punta de diamante",
}

export type MedidasFresa = {
  tipo: TipoFresa
  zanco: number // mm
  total: number // mm
  corte: number // mm (largo de filos)
  diametro?: number | null // mm, diámetro de corte
  radio?: number | null // mm, radio de la punta (bola, cónica)
  angulo?: number | null // grados (V, diamante, cónica: ángulo incluido)
  filos?: number | null
}

/** Revisa que las medidas alcancen para dibujar; regresa el problema o null. */
export function problemaMedidas(m: Partial<MedidasFresa>): string | null {
  if (!m.tipo || !TIPOS_FRESA.includes(m.tipo as TipoFresa)) return "tipo de fresa desconocido"
  const pos = (x: any) => typeof x === "number" && isFinite(x) && x > 0
  if (!pos(m.zanco) || !pos(m.total) || !pos(m.corte)) return "faltan zanco, largo total o largo de corte"
  if (m.corte! >= m.total!) return "el largo de corte debe ser menor que el total"
  if (m.zanco! > 60 || m.total! > 400) return "medidas fuera de rango"
  if (["v", "diamante"].includes(m.tipo!) && !pos(m.angulo)) return "falta el ángulo"
  if (["bola", "conica_bola"].includes(m.tipo!) && !pos(m.radio) && !pos(m.diametro)) return "falta el radio de la punta"
  if (!["v", "diamante", "bola", "conica_bola"].includes(m.tipo!) && !pos(m.diametro)) return "falta el diámetro de corte"
  return null
}

const mm = (v: number) => `${+v.toFixed(3)}`.replace(/\.?0+$/, (s) => (s.startsWith(".") ? "" : s)) + " mm"
const FRACC = [[1, 8], [3, 16], [1, 4], [5, 16], [3, 8], [1, 2], [5, 8], [3, 4], [1, 1]] as const
/** Pulgadas: fracción común si coincide (1/8", 1/4"…), si no decimal. */
export function pulgadas(v: number) {
  const inch = v / 25.4
  const ent = Math.floor(inch + 1e-6)
  const resto = inch - ent
  for (const [a, b] of FRACC) if (Math.abs(resto - a / b) < 0.004 && a !== b) return `${ent ? ent + "-" : ""}${a}/${b}"`
  if (Math.abs(resto) < 0.004 && ent) return `${ent}"`
  return `${inch.toFixed(inch < 1 ? 3 : 2)}"`
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;")

/** SVG 1000×1250 del dibujo. */
export function svgFresa(m: MedidasFresa): string {
  const W = 1000, H = 1250
  const d = m.diametro || (m.radio ? m.radio * 2 : 0) || m.zanco
  const cabeza = ["recta_madera", "media_cana", "redondeo"].includes(m.tipo) || (m.tipo === "v" && d > m.zanco * 1.4)
  // Escala: el largo total ocupa ~820 px de alto; el ancho no pasa de 380 px
  let k = 820 / m.total
  const anchoMax = Math.max(d, m.zanco)
  if (anchoMax * k > 380) k = 380 / anchoMax
  const cx = 470
  const yTop = 210, yBot = yTop + m.total * k
  const rz = Math.max((m.zanco * k) / 2, 9)
  const rc = Math.max((d * k) / 2, ["v", "diamante", "conica_bola"].includes(m.tipo) ? rz : 4)
  const yCorte = yTop + m.corte * k
  const P: string[] = []

  // ── Zanco (cilindro) ──
  P.push(`<rect x="${cx - rz}" y="${yCorte}" width="${rz * 2}" height="${yBot - yCorte}" rx="3" fill="url(#metal)"/>`)
  P.push(`<line x1="${cx - rz}" y1="${yBot - 6}" x2="${cx + rz}" y2="${yBot - 6}" stroke="#7d848c" stroke-width="2"/>`)

  // ── Parte de corte según el tipo ──
  const filoColor = m.tipo === "piedra" ? "url(#diam)" : "url(#corte)"
  const hel = (x0: number, x1: number, y0: number, y1: number, n: number) => {
    const out: string[] = []
    const paso = Math.max((x1 - x0) * 1.1, 26)
    for (let y = y0 + 6; y < y1 - 4; y += paso / Math.max(1, Math.min(n, 4)) ) {
      out.push(`<path d="M${x0} ${y} Q ${(x0 + x1) / 2} ${y + paso * 0.35} ${x1} ${y + paso * 0.7}" stroke="#2b3138" stroke-opacity=".55" stroke-width="3" fill="none"/>`)
    }
    return out.join("")
  }
  const filos = m.filos || 2
  if (m.tipo === "v" || m.tipo === "diamante") {
    const a = ((m.angulo || 60) * Math.PI) / 360
    const rr = cabeza ? rc : rz
    const alto = Math.min(rr / Math.tan(a), yCorte - yTop)
    const yv = yTop + alto
    P.push(`<polygon points="${cx},${yTop} ${cx + rr},${yv} ${cx + rr},${yCorte} ${cx - rr},${yCorte} ${cx - rr},${yv}" fill="${m.tipo === "diamante" ? "url(#metal)" : filoColor}"/>`)
    P.push(`<line x1="${cx}" y1="${yTop}" x2="${cx}" y2="${yCorte}" stroke="#2b3138" stroke-opacity=".35" stroke-width="2"/>`)
    if (m.tipo === "diamante") P.push(`<circle cx="${cx}" cy="${yTop + 6}" r="5" fill="#d8f1ff" stroke="#6aa9c9"/>`)
  } else if (m.tipo === "conica_bola") {
    const r = Math.max(((m.radio || d / 2) * k), 3)
    P.push(`<path d="M${cx - r} ${yTop + r} A ${r} ${r} 0 0 1 ${cx + r} ${yTop + r} L ${cx + rz} ${yCorte} L ${cx - rz} ${yCorte} Z" fill="${filoColor}"/>`)
    P.push(hel(cx - rz * 0.8, cx + rz * 0.8, yTop + 30, yCorte, filos))
  } else if (cabeza) {
    // cabeza ancha sobre zanco (madera): cuerpo, carburo y perfil
    const yH = yTop + Math.min(m.corte * k, (yCorte - yTop))
    if (m.tipo === "media_cana") P.push(`<path d="M${cx - rc} ${yH} A ${rc} ${yH - yTop} 0 0 1 ${cx + rc} ${yH} Z" fill="${filoColor}"/>`)
    else if (m.tipo === "redondeo") P.push(`<path d="M${cx - rz * 1.1} ${yTop} L ${cx + rz * 1.1} ${yTop} L ${cx + rz * 1.1} ${yTop + 8} Q ${cx + rz * 1.1} ${yH - 4} ${cx + rc} ${yH} L ${cx - rc} ${yH} Q ${cx - rz * 1.1} ${yH - 4} ${cx - rz * 1.1} ${yTop + 8} Z" fill="${filoColor}"/>`)
    else P.push(`<rect x="${cx - rc}" y="${yTop}" width="${rc * 2}" height="${yH - yTop}" rx="4" fill="${filoColor}"/>`)
    P.push(`<rect x="${cx - rz}" y="${yH}" width="${rz * 2}" height="${yCorte - yH}" fill="url(#metal)"/>`)
    if (m.tipo === "redondeo") P.push(`<circle cx="${cx}" cy="${yTop - 14}" r="${rz * 0.9}" fill="url(#metal)" stroke="#7d848c"/>`)
  } else {
    // cilíndricas: plana, bola, espiral, desbaste, piedra
    const r = rc
    const punta = m.tipo === "bola" ? `M${cx - r} ${yTop + r} A ${r} ${r} 0 0 1 ${cx + r} ${yTop + r}` : `M${cx - r} ${yTop + 2} L ${cx + r} ${yTop + 2}`
    P.push(`<path d="${punta} L ${cx + r} ${yCorte} L ${cx - r} ${yCorte} Z" fill="${filoColor}"/>`)
    if (rc < rz) P.push(`<polygon points="${cx - rc},${yCorte} ${cx + rc},${yCorte} ${cx + rz},${yCorte + 14} ${cx - rz},${yCorte + 14}" fill="url(#metal)"/>`)
    if (m.tipo === "desbaste" || m.tipo === "piedra") {
      for (let y = yTop + 12; y < yCorte - 6; y += 12) P.push(`<line x1="${cx - r}" y1="${y}" x2="${cx + r}" y2="${y + 8}" stroke="#2b3138" stroke-opacity=".45" stroke-width="2"/>`)
    }
    P.push(hel(cx - r, cx + r, yTop + (m.tipo === "bola" ? r : 0), yCorte, m.tipo === "espiral" ? 1 : filos))
  }

  // ── Cotas ──
  const ink = "#142033", nar = "#C2560A"
  const flecha = (x1: number, y1: number, x2: number, y2: number) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ink}" stroke-width="3" marker-start="url(#f)" marker-end="url(#f)"/>`
  const texto = (x: number, y: number, s: string, o: { tam?: number; ancla?: string; color?: string; peso?: number } = {}) =>
    `<text x="${x}" y="${y}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${o.tam || 34}" font-weight="${o.peso || 700}" fill="${o.color || ink}" text-anchor="${o.ancla || "middle"}">${esc(s)}</text>`
  const ancho = Math.max(rc, rz) + (cabeza ? 0 : 0)
  // corte (izquierda)
  const xL = cx - ancho - 70
  P.push(`<line x1="${xL - 20}" y1="${yTop}" x2="${cx - ancho - 8}" y2="${yTop}" stroke="${ink}" stroke-width="1.5" stroke-dasharray="6 5"/>`)
  P.push(`<line x1="${xL - 20}" y1="${yCorte}" x2="${cx - rz - 8}" y2="${yCorte}" stroke="${ink}" stroke-width="1.5" stroke-dasharray="6 5"/>`)
  P.push(flecha(xL, yTop + 4, xL, yCorte - 4))
  P.push(texto(xL - 18, (yTop + yCorte) / 2 + 12, mm(m.corte), { ancla: "end" }))
  P.push(texto(xL - 18, (yTop + yCorte) / 2 + 48, `corte · ${pulgadas(m.corte)}`, { ancla: "end", tam: 24, peso: 400 }))
  // total (derecha)
  const xR = cx + ancho + 80
  P.push(`<line x1="${cx + ancho + 8}" y1="${yTop}" x2="${xR + 20}" y2="${yTop}" stroke="${ink}" stroke-width="1.5" stroke-dasharray="6 5"/>`)
  P.push(`<line x1="${cx + rz + 8}" y1="${yBot}" x2="${xR + 20}" y2="${yBot}" stroke="${ink}" stroke-width="1.5" stroke-dasharray="6 5"/>`)
  P.push(flecha(xR, yTop + 4, xR, yBot - 4))
  P.push(texto(xR + 22, (yTop + yBot) / 2 + 12, mm(m.total), { ancla: "start" }))
  P.push(texto(xR + 22, (yTop + yBot) / 2 + 48, `total · ${pulgadas(m.total)}`, { ancla: "start", tam: 24, peso: 400 }))
  // zanco (abajo)
  const yZ = yBot + 50
  P.push(flecha(cx - rz, yZ, cx + rz, yZ))
  P.push(`<line x1="${cx - rz}" y1="${yBot + 6}" x2="${cx - rz}" y2="${yZ + 12}" stroke="${ink}" stroke-width="1.5"/><line x1="${cx + rz}" y1="${yBot + 6}" x2="${cx + rz}" y2="${yZ + 12}" stroke="${ink}" stroke-width="1.5"/>`)
  P.push(texto(cx, yZ + 48, `zanco Ø ${mm(m.zanco)} · ${pulgadas(m.zanco)}`))
  // punta (arriba)
  const yP = yTop - 70
  let punta = ""
  if (m.tipo === "v" || m.tipo === "diamante") punta = `${m.angulo}°` + (m.diametro ? ` · Ø ${mm(m.diametro)}` : "")
  else if (m.tipo === "bola" || m.tipo === "conica_bola") punta = `R ${mm(m.radio || d / 2)}` + (m.tipo === "conica_bola" && m.angulo ? ` · ${m.angulo}°` : "")
  else punta = `Ø ${mm(d)} · ${pulgadas(d)}`
  P.push(texto(cx, yP, punta, { color: nar, tam: 40 }))
  if (!["v", "diamante"].includes(m.tipo) && !(m.tipo === "conica_bola")) {
    const r = Math.max(rc, 4)
    P.push(flecha(cx - r, yTop - 28, cx + r, yTop - 28))
  } else {
    P.push(`<line x1="${cx}" y1="${yP + 14}" x2="${cx}" y2="${yTop - 8}" stroke="${nar}" stroke-width="2" marker-end="url(#fn)"/>`)
  }

  const titulo = `${NOMBRE_TIPO[m.tipo]}${m.filos ? ` · ${m.filos} ${m.filos === 1 ? "filo" : "filos"}` : ""}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
<linearGradient id="metal" x1="0" x2="1"><stop offset="0" stop-color="#8d949b"/><stop offset=".35" stop-color="#eef1f4"/><stop offset=".55" stop-color="#c3c9cf"/><stop offset="1" stop-color="#6f767d"/></linearGradient>
<linearGradient id="corte" x1="0" x2="1"><stop offset="0" stop-color="#5b6168"/><stop offset=".4" stop-color="#b9bfc5"/><stop offset=".6" stop-color="#8e959c"/><stop offset="1" stop-color="#4a5056"/></linearGradient>
<linearGradient id="diam" x1="0" x2="1"><stop offset="0" stop-color="#2f6d5e"/><stop offset=".45" stop-color="#7fc9b0"/><stop offset="1" stop-color="#25594c"/></linearGradient>
<marker id="f" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="#142033"/></marker>
<marker id="fn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 L10 5 L0 9 z" fill="#C2560A"/></marker>
</defs>
<rect width="${W}" height="${H}" fill="#ffffff"/>
${texto(60, 70, titulo, { ancla: "start", tam: 36 })}
${P.join("\n")}
${texto(60, H - 40, "HETNA CNC", { ancla: "start", tam: 24, color: "#C2560A" })}
${texto(W - 60, H - 40, "Dibujo ilustrativo a escala · medidas en mm", { ancla: "end", tam: 22, peso: 400, color: "#6B675C" })}
</svg>`
}

/** PNG del dibujo (1000×1250). */
export async function pngFresa(m: MedidasFresa): Promise<Buffer> {
  return sharp(Buffer.from(svgFresa(m))).png({ compressionLevel: 9 }).toBuffer()
}

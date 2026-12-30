// El plan de corte para sierra de un mueble o de un cuarto: junta las piezas por tablero, las acomoda
// de lado a lado (lib/generador/corteSierra.ts) y arma la hoja para imprimir. Usa los mismos datos que
// el Excel, así los números y las medidas de corte son los mismos en todos lados.
import { type PiezaMueble, ladosPieza, materialDe } from "@/lib/generador/componentes"
import { type HojaSierra, type OpcionesSierra, type PasoSierra, type PiezaSierra, pasosDeHoja, planSierra } from "@/lib/generador/corteSierra"
import { piezaSinCanto } from "@/lib/generador/descuentoCanto"

import type { DatosExcel } from "./excelMueble"

export type AjustesSierra = { disco: number; canteo: number }
export const SIERRA_INICIO: AjustesSierra = { disco: 3.2, canteo: 5 }
export type HojaPlan = { grupo: string; /** desde 1, dentro de su tablero */ n: number; de: number; hoja: HojaSierra; o: OpcionesSierra; pasos: PasoSierra[] }
export type PlanMueble = { hojas: HojaPlan[]; cortes: number; /** nombre de la pieza que no cabe en su hoja */ noCaben: string[]; /** piezas que no son un rectángulo liso: la sierra las deja en bruto */ aMano: PiezaSierra[] }
export type DatosSierra = Pick<DatosExcel, "nombre" | "piezas" | "copias" | "numeros" | "veta" | "canto" | "hojas">

const nombreCorto = (n: string) => (n.includes(":") ? n.slice(n.indexOf(":") + 1).trim() : n)
/** Un hueco chico es un barreno pasado (confirmat, jaladera), no un recorte. */
const BARRENO_MAX = 40
/** Un rectángulo liso: cuatro esquinas y ningún recorte (los barrenos y ranuras van aparte). */
const esRecta = (p: PiezaMueble) => {
  const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
  const cerca = (v: number, l: number[]) => Math.abs(v - Math.min(...l)) < 0.01 || Math.abs(v - Math.max(...l)) < 0.01
  const chico = (h: [number, number][]) => [0, 1].every((k) => Math.max(...h.map((q) => q[k])) - Math.min(...h.map((q) => q[k])) <= BARRENO_MAX)
  return p.huecos.every(chico) && p.contorno.every(([u, v]) => cerca(u, us) && cerca(v, vs))
}

/** Lo que el usuario escribió, sin salirse de lo que tiene sentido en una sierra. */
export function ajustesSierra(x: unknown): AjustesSierra {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>
  const n = (v: unknown, ini: number, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : ini)
  return { disco: n(o.disco, SIERRA_INICIO.disco, 1, 8), canteo: n(o.canteo, SIERRA_INICIO.canteo, 0, 30) }
}

export function planDeMueble(d: DatosSierra, a: AjustesSierra): PlanMueble {
  const grupos = new Map<string, PiezaSierra[]>(), aMano: PiezaSierra[] = [], veces = d.copias ?? 1
  d.piezas.forEach((p, i) => {
    const { a: largo, b: ancho } = ladosPieza(piezaSinCanto(p, d.canto)), nums = d.numeros(i)
    const g = `${materialDe(p.material).nombre} ${Math.round(p.grosor * 10) / 10} mm`
    for (let c = 0; c < veces; c++) {
      const x: PiezaSierra = { id: `${i}-${c}`, n: nums[c] ?? nums[0] ?? i + 1, nombre: nombreCorto(p.nombre), largo, ancho, veta: d.veta(p) }
      grupos.set(g, [...(grupos.get(g) ?? []), x])
      if (!esRecta(p)) aMano.push(x)
    }
  })
  const hojas: HojaPlan[] = [], noCaben: string[] = []
  let cortes = 0
  for (const [grupo, piezas] of grupos) {
    const h = d.hojas?.find((x) => x.nombre === grupo), o: OpcionesSierra = { largo: h?.largo ?? 2440, ancho: h?.ancho ?? 1220, ...a }
    const r = planSierra(piezas, o)
    r.hojas.forEach((hoja, k) => hojas.push({ grupo, n: k + 1, de: r.hojas.length, hoja, o, pasos: pasosDeHoja(hoja, o) }))
    noCaben.push(...r.noCaben.map((p) => p.nombre))
    cortes += r.cortes
  }
  return { hojas, cortes, noCaben, aMano }
}

export const lista = (ps: PiezaSierra[]) => ps.map((p) => p.n).sort((a, b) => a - b).join(", ")
/** El paso en palabras: qué hacer y el detalle. `t` traduce cada parte (el PDF va siempre en español). */
export function textoPaso(s: PasoSierra, t: (x: string) => string = (x) => x): { titulo: string; detalle: string } {
  const cual = s.tiras.length === 1 ? `${t("Tira")} ${s.tiras[0] + 1}` : `${t("Tiras")} ${s.tiras.map((i) => i + 1).join(", ")}`
  const veces = s.veces === 1 ? t("corta 1 vez") : `${t("corta")} ${s.veces} ${t("veces")}`, piezas = `${s.piezas.length === 1 ? t("pieza") : t("piezas")} ${lista(s.piezas)}`
  if (s.tipo === "canteo") return { titulo: t("Empareja la orilla larga"), detalle: `${s.tope} mm. ${t("La orilla de fábrica suele venir golpeada.")}` }
  if (s.tipo === "tira") return { titulo: t("Saca tiras a lo largo"), detalle: `${cual} · ${veces} · ${piezas}` }
  if (s.tipo === "largo") return { titulo: t("Corta la tira a lo ancho"), detalle: `${cual} · ${veces} · ${piezas}` }
  return { titulo: t("Angosta la pieza"), detalle: `${cual} · ${veces} · ${piezas}` }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const f1 = (n: number) => String(Math.round(n * 10) / 10)

/** El dibujo de una hoja. `paso`: lo que se está cortando va en naranja y con raya punteada. */
export function svgHoja(h: HojaPlan, paso?: PasoSierra): string {
  const { largo: W, ancho: H, canteo: c, disco: k } = h.o, u = W / 2440
  const partes: string[] = [`<rect width="${W}" height="${H}" fill="#E9E3D6"/>`], rayas: string[] = []
  const raya = (x1: number, y1: number, x2: number, y2: number) => rayas.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#D9400B" stroke-width="${14 * u}" stroke-dasharray="${44 * u} ${22 * u}"/>`)
  const ids = new Set(paso?.piezas.map((p) => p.id))
  h.hoja.tiras.forEach((t, i) => {
    const enTira = !!paso && paso.tiras.includes(i)
    for (const tr of t.tramos) {
      const suyo = enTira && tr.piezas.some((q) => ids.has(q.p.id))
      for (const q of tr.piezas) {
        const x = c + tr.x, y = c + t.y + q.y, viva = enTira && ids.has(q.p.id), cx = x + tr.w / 2, cy = y + q.h / 2
        partes.push(`<rect x="${x}" y="${y}" width="${tr.w}" height="${q.h}" fill="${viva ? "#FFDDC2" : "#FFFFFF"}" stroke="#6F6A5E" stroke-width="${3 * u}"/>`)
        const conMedida = q.h >= 150 * u && tr.w >= 300 * u, alto = Math.min(64 * u, q.h * 0.62, tr.w * 0.4)
        partes.push(`<text x="${cx}" y="${conMedida ? cy - 4 * u : cy + alto * 0.35}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="${alto}" fill="#1B1B18">${q.p.n}</text>`)
        if (conMedida) partes.push(`<text x="${cx}" y="${cy + 54 * u}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${42 * u}" fill="#5E5C55">${f1(tr.w)} × ${f1(q.h)}</text>`)
        if (paso?.tipo === "angosto" && viva) raya(x, y + q.h + k / 2, x + tr.w, y + q.h + k / 2)
      }
      if (paso?.tipo === "largo" && suyo) raya(c + tr.x + tr.w + k / 2, c + t.y, c + tr.x + tr.w + k / 2, c + t.y + t.h)
    }
    if (paso?.tipo === "tira" && enTira) raya(0, c + t.y + t.h + k / 2, W, c + t.y + t.h + k / 2)
  })
  if (paso?.tipo === "canteo") raya(0, c, W, c)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" style="display:block">${partes.join("")}${rayas.join("")}</svg>`
}

/** El plano para imprimir: una página por hoja, con su dibujo y sus cortes en orden. */
export function htmlPlanSierra(d: { nombre: string }, p: PlanMueble, a: AjustesSierra): string {
  const css = `*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#1B1B18;margin:0;background:#fff}section{padding:10mm;page-break-after:always;break-after:page}section:last-child{page-break-after:auto;break-after:auto}h1{font-size:17px;margin:0}p{margin:3px 0 8px;font-size:12px;color:#555}svg{border:1px solid #6F6A5E;max-width:190mm}table{border-collapse:collapse;width:100%;margin-top:8px;font-size:12px}td,th{border-bottom:1px solid #CFC9BC;padding:4px 6px;text-align:left;vertical-align:top}th{background:#F3EEE4}.t{font-weight:800;font-size:14px;white-space:nowrap}.c{width:13px;height:13px;border:1.4px solid #333;display:inline-block}.i{position:fixed;right:12px;top:12px;font-size:15px;padding:10px 16px}@media print{.i{display:none}@page{size:letter portrait;margin:4mm}tr{break-inside:avoid}}`
  const cuerpo = p.hojas.map((h) => `<section><h1>${esc(d.nombre)} · ${esc(h.grupo)} · Hoja ${h.n} de ${h.de}</h1><p>Hoja de ${h.o.largo} × ${h.o.ancho} mm · disco de ${a.disco} mm · canteo de ${a.canteo} mm · medidas en mm, ya listas para cortar</p>${svgHoja(h)}<table><tr><th></th><th>#</th><th>Tope</th><th>Qué se corta</th></tr>${h.pasos.map((s, i) => { const x = textoPaso(s); return `<tr><td><span class="c"></span></td><td>${i + 1}</td><td class="t">${s.tipo === "canteo" ? "" : `${f1(s.tope)} mm`}</td><td><b>${esc(x.titulo)}</b><br>${esc(x.detalle)}</td></tr>` }).join("")}</table></section>`).join("")
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(`Plan de sierra ${d.nombre}`)}</title><style>${css}</style></head><body><button class="i" onclick="print()">Imprimir o guardar PDF</button>${cuerpo}</body></html>`
}

// HOJA DE TALLER DEL TORNO (fase 15): una página para imprimir y llevar a la máquina. Trae lo que el
// operador debe poner en el control antes de correr: montaje, ceros, radio exacto de la pieza, y los
// grados por minuto que el programa le pide al eje A en cada etapa.
import { CONTROLES_TORNO, type ControlTorno } from "./controles"

export type DatosHojaTorno = {
  nombre: string
  /** nombre del taller que imprime la hoja (opcional) */
  taller?: string
  /** dirección de la imagen del logo (opcional) */
  logo?: string
  fecha: string
  largo: number
  radioMax: number
  radioMin: number
  lineas: number
  minutos: number
  bloque: number
  margenInicio: number
  margenFin: number
  retiroZ: number
  material: string
  fresa: string
  rpm: { cilindrado: number; desbaste: number; acabado: number }
  /** con giro automático, `rpm` trae lo MÁS que se le pide a la pieza en cada etapa (en lo delgado); en lo grueso gira menos */
  giroAuto?: boolean
  ejeLargo: "X" | "Y"
  origen: "mandril" | "contrapunto"
  invertirGiro: boolean
  control: ControlTorno
  /** Mach3 con «Use Radius for Feedrate» encendido: el Rotation Radius con el que se calculó el programa (mm) */
  radioMach3?: number
  avisos: string[]
  /** media silueta: [posición a lo largo, radio] en mm */
  perfil: [number, number][]
}

/** Grados por minuto que gira el eje A cuando la pieza va a `rpm` vueltas por minuto. */
export const gradosPorMinuto = (rpm: number) => Math.round(rpm * 360)

/** Altura de retiro del programa, medida desde el centro: la esquina del bloque cuadrado más el retiro (igual que el generador). */
export const zRetiro = (bloque: number, retiro: number) => (bloque * Math.SQRT2) / 2 + retiro

/** Las etapas con lo que le piden al eje A. */
export function etapasEjeA(rpm: DatosHojaTorno["rpm"]): { etapa: string; rpm: number; gradosMin: number }[] {
  return [
    { etapa: "Cilindrado (redondear el bloque)", rpm: rpm.cilindrado, gradosMin: gradosPorMinuto(rpm.cilindrado) },
    { etapa: "Desbaste", rpm: rpm.desbaste, gradosMin: gradosPorMinuto(rpm.desbaste) },
    { etapa: "Acabado", rpm: rpm.acabado, gradosMin: gradosPorMinuto(rpm.acabado) },
  ]
}

/** Lo que hay que revisar en el control según cuál sea. */
export function ajustesDeControl(control: ControlTorno, radioMax: number, radioMin: number, gradosMax: number, radioMach3 = 0): string[] {
  const comun = `Velocidad máxima del eje A que pide el programa: ${gradosMax.toLocaleString("es-MX")} °/min. Revisa que tu eje A la alcance; si no, la máquina irá más lento y el trabajo tardará más de lo estimado.`
  if (control === "mach3" && radioMach3 > 0)
    return [
      `«Use Radius for Feedrate»: ENCENDIDO (Config → Toolpath), con «Rotation Radius» del eje A = ${radioMach3} (pantalla Settings, arriba a la derecha). Mach3 le suma la Z para saber a qué radio corta: si ahí hay otro número, el avance sale más rápido o más lento.`,
      `Radio de la pieza terminada: de ${radioMin.toFixed(2)} a ${radioMax.toFixed(2)} mm.`,
      comun,
      "Toma el tiempo de la primera pasada: si tarda muy distinto a lo estimado, revisa que el «Rotation Radius» de Mach3 sea el mismo de esta hoja.",
    ]
  if (control === "mach3")
    return [
      "«Use Radius for Feedrate»: APAGADO (o radio de giro del eje A en 0). El programa ya trae el avance calculado contando los grados como milímetros.",
      `Si tu Mach3 lo tiene encendido, el radio que usaría es el de la pieza: de ${radioMin.toFixed(2)} a ${radioMax.toFixed(2)} mm, y el avance ya no correspondería a este programa.`,
      comun,
      "Toma el tiempo de la primera pasada: si tarda muy distinto a lo estimado, el ajuste anterior es lo primero que hay que revisar.",
    ]
  if (control === "syntec")
    return ["Tiempo inverso (G93): confirma en el manual de tu control que está habilitado.", "El programa no borra desfases G92 de otros programas: reinicia el control o revisa las coordenadas.", comun]
  if (control === "grblhal") return ["Tiempo inverso (G93): necesita grblHAL o FluidNC con el eje A habilitado.", comun]
  return ["Tiempo inverso (G93): cada línea dice cuánto debe tardar; no depende del radio.", comun]
}

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
const reloj = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${Math.round(min % 60)} min` : `${Math.max(1, Math.round(min))} min`)

/** Dibujo de la pieza (silueta completa, con su eje) para la hoja. */
export function siluetaSVG(perfil: [number, number][], bloque: number): string {
  if (perfil.length < 2) return ""
  const largo = perfil[perfil.length - 1][0] - perfil[0][0]
  const rMax = Math.max(bloque / 2, ...perfil.map((p) => p[1]))
  const m = rMax * 0.25 + 4
  const n = (v: number) => +v.toFixed(2)
  const arriba = perfil.map(([x, r]) => `${n(x)},${n(-r)}`).join(" ")
  const abajo = [...perfil].reverse().map(([x, r]) => `${n(x)},${n(r)}`).join(" ")
  const x0 = perfil[0][0]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0 - m)} ${n(-rMax - m)} ${n(largo + 2 * m)} ${n(2 * rMax + 2 * m)}" role="img">
<rect x="${n(x0)}" y="${n(-bloque / 2)}" width="${n(largo)}" height="${n(bloque)}" fill="none" stroke="#999" stroke-width="${n(rMax / 60)}" stroke-dasharray="${n(rMax / 12)} ${n(rMax / 12)}"/>
<polygon points="${arriba} ${abajo}" fill="#E8D3B0" stroke="#111" stroke-width="${n(rMax / 45)}"/>
<line x1="${n(x0 - m * 0.8)}" y1="0" x2="${n(x0 + largo + m * 0.8)}" y2="0" stroke="#C2560A" stroke-width="${n(rMax / 60)}" stroke-dasharray="${n(rMax / 5)} ${n(rMax / 14)} ${n(rMax / 30)} ${n(rMax / 14)}"/>
</svg>`
}

/** La hoja completa en HTML. `tr` traduce los rótulos (identidad = español). */
export function htmlHojaTorno(d: DatosHojaTorno, tr: (s: string) => string = (s) => s, ingles = false): string {
  const control = CONTROLES_TORNO.find((c) => c.id === d.control) ?? CONTROLES_TORNO[0]
  const etapas = etapasEjeA(d.rpm)
  const gradosMax = Math.max(...etapas.map((e) => e.gradosMin))
  const ajustes = ajustesDeControl(d.control, d.radioMax, d.radioMin, gradosMax, d.radioMach3 ?? 0)
  const lista = (t: string[]) => t.map((x) => `<div><span class="check"></span>${esc(tr(x))}</div>`).join("")
  const antes = [
    "Pieza centrada y apretada en el mandril",
    "Contrapunto apoyado y con su seguro puesto",
    "Cero Z en el CENTRO del eje rotativo (no en la superficie de la pieza)",
    d.origen === "mandril" ? "Cero del largo en la cara del mandril" : "Cero del largo en la punta del contrapunto",
    "Eje A en 0",
    "La fresa no alcanza el mandril ni el contrapunto en los márgenes",
    "Primera corrida en el aire o con madera de descarte",
  ]
  return `<!doctype html><html lang="${ingles ? "en" : "es"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(tr("Hoja de taller"))} · ${esc(d.nombre)}</title><style>
@page{size:A4;margin:10mm}body{font:12px/1.4 Arial,sans-serif;color:#111;margin:0}h1{font-size:19px;margin:0 0 2px}h2{font-size:13px;margin:14px 0 6px;border-bottom:2px solid #C2560A}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f1ece2}td.n{text-align:right;white-space:nowrap}
.fila{display:flex;gap:14px}.fila>div{flex:1}.caja{border:1px solid #ddd;border-radius:6px;padding:8px}.check{display:inline-block;width:12px;height:12px;border:1px solid #333;margin-right:6px;vertical-align:-2px}
.cab{display:flex;align-items:center;gap:12px;margin-bottom:8px}.cab img{height:44px;width:auto}.cab .taller{font-size:17px;font-weight:700}.grande{font-size:17px;font-weight:700;white-space:nowrap}
svg{max-width:100%;height:auto;max-height:190px;display:block;margin:0 auto}.barra{background:#1d1d1b;color:#fff;padding:8px;text-align:center}.barra button{font:600 13px Arial;padding:6px 14px;margin-left:8px}@media print{.barra{display:none}}
</style></head><body><div class="barra">${esc(tr("Hoja de taller"))} <button onclick="print()">${esc(tr("Imprimir"))}</button></div><div style="padding:10mm">
<div class="cab">${d.logo ? `<img src="${esc(d.logo)}" alt="">` : ""}<div>${d.taller ? `<div class="taller">${esc(d.taller)}</div>` : ""}<div>${esc(tr("Hecho con HETNA CAM · Torno 4 ejes"))}</div></div></div>
<h1>${esc(tr("Hoja de taller"))} · ${esc(d.nombre)}</h1><div>${esc(d.fecha)}</div>
<div class="fila" style="margin-top:10px">
<div class="caja"><b>${esc(tr("Largo de la pieza:"))}</b> ${d.largo.toFixed(1)} mm<br><b>${esc(tr("Radio máximo de la pieza:"))}</b> <span class="grande" data-dato="radio-max">${d.radioMax.toFixed(2)} mm</span> (Ø ${(d.radioMax * 2).toFixed(2)})<br><b>${esc(tr("Radio mínimo de la pieza:"))}</b> ${d.radioMin.toFixed(2)} mm (Ø ${(d.radioMin * 2).toFixed(2)})<br><b>${esc(tr("Bloque:"))}</b> ${d.bloque} mm · <b>${esc(tr("Material:"))}</b> ${esc(tr(d.material))}</div>
<div class="caja"><b>${esc(tr("Tiempo estimado:"))}</b> ${reloj(d.minutos)}<br><b>${esc(tr("Líneas del programa:"))}</b> ${d.lineas.toLocaleString("es-MX")}<br><b>${esc(tr("Fresa:"))}</b> ${esc(tr(d.fresa))}<br><b>${esc(tr("Control:"))}</b> ${esc(tr(control.nombre))}</div>
<div class="caja">${["Folio", "Operador", "Fecha de corrida"].map((c) => `<div style="margin-bottom:6px"><b>${esc(tr(c))}:</b> <span style="display:inline-block;border-bottom:1px solid #333;width:55%">&nbsp;</span></div>`).join("")}</div>
</div>
<h2>${esc(tr("La pieza"))}</h2>${siluetaSVG(d.perfil, d.bloque)}
<h2>${esc(tr("Montaje y ceros"))}</h2>
<table><tr><th>${esc(tr("Qué"))}</th><th>${esc(tr("Cómo va"))}</th></tr>
<tr><td>${esc(tr("Eje que recorre el largo"))}</td><td>${d.ejeLargo} ${esc(tr("(el otro eje se queda en 0)"))}</td></tr>
<tr><td>${esc(tr("Eje que gira la pieza"))}</td><td>A${d.invertirGiro ? ` — ${esc(tr("giro INVERTIDO en el programa"))}` : ""}</td></tr>
<tr><td>${esc(tr("Cero Z"))}</td><td>${esc(tr("En el CENTRO del eje rotativo: Z es el radio de corte"))}</td></tr>
<tr><td>${esc(tr("Cero del largo"))}</td><td>${esc(tr(d.origen === "mandril" ? "En el mandril" : "En el contrapunto"))}</td></tr>
<tr><td>${esc(tr("Márgenes"))}</td><td>${d.margenInicio} mm ${esc(tr("al inicio"))} · ${d.margenFin} mm ${esc(tr("al final"))}</td></tr>
<tr><td>${esc(tr("Retiro seguro"))}</td><td>Z ${zRetiro(d.bloque, d.retiroZ).toFixed(1)} mm ${esc(tr("medido desde el centro"))} (${d.retiroZ} mm ${esc(tr("sobre la esquina del bloque cuadrado"))})</td></tr></table>
<h2>${esc(tr("Lo que el programa le pide al eje A"))}</h2>
<table><tr><th>${esc(tr("Etapa"))}</th><th>${esc(tr(d.giroAuto ? "Vueltas de la pieza (lo más que pide; el giro es automático)" : "Vueltas de la pieza"))}</th><th>${esc(tr("Grados por minuto del eje A"))}</th></tr>
${etapas.map((e) => `<tr><td>${esc(tr(e.etapa))}</td><td class="n">${e.rpm} rpm</td><td class="n" data-dato="grados-min">${e.gradosMin.toLocaleString("es-MX")} °/min</td></tr>`).join("")}</table>
<h2>${esc(tr("En el control"))}</h2><ul>${ajustes.map((a) => `<li>${esc(tr(a))}</li>`).join("")}</ul>
${d.avisos.length ? `<h2>${esc(tr("Avisos"))}</h2><ul>${d.avisos.map((a) => `<li>${esc(tr(a))}</li>`).join("")}</ul>` : ""}
<h2>${esc(tr("Antes de arrancar"))}</h2><div>${lista(antes)}</div>
<h2>${esc(tr("Notas"))}</h2><div style="height:60px;border:1px solid #bbb;border-radius:6px"></div>
</div></body></html>`
}

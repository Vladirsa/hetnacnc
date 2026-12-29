// El mueble armado como modelo 3D para abrirlo en otros programas:
//  · DAE (COLLADA): lo abre SketchUp Go, Pro y Studio. Cada tabla llega como pieza aparte, con su
//    nombre y su color, y agrupada por mueble.
//  · STL: lo abre también el SketchUp gratis. Es sólo la forma, en milímetros.
// Sale de las mismas piezas que se cortan (contorno, huecos y grosor). Los barrenos y las ranuras van
// en los archivos de corte, no aquí. Es de ida: lo que se cambie allá no regresa al diseño.
import { ShapeUtils, Vector2 } from "three"

import { type Accesorio, materialDe } from "./componentes"
import { type PiezaEnsamble, aMueble } from "./ensamble"

type P = [number, number]
type P3 = [number, number, number]
export type PiezaModelo = PiezaEnsamble & { material: string }
/** Un tramo de la cocina girado a su lugar (los mismos datos que usa el 3D). */
export type Tramo = { x0: number; x1: number; origen: number; giro: number; dx: number; dy: number }
/** Un cuerpo cerrado; las caras van con la vista de afuera en contra del reloj. */
export type Cuerpo = { nombre: string; grupo: string; material: string; color: string; puntos: P3[]; caras: number[][] }

const COLOR_METAL = "#8C9198"
const area = (c: P[]) => c.reduce((s, [x, y], i) => { const [a, b] = c[(i + 1) % c.length]; return s + x * b - a * y }, 0) / 2
/** sin puntos repetidos y con el giro pedido */
function limpio(c: P[], antirreloj: boolean): P[] {
  const s = c.filter(([x, y], i) => { const [a, b] = c[(i + 1) % c.length]; return Math.hypot(x - a, y - b) > 0.005 })
  return area(s) > 0 === antirreloj ? s : [...s].reverse()
}
const convexo = (c: P[]) => c.every((b, i) => { const a = c[(i + c.length - 1) % c.length], d = c[(i + 1) % c.length]; return (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]) >= -1e-6 })

/** Un contorno con sus huecos, levantado el grosor: tapas y orillas. */
function prisma(contorno: P[], huecos: P[][], lleva: (u: number, v: number, w: number) => P3, grosor: number, voltear: boolean): Pick<Cuerpo, "puntos" | "caras"> {
  const ext = limpio(contorno, true), hoyos = huecos.map((h) => limpio(h, false)).filter((h) => h.length > 2)
  const lazos = [ext, ...hoyos], planos = lazos.flat(), n = planos.length
  const puntos = [...planos.map(([u, v]) => lleva(u, v, 0)), ...planos.map(([u, v]) => lleva(u, v, grosor))]
  // una tapa sencilla va en una sola cara (así llega limpia a SketchUp); las demás, en triángulos
  const tapa = !hoyos.length && convexo(ext) ? [ext.map((_, i) => i)] : ShapeUtils.triangulateShape(ext.map((q) => new Vector2(...q)), hoyos.map((h) => h.map((q) => new Vector2(...q))))
  const caras: number[][] = [...tapa.map((c) => [...c].reverse()), ...tapa.map((c) => c.map((i) => i + n))]
  let base = 0
  for (const l of lazos) {
    for (let i = 0; i < l.length; i++) { const a = base + i, b = base + ((i + 1) % l.length); caras.push([a, b, b + n, a + n]) }
    base += l.length
  }
  return { puntos, caras: voltear ? caras.map((c) => [...c].reverse()) : caras }
}

/** Un tubo (en 12 lados) de a hasta b. */
function barra(a: P3, b: P3, r: number): Pick<Cuerpo, "puntos" | "caras"> {
  const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, w: P3 = [d[0] / L, d[1] / L, d[2] / L]
  const cruz = (p: P3, q: P3): P3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
  const u0 = cruz(Math.abs(w[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], w), lu = Math.hypot(...u0), u: P3 = [u0[0] / lu, u0[1] / lu, u0[2] / lu], v = cruz(w, u)
  const circulo = Array.from({ length: 12 }, (_, i): P => [r * Math.cos((i * Math.PI) / 6), r * Math.sin((i * Math.PI) / 6)])
  return prisma(circulo, [], (x, y, z) => [0, 1, 2].map((k) => a[k] + u[k] * x + v[k] * y + w[k] * z) as P3, L, false)
}

const grupoDe = (nombre: string) => (nombre.includes(":") ? nombre.slice(0, nombre.indexOf(":")).trim() : "")
const sinGrupo = (nombre: string) => (nombre.includes(":") ? nombre.slice(nombre.indexOf(":") + 1).trim() : nombre)

export function cuerposDeMueble(m: { piezas: PiezaModelo[]; accesorios?: Accesorio[] }, tramos: Tramo[] = []): Cuerpo[] {
  const cuerpos: Cuerpo[] = m.piezas.map((p) => ({
    nombre: sinGrupo(p.nombre), grupo: grupoDe(p.nombre), material: materialDe(p.material).nombre, color: materialDe(p.material).color,
    // la frontal cambia el orden de los ejes: sus caras quedarían al revés
    ...prisma(p.contorno as P[], p.huecos as P[][], (u, v, w) => aMueble(p, u, v, w), p.grosor, p.plano === "frontal"),
  }))
  const metal = (nombre: string, a: P3, b: P3, r: number) => cuerpos.push({ nombre, grupo: "Herrajes", material: "Metal", color: COLOR_METAL, ...barra(a, b, r) })
  for (const ac of m.accesorios || []) {
    if (ac.tipo === "pata") metal("Pata", [ac.x, ac.y, ac.z0], [ac.x, ac.y, ac.z1], ac.d / 2)
    else if (ac.tipo === "tubo") metal("Tubo", ac.a, ac.b, ac.d / 2)
    else {
      const a = ac.a.map((v, k) => v + ac.sale[k]) as P3, b = ac.b.map((v, k) => v + ac.sale[k]) as P3
      const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, e = b.map((v, k) => ((v - a[k]) / L) * 25) as P3
      metal("Jaladera", a.map((v, k) => v - e[k]) as P3, b.map((v, k) => v + e[k]) as P3, 6)
    }
  }
  if (!tramos.length) return cuerpos
  // cocina en L o en U: cada tramo a su pared, igual que en el 3D (se decide por el centro de la pieza)
  return cuerpos.map((c) => {
    const xs = c.puntos.map((q) => q[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2
    const t = tramos.find((k) => cx >= k.x0 && cx <= k.x1)
    if (!t) return c
    const co = Math.cos(t.giro), se = Math.sin(t.giro)
    return { ...c, puntos: c.puntos.map(([x, y, z]): P3 => [t.dx + co * (x - t.origen) - se * y, t.dy + se * (x - t.origen) + co * y, z]) }
  })
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const num = (v: number) => String(Math.round(v * 1000) / 1000 || 0)

/** COLLADA 1.4.1, en milímetros y con Z hacia arriba. */
export function daeDeMueble(cuerpos: Cuerpo[], nombre: string, fecha = new Date()): string {
  const materiales = [...new Map(cuerpos.map((c) => [`${c.material}|${c.color}`, c])).entries()]
  const idMat = new Map(materiales.map(([k], i) => [k, `material${i + 1}`]))
  const rgb = (h: string) => [1, 3, 5].map((i) => num(parseInt(h.slice(i, i + 2), 16) / 255)).join(" ")
  const grupos = new Map<string, number[]>()
  cuerpos.forEach((c, i) => grupos.set(c.grupo, [...(grupos.get(c.grupo) || []), i]))
  const nodo = (i: number) => {
    const c = cuerpos[i], mat = idMat.get(`${c.material}|${c.color}`)
    return `<node id="pieza${i + 1}" name="${xml(c.nombre)}" type="NODE"><instance_geometry url="#forma${i + 1}"><bind_material><technique_common><instance_material symbol="m" target="#${mat}"/></technique_common></bind_material></instance_geometry></node>`
  }
  const dia = fecha.toISOString().slice(0, 19) + "Z"
  return `<?xml version="1.0" encoding="UTF-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
<asset><contributor><authoring_tool>HETNA CNC</authoring_tool></contributor><created>${dia}</created><modified>${dia}</modified><unit name="millimeter" meter="0.001"/><up_axis>Z_UP</up_axis></asset>
<library_effects>${materiales.map(([k, c]) => `<effect id="${idMat.get(k)}-color"><profile_COMMON><technique sid="common"><lambert><diffuse><color>${rgb(c.color)} 1</color></diffuse></lambert></technique></profile_COMMON></effect>`).join("\n")}</library_effects>
<library_materials>${materiales.map(([k, c]) => `<material id="${idMat.get(k)}" name="${xml(c.material)}"><instance_effect url="#${idMat.get(k)}-color"/></material>`).join("\n")}</library_materials>
<library_geometries>
${cuerpos.map((c, i) => `<geometry id="forma${i + 1}" name="${xml(c.nombre)}"><mesh><source id="forma${i + 1}-p"><float_array id="forma${i + 1}-a" count="${c.puntos.length * 3}">${c.puntos.map((q) => q.map(num).join(" ")).join(" ")}</float_array><technique_common><accessor source="#forma${i + 1}-a" count="${c.puntos.length}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source><vertices id="forma${i + 1}-v"><input semantic="POSITION" source="#forma${i + 1}-p"/></vertices><polylist material="m" count="${c.caras.length}"><input semantic="VERTEX" source="#forma${i + 1}-v" offset="0"/><vcount>${c.caras.map((k) => k.length).join(" ")}</vcount><p>${c.caras.map((k) => k.join(" ")).join(" ")}</p></polylist></mesh></geometry>`).join("\n")}
</library_geometries>
<library_visual_scenes><visual_scene id="escena" name="${xml(nombre)}">
${[...grupos].map(([g, is], n) => (g ? `<node id="mueble${n + 1}" name="${xml(g)}" type="NODE">${is.map(nodo).join("\n")}</node>` : is.map(nodo).join("\n"))).join("\n")}
</visual_scene></library_visual_scenes>
<scene><instance_visual_scene url="#escena"/></scene>
</COLLADA>
`
}

/** STL binario, en milímetros: todas las piezas en su lugar. */
export function stlDeMueble(cuerpos: Cuerpo[]): ArrayBuffer {
  const tris = cuerpos.flatMap((c) => c.caras.flatMap((k) => k.slice(2).map((_, i) => [c.puntos[k[0]], c.puntos[k[i + 1]], c.puntos[k[i + 2]]])))
  const b = new ArrayBuffer(84 + tris.length * 50), d = new DataView(b)
  d.setUint32(80, tris.length, true)
  tris.forEach(([p, q, r], i) => {
    const o = 84 + i * 50, a = [0, 1, 2].map((k) => q[k] - p[k]), e = [0, 1, 2].map((k) => r[k] - p[k])
    const n = [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]], L = Math.hypot(...n) || 1
    ;[...n.map((v) => v / L), ...p, ...q, ...r].forEach((v, k) => d.setFloat32(o + k * 4, v, true))
  })
  return b
}

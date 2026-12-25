// Lo que el cliente le pone a la espalda de su funda: texto, ícono e imagen,
// acomodados en el espacio libre debajo de la cámara. Los contornos salen en mm
// VIENDO LA ESPALDA (x desde la izquierda, y desde abajo), como los pide
// hacerFunda (fundas3d.ts). Las posiciones van en fracción del celular, para
// que el diseño se acomode solo al cambiar de modelo.
import type { Celular } from "./celulares"
import { cajaDe, moverC } from "./contornos"
import { type Fuente, textoACurvas } from "./letreros"
import { aplanar } from "./llaveros"
import { type IconoTextura, figura } from "./texturizador"
import { unirContornos } from "./unirContornos"
import type { P } from "./vectores"

/** Centro en fracción del celular (0–1); null = lo acomoda la herramienta */
export type Lugar = { x: number; y: number } | null
export type OpcionesDiseno = {
  texto: string
  /** % del espacio disponible */
  tamTexto: number
  /** Texto a lo largo del celular */
  parado: boolean
  lugarTexto: Lugar
  icono: IconoTextura | ""
  logo: P[][] | null
  tamFigura: number
  lugarFigura: Lugar
}
export type ParteDiseno = { id: "texto" | "figura"; contornos: P[][]; centro: P; ancho: number; alto: number }

const ORILLA = 7

/** Zona libre de la espalda, debajo de la cámara. */
export function zonaLibre(c: Celular) {
  const camara = Math.max(0, ...c.camara.map((r) => r.y1))
  const y1 = Math.max(ORILLA + 30, c.largo - camara - 7)
  return { x0: ORILLA, x1: c.ancho - ORILLA, y0: ORILLA + 2, y1 }
}

export function componerDiseno(fuente: Fuente | null, c: Celular, o: OpcionesDiseno): ParteDiseno[] {
  const z = zonaLibre(c)
  const w = z.x1 - z.x0, h = z.y1 - z.y0
  const pct = (n: number) => Math.min(1, Math.max(0.1, (Number.isFinite(n) ? n : 60) / 100))
  let texto: P[][] = []
  const t = o.texto.trim()
  if (t && fuente) {
    texto = unirContornos(
      textoACurvas(fuente, { texto: t, alto: 20, espaciado: 0, interlineado: 1.45, alineacion: "centro" }).curvas.map((x) => aplanar(x, 0.4)).filter((p) => p.length >= 3)
    )
    if (o.parado) texto = texto.map((p) => p.map(([x, y]) => [-y, x] as P))
  }
  const dibujos = o.logo?.length ? o.logo : o.icono ? unirContornos(figura(o.icono)) : []
  const hayDos = texto.length > 0 && dibujos.length > 0
  // con los dos, cada uno se queda con su parte del alto (y 6 mm entre ellos)
  const parte = (ct: P[][], id: ParteDiseno["id"], altoMax: number, tam: number): ParteDiseno | null => {
    if (!ct.length) return null
    const b = cajaDe(ct)
    const an = Math.max(1e-6, b.x1 - b.x0), al = Math.max(1e-6, b.y1 - b.y0)
    const k = Math.min(w / an, altoMax / al) * pct(tam)
    return { id, contornos: moverC(ct, -((b.x0 + b.x1) / 2) * k, -((b.y0 + b.y1) / 2) * k, k), centro: [0, 0], ancho: an * k, alto: al * k }
  }
  const fig = parte(dibujos, "figura", hayDos ? (h - 6) * (o.parado ? 0.42 : 0.55) : h, o.tamFigura)
  const tx = parte(texto, "texto", hayDos ? (h - 6) * (o.parado ? 0.58 : 0.45) : h, o.tamTexto)
  const lista = [fig, tx].filter((x): x is ParteDiseno => !!x)
  // en columna y centrados en la zona libre
  const total = lista.reduce((s, x) => s + x.alto, 0) + (lista.length - 1) * 6
  let y = (z.y0 + z.y1) / 2 + total / 2
  for (const x of lista) {
    const lugar = x.id === "texto" ? o.lugarTexto : o.lugarFigura
    x.centro = lugar ? [lugar.x * c.ancho, lugar.y * c.largo] : [c.ancho / 2, y - x.alto / 2]
    y -= x.alto + 6
    x.contornos = moverC(x.contornos, x.centro[0], x.centro[1])
  }
  return lista
}

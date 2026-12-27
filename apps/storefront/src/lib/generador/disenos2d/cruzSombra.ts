// Diseños 2D › Cruz con sombra: caja en forma de cruz; al prender su vela LED, la sombra en la mesa
// dibuja a Jesús, un ángel o la figura del cliente. El centro de los brazos es (0, 0). Puro, en mm.
import type { P } from "../geo2d"
import { caja } from "../poligonos"
import { FIGURAS_CRUZ } from "./figuras"
import { type Diseno2D, MOLDE, img, noSale, num, op, sec } from "./kit"
import { alcance, armarCaja, bajaDe, luzDe, pecho, secLuz } from "./luz"

export const cruzSombra: Diseno2D = {
  icono: "M10 3h4v5h5v4h-5v9h-4v-9H5V8h5zM3 20l3-2M21 20l-3-2",
  letras: MOLDE("anton", "Letra de los números"), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [2, 6.5],
  secciones: [
    sec("Sombra", [op("sombra", [["jesus", "Jesús"], ["angel", "Ángel"]]), img("foto", "Tu propia silueta"), num("tamano", "Tamaño de la sombra", 100, [70, 220], { sufijo: "%" })], "Con tu imagen sale mejor una figura de cuerpo entero, de frente y con los brazos abiertos."),
    sec("Cruz", [num("alto", "Alto", 280, [160, 900]), num("ancho", "Ancho de los brazos", 60, [44, 150])]),
    secLuz(75),
  ],
  hacer: (c) => {
    const { e } = c, A = c.n("alto"), w = c.n("ancho") / 2, { H, Do } = luzDe(c), g = A * 0.4, y1 = A * 0.38, y0 = -A * 0.62
    if (g - w < Math.max(28, 6 * e) || y1 - w < Math.max(28, 6 * e)) noSale("Los brazos quedan muy cortos: haz la cruz más alta o los brazos más angostos.")
    if (Do / 2 > Math.SQRT2 * (w - e) - 1.5) noSale(`La vela no cabe: los brazos deben medir al menos ${Math.ceil(2 * ((Do / 2 + 1) / Math.SQRT2 + e))} mm de ancho.`)
    // la figura, a la escala de la cruz; la tuya, con la luz en su mejor punto
    const k = (A / 280) * (c.n("tamano") / 100), sil = c.figura?.silueta, q = sil && caja(sil), [mx, my] = sil ? pecho(sil) : [0, 0], kq = q ? (425 * k) / (q.y1 - q.y0) : k
    const fig = (sil ?? FIGURAS_CRUZ[c.s("sombra")]()).map((p) => p.map(([x, y]) => [(x - mx) * kq, (y - my) * kq] as P))
    // lo más bajo que puede quedar una pared; de ahí sale lo menos que mide la sombra
    const corta = bajaDe(c, H)
    let falta = 1
    const llega = (x: number, y: number) => {
      const r = Math.hypot(x, y), R = alcance(fig, x / r, y / r), menos = r / corta
      falta = Math.max(falta, menos / Math.max(R, r * 0.2))
      return Math.max(R, menos)
    }
    const V: P[] = [[-w, y0], [w, y0], [w, -w], [g, -w], [g, w], [w, w], [w, y1], [-w, y1], [-w, w], [-g, w], [-g, -w], [-w, -w]]
    const s = armarCaja(c, V, llega, { dedos: true })
    const pide = Math.ceil((c.n("tamano") * falta) / 5) * 5
    if (pide > 220) c.avisa("Esa figura no alcanza a rodear la cruz: prueba con otra, de cuerpo entero y con los brazos abiertos.")
    else if (falta > 1.03) c.avisa(`La cruz tapa parte de la figura: sube la sombra a ${pide} %.`)
    return s
  },
}

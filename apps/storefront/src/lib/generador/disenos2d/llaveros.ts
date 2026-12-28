// Diseños 2D › Llaveros y recuerdos: con figura, con la forma del nombre, de pareja y recuerdo de
// ciudad con imán. Salen en lote. Puros (sin DOM), en mm.
import { altoEnX, ladoArgolla, lugarArgolla } from "../argolla"
import { type P, simplificar } from "../geo2d"
import { area, caja, circulo, corazon, desplazarC, moverC, rect, restarC, unirFiguras } from "../poligonos"
import { enPared, entera, figuraFirme, fotoEn } from "./comunes"
import { type Figura, opcionesFigura } from "./figuras"
import { ETIQUETAS } from "./identificacion"
import { type Ctx, DOS_LETRAS, type Diseno2D, MOLDE, type Pieza2D, img, lis, noSale, num, op, r1, redondear, sec, txt } from "./kit"
import { deFrente } from "./solido"

const DE_LLAVERO: Figura[] = ["corazon", "estrella", "gato", "perro", "huella", "balon", "basquet", "mariposa", "flor", "ajolote", "calavera", "birrete"]
const DE_VIAJE: Figura[] = ["montana", "piramide", "iglesia", "cactus", "agave", "sombrero", "ajolote", "calavera", "colibri"]
export const ORILLA = "En MDF ponle barniz o sellador; en acrílico quita el papel hasta el final."
/** Sin los puntos de más: a 0.03 mm no se nota en el corte y las cuentas salen mucho más rápido. */
const ligero = (p: P[][]): P[][] => p.map((q) => simplificar(q, 0.03))
/** Cierra los espacios del contorno y lo deja macizo y en una sola pieza, `borde` mm más grande. */
function respaldo(c: Ctx, sil: P[][], borde: number): P[][] {
  const lleno = ligero(sil.map((p) => (area(p) < 0 ? [...p].reverse() : p)))
  for (let r = borde + 0.5, i = 0; i < 16; i++, r *= 1.25) {
    const q = ligero(desplazarC(ligero(desplazarC(lleno, r)), borde - r).filter((p) => area(p) > 0)), firmes = desplazarC(q, -Math.max(1.1 * c.m.minimo, 1.2)).filter((p) => area(p) > 0)
    if (q.length === 1 && firmes.length === 1) return q
  }
  return noSale("No se pudo unir en una sola pieza: prueba con más borde o con otra letra.")
}
/** El ojo de la argolla: una oreja que entra en la pieza hasta (xa, ya), y su agujero. */
function oreja(c: Ctx, x: number, y: number, xa: number, ya: number, d: number): { mas: P[][]; hoyo: P[]; r: number } {
  const r = d / 2 + Math.max(2, 1.6 * c.m.minimo, Math.min(3.1, c.m.espesor + 0.1)), l = Math.hypot(xa - x, ya - y) || 1, nx = (-(ya - y) / l) * r * 0.8, ny = ((xa - x) / l) * r * 0.8
  return { mas: [circulo(x, y, r, 48), [[x + nx, y + ny], [xa + nx, ya + ny], [xa - nx, ya - ny], [x - nx, y - ny]]], hoyo: circulo(x, y, d / 2, 32), r }
}
/** Rellena las muescas que quedan donde se juntan dos partes. */
const sinMuescas = (p: P[][], r = 4): P[][] => desplazarC(desplazarC(unirFiguras(p), r), -r)
/** La oreja de la argolla en lo alto del contorno. */
function enLoAlto(c: Ctx, sil: P[][], d: number) {
  const { x, libre, pie } = lugarArgolla(sil, oreja(c, 0, 0, 0, -1, d).r), y = libre + d / 2 + 1
  return { x, y, ...oreja(c, x, y, x, pie - Math.max(d, 4), d) }
}
const campoOjo = num("ojo", "Agujero para la argolla", 4.5, [2, 10])

// ───────────────────────── Con figura y nombre ─────────────────────────
const conFigura: Diseno2D = {
  icono: "M12 3a2 2 0 1 0 0 .01M12 7c-4 0-7 3-7 6s7 8 7 8 7-5 7-8-3-6-7-6M9 13h6",
  letras: MOLDE("anton", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.7, 9],
  secciones: [
    sec("Figura", [op("figura", opcionesFigura(DE_LLAVERO), { columnas: 3 }), img("foto", "O sube tu figura, logo o foto (fondo liso)"), op("dibujo", [["grabada", "Figura marcada"], ["silueta", "Pura silueta"]], { columnas: 2 })]),
    sec("Nombres", [lis("nombres", "Un nombre por renglón (vacío = sin nombre)", ["Sofía", "Diego", "Valentina", "Mateo"], 1500), num("piezas", "Copias de cada uno", 1, [1, 200], { sufijo: "" })], "Para vender, regalar en la fiesta o identificar mochilas: sale uno por nombre."),
    sec("Tamaño", [num("ancho", "Ancho", 50, [30, 140]), num("borde", "Borde alrededor", 3, [1.5, 10]), campoOjo]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), min = c.m.minimo, b = Math.max(c.n("borde"), 1.5 * min), nombres = c.l("nombres", 100), lista = nombres.length ? nombres : [""], d = c.d(c.n("ojo")), ht = nombres.length ? Math.max(W * 0.24, 7 * min) : 0
    const f = fotoEn(c, c.s("figura") as Figura, 0, 0, W - 2 * b, W * 1.1), fondo = respaldo(c, f.sil, b), k = caja(fondo), letrero = ht ? redondear([rect(-W / 2, k.y0 - ht + 1, W / 2, k.y0 + 1)], Math.min(4, ht * 0.3)) : []
    // el letrero se amarra a la figura aunque termine en punta
    const cuello = ht ? [rect(-W * 0.14, k.y0 - 1, W * 0.14, k.y0 + (k.y1 - k.y0) * 0.22)] : [], o = enLoAlto(c, fondo, d)
    const sil = entera(c, unirFiguras([...sinMuescas([...fondo, ...letrero, ...cuello], 2), ...o.mas])), marca = c.s("dibujo") === "grabada" ? figuraFirme(c, desplazarC(f.sil, c.m.calado ? -min : 0)) : []
    if (!sil.length) noSale("La figura queda muy chica para tu máquina: haz el llavero más grande.")
    // el agujero manda: el dibujo no lo tapa
    const libre = marca.length ? restarC(marca, [circulo(o.x, o.y, o.r, 40)]) : [], tx = c.parejos(lista, lista.map(() => ({ x0: -W / 2 + 2.5, x1: W / 2 - 2.5, y0: k.y0 - ht + 1 + ht * 0.2, y1: k.y0 + 1 - ht * 0.18 })))
    const m = caja(sil), H = m.y1 - m.y0
    return {
      piezas: lista.map((x, i): Pieza2D => ({ ...c.marca(x ? `Llavero: ${x}` : "Llavero", restarC(sil, [o.hoyo]), [tx[i].length ? c.opcional(`El nombre «${x}»`, tx[i]) : []], libre), copias: Math.round(c.n("piezas")), en: enPared(i, lista.length, W, H), tono: "frente" })),
      avisos: [ORILLA], datos: [["Cada llavero", `${r1(W)} × ${r1(H)} mm`], ["Total", String(lista.length * Math.round(c.n("piezas")))]],
    }
  },
}

// ───────────────────────── Con la forma del nombre ─────────────────────────
type Hecho = { sil: P[][]; hoyo: P[] }
/** Los ya hechos: en una lista larga sólo se calcula el nombre que cambió. */
const HECHOS = new Map<string, Hecho>()
function conArgolla(c: Ctx, letras: P[][], borde: number, d: number): Hecho {
  const clave = [borde, d, c.m.minimo, c.m.fresa, c.m.espesor, ...letras.map((p) => p.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" "))].join("|"), ya = HECHOS.get(clave)
  if (ya) return ya
  const fondo = respaldo(c, letras, borde), { y, libre, pie } = ladoArgolla(fondo, oreja(c, 0, 0, -1, 0, d).r), o = oreja(c, libre - d / 2 - 1, y, pie + Math.max(d, 4), y, d)
  const sil = entera(c, ligero(unirFiguras([...fondo, ...o.mas])))
  // el agujero debe quedar dentro, con su pared completa
  if (!sil.length || restarC([circulo(libre - d / 2 - 1, y, o.r - 0.3, 24)], sil).some((p) => area(p) > 0.2)) noSale("La argolla no quedó unida al nombre: prueba con más borde o con otra letra.")
  if (HECHOS.size >= 300) HECHOS.clear()
  const h = { sil, hoyo: o.hoyo }
  HECHOS.set(clave, h)
  return h
}
const delNombre: Diseno2D = {
  icono: "M4 12a2 2 0 1 0 0 .01M7 9h13v6H7zM10 11v2M13 11v2M16 11v2",
  letras: [{ etiqueta: "Letra", inicio: "lobster", primero: "Cursiva" }], inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.7, 9],
  secciones: [
    sec("Nombres", [lis("nombres", "Un nombre por renglón", ["Sofía", "Diego", "Valentina", "Mateo"], 1500), num("piezas", "Copias de cada uno", 1, [1, 200], { sufijo: "" })], "Cada llavero toma la forma de su nombre."),
    sec("Tamaño", [num("largo", "Largo máximo del nombre", 70, [35, 200]), num("alto", "Alto de la letra", 20, [10, 60]), num("borde", "Borde alrededor", 3, [1.5, 10]), campoOjo]),
  ],
  hacer: (c) => {
    const nombres = c.l("nombres", 100), L = c.n("largo"), A = c.n("alto"), b = Math.max(c.n("borde"), 1.4 * c.m.minimo), d = c.d(c.n("ojo"))
    if (!nombres.length) noSale("Escribe al menos un nombre.")
    let ancho = 0, alto = 0
    const hechos = nombres.map((x) => {
      const t = c.t(x, { x0: 0, x1: L, y0: 0, y1: A }), { sil, hoyo } = conArgolla(c, t, b, d), q = caja(sil)
      ancho = Math.max(ancho, q.x1 - q.x0); alto = Math.max(alto, q.y1 - q.y0)
      return { x, t, sil: restarC(sil, [hoyo]), q }
    })
    return {
      piezas: hechos.map(({ x, t, sil, q }, i): Pieza2D => ({ ...c.marca(`Llavero: ${x}`, moverC(sil, -q.x0 - (q.x1 - q.x0) / 2, -q.y0), [moverC(t, -q.x0 - (q.x1 - q.x0) / 2, -q.y0)]), copias: Math.round(c.n("piezas")), en: enPared(i, hechos.length, ancho, alto), tono: "frente" })),
      avisos: [ORILLA], datos: [["El más grande", `${r1(ancho)} × ${r1(alto)} mm`], ["Total", String(hechos.length * Math.round(c.n("piezas")))]],
    }
  },
}

// ───────────────────────── De pareja ─────────────────────────
const pareja: Diseno2D = {
  icono: "M12 20S4 15 4 9a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 6-8 11-8 11M12 7v4a1.500 1.500 0 1 1 0 3v6",
  letras: MOLDE("lobster", "Letra"), inicioMaquina: { proceso: "co2", grueso: "3" }, plana: true, grueso: [0.7, 9],
  secciones: [
    sec("Pareja", [op("forma", [["corazon", "Corazón"], ["circulo", "Círculo"], ["placa", "Rectángulo"]]), txt("uno", "Nombre de un lado", "Ana", 20), txt("dos", "Nombre del otro lado", "Luis", 20), txt("abajo", "Fecha o frase que se completa (opcional)", "14 02 2027", 24)], "Cada quien se lleva su mitad; al juntarlas, embonan como rompecabezas."),
    sec("Tamaño", [num("ancho", "Ancho ya unidos", 75, [50, 200]), campoOjo, num("piezas", "Cuántos pares", 1, [1, 200], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), min = c.m.minimo, d = c.d(c.n("ojo")), n = Math.round(c.n("piezas")), forma = c.s("forma"), H = forma === "placa" ? W * 0.56 : W, juego = Math.max(c.h, 0.1)
    const base: P[][] = forma === "corazon" ? [corazon(0, 0, W)] : forma === "circulo" ? [circulo(0, 0, W / 2, 120)] : redondear([rect(-W / 2, -H / 2, W / 2, H / 2)], W * 0.07), k = caja(base), alto = k.y1 - k.y0
    const xo = W * (forma === "placa" ? 0.38 : 0.27)
    const ojos = [-1, 1].map((s) => { const y = altoEnX(base, s * xo); return oreja(c, s * xo, y + d / 2 + 0.5, s * xo * 0.92, y - alto * 0.16, d) })
    const entero = restarC(unirFiguras([...base, ...ojos.flatMap((o) => o.mas)]), ojos.map((o) => o.hoyo))
    // la perilla sale de la mitad izquierda, un poco abajo de los nombres
    const r = Math.max(W * 0.065, 2.2 * min), cuello = Math.max(r * 1.05, 2.2 * min), yk = k.y0 + alto * (forma === "corazon" ? 0.36 : forma === "placa" ? 0.4 : 0.32), M = 3 * W
    const izquierda = (x: number): P[][] => desplazarC(unirFiguras([rect(-M, -M, 0, M), circulo(r * 1.15, yk, r, 48), rect(-1, yk - cuello / 2, r * 1.15, yk + cuello / 2)]), x), todo = [rect(-M - 9, -M - 9, M + 9, M + 9)]
    const izq = entera(c, restarC(entero, restarC(todo, izquierda(0)))), der = entera(c, restarC(entero, izquierda(juego)))
    if (!izq.length || !der.length) noSale("Las mitades quedan muy chicas para tu máquina: haz el par más grande.")
    const y1 = k.y0 + alto * (forma === "corazon" ? 0.76 : forma === "circulo" ? 0.7 : 0.84), y0 = Math.max(yk + r + juego + 2, k.y0 + alto * 0.5), aire = Math.max(1.5, min) + 1, lado = W * (forma === "circulo" ? 0.43 : 0.42)
    const tx = c.parejos([c.s("uno"), c.s("dos")], [{ x0: -lado, x1: -aire, y0, y1 }, { x0: aire, x1: lado, y0, y1 }])
    // la frase cruza la unión: se reparte entre las dos mitades (sólo si la máquina graba)
    const yf = yk - r - juego - 2, hf = Math.min(alto * 0.1, 9), ancho = W * (forma === "corazon" ? 0.26 : 0.6), frase = c.s("abajo") && !c.m.calado && yf - hf > k.y0 + alto * 0.06 ? c.t(c.s("abajo"), { x0: -ancho / 2, x1: ancho / 2, y0: yf - hf, y1: yf }) : []
    if (c.s("abajo") && !frase.length) c.avisa(c.m.calado ? "La frase que cruza las dos mitades sólo sale en máquinas que graban." : "La frase de abajo no cabe a ese tamaño: haz el par más grande.")
    const de = (sil: P[][]) => (frase.length ? restarC(frase, restarC(todo, desplazarC(sil, -0.3))) : [])
    return {
      piezas: [
        { ...c.marca("Mitad izquierda", izq, [tx[0].length ? c.opcional("El primer nombre", tx[0]) : []], de(izq)), copias: n, en: [deFrente(0, 0, 0)], tono: "frente" },
        { ...c.marca("Mitad derecha", der, [tx[1].length ? c.opcional("El segundo nombre", tx[1]) : []], de(der)), copias: n, en: [deFrente(0, 0, 0)], tono: "acento" },
      ],
      avisos: ["Corta un par de prueba: si no embona, sube la holgura; si queda suelto, bájala. Prueba una mitad de cada color."], datos: [["Unidos", `${r1(W)} × ${r1(alto)} mm`], ["Pares", String(n)]],
    }
  },
}
// ───────────────────────── Recuerdo de ciudad ─────────────────────────
const ciudad: Diseno2D = {
  icono: "M3 17l6-9 4 6 3-4 5 7M3 17h18v4H3zM7 19h10",
  letras: DOS_LETRAS, inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [1.5, 6],
  secciones: [
    sec("Recuerdo", [op("modelo", [["iman", "Imán de refrigerador"], ["llavero", "Llavero"]], { columnas: 2, pone: { iman: { ancho: "80" }, llavero: { ancho: "55" } } }), op("figura", opcionesFigura(DE_VIAJE), { columnas: 3 }), img("foto", "O sube el contorno de tu ciudad o tu logo"), txt("ciudad", "Ciudad o negocio", "Oaxaca", 24), txt("frase", "Segundo renglón (opcional)", "México", 30)], "Dos capas encimadas: combina madera con acrílico de color."),
    sec("Tamaño", [num("ancho", "Ancho", 80, [45, 180]), num("iman", "Diámetro del imán", 10, [5, 25], { si: (v) => v.modelo === "iman" }), { ...campoOjo, si: (v) => v.modelo === "llavero" }, num("piezas", "Cuántos", 12, [1, 500], { sufijo: "" })]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), min = c.m.minimo, b = Math.max(3, 1.6 * min, W * 0.035), frase = c.s("frase"), n = Math.round(c.n("piezas")), ht = W * (frase ? 0.33 : 0.24), f = fotoEn(c, c.s("figura") as Figura, 0, 0, W - 2 * b, W * 0.85)
    // los huecos de la figura se quedan lejos de la orilla: ahí el material se quiebra
    const lleno = entera(c, f.sil).filter((p) => area(p) > 0), huecos = restarC(lleno, entera(c, f.sil)), adentro = desplazarC(lleno, -Math.min(3.1, c.e + 0.1)), figura = huecos.length ? restarC(lleno, desplazarC(desplazarC(restarC(huecos, restarC(huecos, adentro)), -min * 0.55), min * 0.55)) : lleno
    if (!figura.length) noSale("La figura queda muy chica para tu máquina: haz el recuerdo más grande.")
    const contorno = respaldo(c, f.sil, b), k = caja(contorno), y0 = k.y0 - ht + b, letrero = redondear([rect(-W / 2, y0, W / 2, k.y0 + b)], Math.min(5, ht * 0.25)), cuello = rect(-W * 0.16, k.y0, W * 0.16, k.y0 + (k.y1 - k.y0) * 0.25)
    const llavero = c.s("modelo") === "llavero", d = c.d(c.n("ojo")), o = llavero ? enLoAlto(c, contorno, d) : null, hoyos: P[][] = o ? [o.hoyo] : []
    if (!llavero) {
      // el imán queda escondido atrás de la figura: va donde ella tenga más cuerpo
      const di = c.n("iman") + 2 * c.h + 0.1
      let centro: P | null = null
      for (let r = di / 2 + 1.5, i = 0; i < 40; i++, r += 0.75) { const q = desplazarC(figura, -r).filter((p) => area(p) > 0).sort((p, s) => area(s) - area(p))[0]; if (!q) break; centro = q[0] }
      if (!centro) noSale("El imán no cabe atrás de la figura: usa uno más chico o haz el recuerdo más grande.")
      hoyos.push(circulo(centro![0], centro![1], di / 2, 48))
    }
    const fondo = entera(c, unirFiguras([...sinMuescas([...contorno, ...letrero, cuello]), ...(o ? o.mas : [])])), z = (p: number, q: number) => ({ x0: -W / 2 + 4, x1: W / 2 - 4, y0: y0 + ht * p, y1: y0 + ht * q }), tope = 1 - (b + 1.5) / ht
    const tx = [c.t(c.s("ciudad"), frase ? z(0.4, tope) : z(0.16, tope)), frase ? c.opcional("El segundo renglón", c.t(frase, z(0.12, 0.31), 2)) : []]
    return {
      piezas: [{ ...c.marca("Fondo", restarC(fondo, hoyos), tx), copias: n, en: [deFrente(0, 0, 0)], tono: "madera" }, { nombre: "Figura", corte: figura, copias: n, en: [deFrente(0, -c.e, 0)], tono: "acento" }],
      avisos: llavero ? [ORILLA] : ["El imán se pega dentro del agujero del fondo; que mida lo mismo de grueso que tu material. Mantén los imanes sueltos lejos de niños y mascotas: tragarlos es muy peligroso."],
      datos: [["Cada uno", `${r1(W)} × ${r1(caja(fondo).y1 - caja(fondo).y0)} mm`], ["Total", String(n)]],
    }
  },
}

export const LLAVEROS_2D: Record<string, Diseno2D> = { "llavero-figura-nombre": conFigura, "llavero-forma-nombre": delNombre, "llavero-pareja": pareja, "recuerdo-ciudad": ciudad, ...ETIQUETAS }

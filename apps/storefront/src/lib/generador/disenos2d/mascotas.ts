// Diseños 2D › Mascotas. Puros (sin DOM), en mm.
import type { P } from "../geo2d"
import { area, bez, caja, circulo, desplazarC, rect, restarC, unirC, unirFiguras } from "../poligonos"
import { barrenos, cajaTapa, casita, entera, filete, firme, type Forma, fotoEn, opForma, placa } from "./comunes"
import { type Figura, figura, opcionesFigura } from "./figuras"
import { PLACAS_MASCOTA } from "./identificacion"
import { type Diseno2D, CURSIVA, MOLDE, cajon, conPie, espigas, img, noSale, num, op, r1, ranurasX, ranurasY, redondear, sec, sw, tabla, txt } from "./kit"
import { acostada, deFrente, deLado } from "./solido"

const TALLAS = { gato: ["Gato", 350, 450, 350], chico: ["Perro chico", 450, 600, 400], mediano: ["Perro mediano", 600, 800, 520], grande: ["Perro grande", 800, 1050, 700] } as const

// ───────────────────────── Casa ─────────────────────────
const casa: Diseno2D = {
  icono: "M3 11l9-7 9 7M5 10v10h14V10M9 20v-6a3 3 0 0 1 6 0v6",
  letras: MOLDE(), inicioMaquina: { proceso: "router", grueso: "12" }, grueso: [5, 19],
  secciones: [
    sec("Para quién", [op("talla", Object.entries(TALLAS).map(([k, t]) => [k, t[0]]), { ini: "chico", columnas: 2, pone: Object.fromEntries(Object.entries(TALLAS).map(([k, t]) => [k, { ancho: String(t[1]), fondo: String(t[2]), alto: String(t[3]) }])) }), txt("nombre", "Nombre", "Firulais", 20)]),
    sec("Medidas por dentro", [num("ancho", "Ancho", 450, [250, 1000]), num("fondo", "Fondo", 600, [250, 1300]), num("alto", "Alto de la pared", 400, [200, 900]), num("techo", "Alto del techo", 180, [60, 500])]),
    sec("Detalles", [num("vuelo", "Lo que sale el techo", 70, [20, 200]), sw("huella", "Huellita arriba de la puerta", true), sw("aire", "Respiraderos atrás", true)]),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Z = c.n("alto"), pw = X * 0.56, ph = Math.min(Z * 0.78, Z - 60), sube = Math.max(20, 2 * c.m.minimo)
    const k = casita(c, {
      X, Y: c.n("fondo"), Z, G: c.n("techo"), vuelo: c.n("vuelo"), pata: 40,
      frente: ({ sil, z0, Hw, W, G }) => {
        const y0 = z0 + sube, puerta = unirFiguras([rect(-pw / 2, y0, pw / 2, y0 + ph - pw / 2), circulo(0, y0 + ph - pw / 2, pw / 2, 90)]), yN = y0 + ph + (Hw - y0 - ph) * 0.2, hN = Math.max(20, Math.min(W * 0.16, (Hw + G * 0.45 - yN) * 0.8)), zH = yN + hN + (Hw + G - yN - hN) * 0.36, tam = Math.min((Hw + G - zH) * 0.62, W * 0.15)
        return c.marca("Frente", restarC(sil, puerta), [c.t(c.s("nombre"), { x0: -X * 0.38, x1: X * 0.38, y0: yN, y1: yN + hN })], c.b("huella") && tam > 12 ? firme(c, figura("huella", 0, zH, tam, tam)) : [])
      },
      atras: ({ sil, Hw, W, G }) => ({ nombre: "Atrás", corte: restarC(sil, c.b("aire") ? [-1, 0, 1].map((i) => circulo(i * W * 0.12, Hw + G * 0.25, Math.max(9, c.m.fresa * 2), 40)) : []) }),
    })
    return {
      piezas: k.piezas,
      avisos: ["Atornilla el techo a los muros y tapa la cumbrera con una tira de lámina o hule.", "Usa triplay para exterior y sella con barniz a base de agua. Redondea la orilla de la puerta para que no se lastime."],
      datos: [["Por fuera", `${Math.round(k.fuera[0])} × ${Math.round(k.fuera[1])} × ${Math.round(k.fuera[2])} mm`], ["Puerta", `${Math.round(pw)} × ${Math.round(ph)} mm`]],
    }
  },
}

// ───────────────────────── Base para platos ─────────────────────────
const platos: Diseno2D = {
  icono: "M4 9h16v3H4zM6 12v8M18 12v8M7 9a3 2 0 0 1 4 0M13 9a3 2 0 0 1 4 0",
  letras: MOLDE(), inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 19],
  secciones: [
    sec("Platos", [op("cuantos", [["2", "2 platos"], ["1", "1 plato"], ["3", "3 platos"]]), num("d", "Diámetro del hueco", 140, [60, 300])], "Mide el plato por abajo de la ceja: el hueco debe ser unos 4 mm más grande."),
    sec("Mueble", [num("alto", "Alto", 150, [50, 450]), txt("nombre", "Nombre", "Firulais", 24), sw("huella", "Huellitas a los lados", true)], "A la altura del pecho come más cómodo."),
  ],
  hacer: (c) => {
    const e = c.e, D = c.n("d"), n = Number(c.s("cuantos")), H = c.n("alto"), sep = Math.max(25, D * 0.18), X = n * D + (n + 1) * sep, Y = D + 2 * sep, a = Math.max(6, e, 1.5 * c.m.minimo), Hf = Math.min(H * 0.6, 110), tY = espigas(Y, e), tF = espigas(Hf, e), prof = Y + 2 * a, zT = H - e - a
    const lat0 = redondear([[[0, 0], [prof * 0.24, 0], [prof * 0.3, H * 0.18], [prof * 0.7, H * 0.18], [prof * 0.76, 0], [prof, 0], [prof, H], [0, H]]], Math.min(8, prof * 0.04))
    // las dos fajas quedan por debajo de la tapa y separadas de ella
    const zF = zT - Hf
    if (zF < 5) noSale("Es muy bajo: súbelo un poco.")
    const costado = restarC(lat0, [...ranurasX(c, tY, a, zT), ...ranurasY(c, tF, a, zF), ...ranurasY(c, tF, a + Y - e, zF)])
    const libre = Math.max(6, 2 * c.m.minimo), tapa = restarC(tabla(c, X, Y, { izq: tY, der: tY }), Array.from({ length: n }, (_, i) => circulo(sep + D / 2 + i * (D + sep), Y / 2, D / 2, 140)))
    const tam = Math.min(Hf * 0.62, X * 0.12), hu = c.b("huella") ? [0.09, 0.91].flatMap((q) => firme(c, figura("huella", X * q, Hf / 2, tam, tam))) : []
    const faja = tabla(c, X, Hf, { izq: tF, der: tF }), f = c.marca("Frente", faja, [c.t(c.s("nombre"), { x0: X * 0.2, x1: X * 0.8, y0: libre, y1: Hf - libre })], hu)
    return {
      piezas: [{ nombre: "Tapa", corte: tapa, en: [acostada(0, 0, zT)], tono: "frente" }, { ...f, en: [deFrente(0, e, zF)], tono: "acento" }, { nombre: "Faja de atrás", corte: faja, en: [deFrente(0, Y, zF)] }, { nombre: "Costado", corte: costado, en: [deLado(-e, -a, 0), deLado(X, -a, 0)] }],
      ajenas: [{ corte: restarC([circulo(0, 0, D / 2 + 8, 60)], [circulo(0, 0, D / 2 - 3, 60)]), grueso: 3, en: Array.from({ length: n }, (_, i) => acostada(sep + D / 2 + i * (D + sep), Y / 2, zT + e)), tono: "papel" }],
      avisos: ["Sella la madera con barniz a base de agua: se va a mojar diario."], datos: [["Por fuera", `${r1(X + 2 * e)} × ${r1(prof)} × ${r1(H)} mm`]],
    }
  },
}

// ───────────────────────── Cama ─────────────────────────
const cama: Diseno2D = {
  icono: "M3 9h18v9H3zM7 9a5 3 0 0 1 10 0M5 18v2M19 18v2",
  letras: MOLDE(), inicioMaquina: { proceso: "router", grueso: "12" }, grueso: [5, 19],
  secciones: [
    sec("Colchón", [op("talla", [["gato", "Gato"], ["chico", "Perro chico"], ["mediano", "Perro mediano"], ["grande", "Perro grande"]], { ini: "chico", columnas: 2, pone: { gato: { ancho: "450", fondo: "350" }, chico: { ancho: "600", fondo: "450" }, mediano: { ancho: "850", fondo: "600" }, grande: { ancho: "1100", fondo: "750" } } }), num("ancho", "Ancho", 600, [300, 1300]), num("fondo", "Fondo", 450, [250, 1000])]),
    sec("Cama", [num("alto", "Alto de atrás", 220, [100, 450]), num("frente", "Alto de enfrente", 90, [50, 400]), txt("nombre", "Nombre", "Firulais", 24), sw("huella", "Huellitas a los lados", true)]),
  ],
  hacer: (c) => {
    const X = c.n("ancho"), Y = c.n("fondo"), Z = c.n("alto"), F = c.n("frente")
    if (F > Z) noSale("El frente no puede ser más alto que atrás.")
    const k = cajon(c, X, Y, Z, { frente: F, perfil: (L, H, h) => (H - h < 5 ? [rect(0, 0, L, H)] : [[[0, 0], [L, 0], [L, H], ...bez([L * 0.72, H], [L * 0.45, H], [L * 0.4, h], [L * 0.12, h], 24), [0, h]]]) })
    const m = Math.max(6, 2 * c.m.minimo), tam = Math.min(F * 0.6, X * 0.1), hu = c.b("huella") ? [0.1, 0.9].flatMap((q) => firme(c, figura("huella", X * q, F / 2, tam, tam))) : []
    const aire = Array.from({ length: Math.max(2, Math.round(X / 120)) * Math.max(2, Math.round(Y / 120)) }, (_, i) => { const n = Math.max(2, Math.round(X / 120)), q = Math.max(2, Math.round(Y / 120)); return circulo(((i % n) + 0.5) * (X / n), (Math.floor(i / n) + 0.5) * ((Y + 2 * c.e) / q), 10, 40) })
    return {
      piezas: [{ ...k.fondo, corte: restarC(k.fondo.corte, aire) }, { ...k.frente, ...c.marca("Frente", k.frente.corte, [c.t(c.s("nombre"), { x0: X * 0.2, x1: X * 0.8, y0: m, y1: F - m })], hu) }, k.espalda, k.costados],
      avisos: ["Lija bien las orillas y sella con barniz a base de agua. El colchón se hace a la medida de adentro."], datos: [["Colchón", `${r1(X)} × ${r1(Y)} mm`]],
    }
  },
}

// ───────────────────────── Silueta desde foto ─────────────────────────
const FIGS_M: Figura[] = ["perro", "gato", "caballo", "conejo", "pajaro", "pez", "gallo"]
const siluetaM: Diseno2D = {
  icono: "M5 20V9l3-4 2 3h5l4 4v8h-3v-5h-7v5z",
  letras: CURSIVA(), inicioMaquina: { proceso: "co2", grueso: "3" }, grueso: [0.7, 19],
  secciones: [
    sec("Tu mascota", [img("foto", "Sube su foto (PNG sin fondo o sobre fondo liso)"), op("figura", opcionesFigura(FIGS_M)), sw("detalle", "Marcar sus manchas y ojos", true)], "Si no subes foto, sale la figura que elijas."),
    sec("Pieza", [op("modelo", [["pie", "De pie con base"], ["pared", "Para pared"], ["llavero", "Llavero"]], { pone: { pie: { alto: "180" }, pared: { alto: "300" }, llavero: { alto: "55" } } }), num("alto", "Alto", 180, [30, 900]), txt("nombre", "Nombre", "Firulais", 24)]),
  ],
  hacer: (c) => {
    const H = c.n("alto"), mod = c.s("modelo"), q = fotoEn(c, c.s("figura") as Figura, 0, 0, H * 2.2, H), min = c.m.minimo
    let sil = entera(c, q.sil)
    if (!sil.length) noSale("La figura quedó muy chica para tu máquina: hazla más grande.")
    const k = caja(sil), W = k.x1 - k.x0, det = c.b("detalle") ? firme(c, q.lineas) : [], nombre = c.s("nombre")
    if (mod === "pie") {
      // el piso amarra las patas y da la orilla recta para la base
      const piso = Math.max(4, 1.6 * min), pies = caja(restarC(sil, [rect(k.x0 - 9, H * 0.06, k.x1 + 9, H * 2)])), medio = (pies.x0 + pies.x1) / 2, ancho = Math.max(pies.x1 - pies.x0, W * 0.4, 45), x0 = medio - ancho / 2, x1 = medio + ancho / 2
      sil = entera(c, unirC([...sil, rect(x0, 0, x1, piso)]))
      const p = conPie(c, sil, x0, x1, { texto: nombre, fondo: Math.max(45, H * 0.4) })
      p.sil = p.sil.filter((q) => area(q) > 0 || desplazarC([[...q].reverse()], -Math.max(1, min, c.m.fresa / 2 + 0.05)).length)
      return { piezas: [{ ...c.marca("Silueta", p.sil, [], det), en: [p.lugar], tono: "frente" }, p.base], datos: [["Silueta", `${r1(W)} × ${r1(H)} mm`]] }
    }
    if (mod === "llavero") {
      const d = c.d(3.5), R = d / 2 + Math.max(2, min), arriba = sil[0].reduce((a, b) => (b[1] > a[1] ? b : a)), cx = arriba[0], cy = arriba[1] + d * 0.35
      sil = restarC(unirC([...sil, circulo(cx, cy, R, 48), rect(cx - R * 0.8, cy - R * 1.6, cx + R * 0.8, cy)]), [circulo(cx, cy, d / 2, 32)])
      return { piezas: [{ ...c.marca("Llavero", sil, [], det), en: [deFrente(0, 0, 0)], tono: "frente" }], avisos: nombre ? ["En el llavero no cabe el nombre: grábalo por atrás."] : [], datos: [["Llavero", `${r1(W)} × ${r1(H)} mm`]] }
    }
    // de pared: el nombre calado va en una tira que sale de las patas
    const hN = Math.max(H * 0.2, 5 * min), tira = redondear([rect(k.x0 + W * 0.02, -hN, k.x1 - W * 0.02, Math.max(3, min))], Math.min(6, hN * 0.2)), d = c.d(5)
    const m = Math.max(3, 1.5 * min), xb = W * 0.47 - m - d / 2, todo = entera(c, unirC([...sil, ...(nombre ? tira : [])]))
    const cx = (k.x0 + k.x1) / 2, hoyos = nombre ? [-1, 1].map((s) => circulo(cx + s * xb, -hN / 2, d / 2, 32)) : []
    return { piezas: [{ ...c.marca("Silueta", restarC(todo, hoyos), [nombre ? c.t(nombre, { x0: cx - xb + d + m, x1: cx + xb - d - m, y0: -hN + m, y1: -m }) : []], det), en: [deFrente(0, 0, 0)], tono: "frente" }], avisos: nombre ? [] : ["Sin nombre no lleva barrenos: pégala con cinta de montaje."], datos: [["Silueta", `${r1(W)} × ${r1(H + (nombre ? hN : 0))} mm`]] }
  },
}

// ───────────────────────── Urna o recuerdo ─────────────────────────
const urna: Diseno2D = {
  icono: "M5 9h14v11H5zM4 6h16v3H4zM12 13v.01M9.500 15v.01M14.500 15v.01M12 17v.01",
  letras: [{ etiqueta: "Letra del nombre", inicio: "lobster", primero: "Cursiva" }, { etiqueta: "Letra de los datos", inicio: "anton", primero: "Molde" }], inicioMaquina: { proceso: "co2", grueso: "6" }, grueso: [3, 12],
  secciones: [
    sec("Modelo", [op("modelo", [["urna", "Urna con tapa"], ["placa", "Placa de recuerdo"]], { columnas: 2 }), op("figura", opcionesFigura(["huella", "perro", "gato", "conejo", "pajaro", "corazon"]))]),
    sec("Texto", [txt("nombre", "Nombre", "Firulais", 24), txt("fechas", "Fechas", "2012 - 2026", 30), txt("frase", "Frase (/ = otro renglón)", "Siempre en casa", 60)]),
    sec("Tamaño", [num("peso", "Cuánto pesaba", 10, [1, 90], { sufijo: "kg" })], "La ceniza ocupa más o menos 60 cm³ por cada kilo; aquí se deja espacio de sobra.", (v) => v.modelo === "urna"),
    sec("Tamaño", [num("ancho", "Ancho", 180, [90, 500]), op("pone", [["pie", "De pie"], ["pared", "Para fijar"]], { columnas: 2 })], undefined, (v) => v.modelo === "placa"),
  ],
  hacer: (c) => {
    const fig = c.s("figura") as Figura, nom = c.s("nombre"), fec = c.s("fechas"), fra = c.s("frase")
    const escribe = (x0: number, x1: number, y0: number, H: number, conFrase: boolean): P[][][] => {
      const dos = fra.includes("/") && conFrase, z = (a: number, b: number) => ({ x0, x1, y0: y0 + H * a, y1: y0 + H * b }), fr = conFrase && fra ? (dos ? 0.2 : 0.11) : 0, q = fr ? fr + 0.05 : 0
      return [fr ? c.opcional("La frase", c.t(fra, z(0, fr), 2)) : [], c.opcional("Las fechas", c.t(fec, z(q, q + 0.12), 2)), c.t(nom, z(q + 0.17, q + 0.42)), firme(c, figura(fig, (x0 + x1) / 2, y0 + H * ((q + 0.47 + 1) / 2), (x1 - x0) * 0.6, H * (0.53 - q)))]
    }
    if (c.s("modelo") === "urna") {
      const vol = c.n("peso") * 75 * 1000, Z = Math.max(80, Math.cbrt(vol / 1.35) * 1.05), X = Math.max(110, Math.sqrt((vol / Z) * 1.35)), Y = Math.max(80, vol / Z / X), m = Math.max(8, 2 * c.m.minimo)
      const f = escribe(X * 0.12, X * 0.88, m, Z - 2 * m, false), k = cajaTapa(c, X, Y, Z, { frente: f, tapa: [c.opcional("La frase", c.t(fra, { x0: X * 0.1, x1: X * 0.9, y0: Y * 0.36, y1: Y * 0.64 }, 2))] })
      return { piezas: k.piezas, avisos: ["Mete la ceniza en su bolsa. Cierra la tapa con pegamento o dos tornillos cuando ya no se vaya a abrir."], datos: [["Por dentro", `${r1(X)} × ${r1(Y)} × ${r1(Z)} mm`], ["Le cabe", `${Math.round((X * Y * Z) / 1000)} cm³`]] }
    }
    const W = c.n("ancho"), H = Math.round(W * 1.2), pie = c.s("pone") === "pie", d = c.d(5), sil = placa("arco", W, H), m = W * 0.13
    const tx = escribe(-W / 2 + m, W / 2 - m, m, H * 0.94 - 1.6 * m, true)
    if (pie) { const p = conPie(c, sil, -W * 0.45, W * 0.45); return { piezas: [{ ...c.marca("Placa", p.sil, tx, filete(c, sil, W * 0.04)), en: [p.lugar], tono: "frente" }, p.base], datos: [["Placa", `${r1(W)} × ${r1(H)} mm`]] } }
    const hoyos = [-1, 1].map((s) => circulo(s * (W / 2 - m * 0.5), H * 0.5, d / 2, 32))
    return { piezas: [{ ...c.marca("Placa", restarC(sil, hoyos), tx), en: [deFrente(0, 0, 0)], tono: "frente" }], datos: [["Placa", `${r1(W)} × ${r1(H)} mm`]] }
  },
}

// ───────────────────────── Cuidado con el perro ─────────────────────────
const cuidado: Diseno2D = {
  icono: "M4 5h16v14H4zM8 15v-4l2-2 1 2h3l2 2v2",
  letras: MOLDE(), caladoOpcional: () => true, inicioMaquina: { proceso: "plasma", calibre: "14" }, plana: true, grueso: [0.7, 12],
  secciones: [
    sec("Texto", [txt("arriba", "Arriba", "CUIDADO", 20), txt("abajo", "Abajo", "con el perro", 30), op("figura", opcionesFigura(["perro", "gato", "gallo", "toro", "caballo", "camara"])), img("foto", "O sube la foto de tu perro (fondo liso)")]),
    sec("Tamaño", [opForma(["redondeada", "recta", "arco"]), num("ancho", "Ancho", 300, [120, 900]), num("tornillo", "Barreno", 6, [3, 12])]),
  ],
  hacer: (c) => {
    const W = c.n("ancho"), H = Math.round(W * 0.78), forma = c.s("forma") as Forma, d = c.d(c.n("tornillo")), hoyos = barrenos(c, forma, W, H, "4", d, W * 0.055 + d * 0.3), m = W * 0.1 + d * 0.4, arco = forma === "arco"
    const yA = H * (arco ? 0.62 : 0.7), q = fotoEn(c, c.s("figura") as Figura, 0, H * 0.26, W - 2 * m, yA - H * 0.31), sil = restarC(placa(forma, W, H), hoyos)
    // de foto y calada va sólo la silueta; grabada, con sus detalles en claro
    const fig = c.figura && !c.m.calado ? restarC(q.sil, q.lineas) : q.sil
    return {
      piezas: [c.marca("Letrero", sil, [c.t(c.s("arriba"), { x0: -W * (arco ? 0.3 : 0.4), x1: W * (arco ? 0.3 : 0.4), y0: yA, y1: H * (arco ? 0.86 : 0.91) }), c.t(c.s("abajo"), { x0: -W / 2 + m, x1: W / 2 - m, y0: H * 0.08, y1: H * 0.22 }), firme(c, fig)])],
      datos: [["Letrero", `${r1(W)} × ${r1(H)} mm`]],
    }
  },
}

export const MASCOTAS: Record<string, Diseno2D> = { "casa-mascota": casa, "base-platos": platos, "cama-mascota": cama, "silueta-mascota": siluetaM, "urna-mascota": urna, "cuidado-perro": cuidado, ...PLACAS_MASCOTA }

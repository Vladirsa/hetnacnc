// Plantillas de tableros del estudio de muebles que no son un gabinete: cama,
// escritorio y los muebles de negocio (mostrador, exhibidor de repisas, kiosko
// y mampara). Cada una arma la lista de tableros a escala; las uniones, barrenos,
// canto y herrajes los pone el mismo motor de siempre (muebleCompleto).
//
// Ejes: X ancho, Y fondo (0 = frente), Z alto (0 = piso). Medidas en mm.
// Medidas de inicio: las comunes en carpintería de melamina y en stands
// desarmables (mostrador a 1 m, mampara de 2 m, cabecera de 1.1 m, etc.).
import type { TableroC } from "@/lib/generador/componentes"

const r1 = (n: number) => Math.round(n * 10) / 10

/** Cama: cabecera, piecera, largueros, travesaño al centro y base del colchón en dos tableros. */
export function cama(o: { colchonAncho: number; colchonLargo: number; altoCabecera: number; e: number }): TableroC[] {
  const e = o.e
  const W = r1(o.colchonAncho + 2 * e + 10) // 5 mm de holgura por lado
  const L = r1(o.colchonLargo + 2 * e + 10)
  const zBase0 = 120, zBase1 = 340 // largueros: el colchón queda a unos 35 cm del piso
  const mid = W / 2
  return [
    { nombre: "Cabecera", plano: "frontal", rol: "estructura", x0: 0, x1: W, y0: L - e, y1: L, z0: 0, z1: o.altoCabecera },
    { nombre: "Piecera", plano: "frontal", rol: "estructura", x0: 0, x1: W, y0: 0, y1: e, z0: 0, z1: 420 },
    { nombre: "Larguero izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: e, y1: L - e, z0: zBase0, z1: zBase1 },
    { nombre: "Larguero derecho", plano: "lateral", rol: "estructura", x0: W - e, x1: W, y0: e, y1: L - e, z0: zBase0, z1: zBase1 },
    { nombre: "Travesaño central", plano: "lateral", rol: "estructura", x0: r1(mid - e / 2), x1: r1(mid + e / 2), y0: e, y1: L - e, z0: zBase0, z1: zBase1 },
    { nombre: "Base izquierda", plano: "horizontal", rol: "estructura", x0: e, x1: r1(mid - e / 2), y0: e, y1: L - e, z0: zBase1 - e, z1: zBase1 },
    { nombre: "Base derecha", plano: "horizontal", rol: "estructura", x0: r1(mid + e / 2), x1: W - e, y0: e, y1: L - e, z0: zBase1 - e, z1: zBase1 },
  ]
}

/**
 * Cama con cajones al pie (tipo canapé): costados cerrados hasta el piso, base
 * del colchón en dos tableros y, bajo los pies, de 1 a 3 cajones grandes que se
 * abren hacia el frente, con su piso, divisiones y trasera. Travesaño al centro.
 */
export function camaCajones(o: { colchonAncho: number; colchonLargo: number; altoCabecera: number; cajones: number; e: number }): TableroC[] {
  const e = o.e
  const W = r1(o.colchonAncho + 2 * e + 10)
  const L = r1(o.colchonLargo + 2 * e + 10)
  const zTop = 400 // el colchón queda a unos 40 cm del piso
  const zoclo = 60
  const mid = W / 2
  const fondoC = r1(Math.min(700, L * 0.38)) // hondo del cajonero, desde el frente
  const n = Math.max(1, Math.min(3, Math.round(o.cajones)))
  const t: TableroC[] = [
    { nombre: "Cabecera", plano: "frontal", rol: "estructura", x0: 0, x1: W, y0: L - e, y1: L, z0: 0, z1: o.altoCabecera },
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: e, y1: L - e, z0: 0, z1: zTop },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: W - e, x1: W, y0: e, y1: L - e, z0: 0, z1: zTop },
    { nombre: "Zoclo del frente", plano: "frontal", rol: "estructura", x0: e, x1: W - e, y0: 20, y1: 20 + e, z0: 0, z1: zoclo },
    { nombre: "Piso del cajonero", plano: "horizontal", rol: "estructura", x0: e, x1: W - e, y0: e, y1: fondoC, z0: zoclo, z1: zoclo + e },
    { nombre: "Trasera del cajonero", plano: "frontal", rol: "estructura", x0: e, x1: W - e, y0: fondoC, y1: fondoC + e, z0: zoclo, z1: zTop - e },
    { nombre: "Travesaño central", plano: "lateral", rol: "estructura", x0: r1(mid - e / 2), x1: r1(mid + e / 2), y0: fondoC + e, y1: L - e, z0: zoclo, z1: zTop - e },
    { nombre: "Base izquierda", plano: "horizontal", rol: "estructura", x0: e, x1: r1(mid), y0: e, y1: L - e, z0: zTop - e, z1: zTop },
    { nombre: "Base derecha", plano: "horizontal", rol: "estructura", x0: r1(mid), x1: W - e, y0: e, y1: L - e, z0: zTop - e, z1: zTop },
  ]
  // divisiones entre cajones y los huecos que quedan
  const libre = W - 2 * e - (n - 1) * e
  const bw = libre / n
  const huecos: [number, number][] = []
  let x = e
  for (let i = 0; i < n; i++) {
    huecos.push([r1(x), r1(x + bw)])
    x += bw
    if (i < n - 1) {
      t.push({ nombre: `División ${i + 1}`, plano: "lateral", rol: "estructura", x0: r1(x), x1: r1(x + e), y0: e, y1: fondoC, z0: zoclo + e, z1: zTop - e })
      x += e
    }
  }
  const hz0 = zoclo + e, hz1 = zTop - e
  huecos.forEach(([a, b], i) => {
    const nom = n === 1 ? "Cajón" : `Cajón ${i + 1}`
    // frente sobrepuesto con 3 mm de luz entre frentes
    const f0 = i === 0 ? 1.5 : a - e / 2 + 1.5, f1 = i === n - 1 ? W - 1.5 : b + e / 2 - 1.5
    t.push({ nombre: `${nom}: frente`, plano: "frontal", rol: "frente", jaladera: 128, x0: r1(f0), x1: r1(f1), y0: 0, y1: e, z0: zoclo + 3, z1: zTop - 3 })
    // caja del cajón: 13 mm de corredera por lado
    const g = Math.min(e, 15)
    const bx0 = r1(a + 13), bx1 = r1(b - 13), by0 = e + 2, by1 = r1(fondoC - 20), bz0 = hz0 + 20, bz1 = r1(hz1 - 25)
    t.push({ nombre: `${nom}: lado izquierdo`, plano: "lateral", rol: "cajon", x0: bx0, x1: bx0 + g, y0: by0, y1: by1, z0: bz0, z1: bz1 })
    t.push({ nombre: `${nom}: lado derecho`, plano: "lateral", rol: "cajon", x0: bx1 - g, x1: bx1, y0: by0, y1: by1, z0: bz0, z1: bz1 })
    t.push({ nombre: `${nom}: frente interior`, plano: "frontal", rol: "cajon", x0: bx0 + g, x1: bx1 - g, y0: by0, y1: by0 + g, z0: bz0, z1: bz1 })
    t.push({ nombre: `${nom}: trasera`, plano: "frontal", rol: "cajon", x0: bx0 + g, x1: bx1 - g, y0: by1 - g, y1: by1, z0: bz0, z1: bz1 })
    t.push({ nombre: `${nom}: fondo`, plano: "horizontal", rol: "cajon", material: "hdf", x0: bx0, x1: bx1, y0: by0, y1: by1, z0: bz0 - 3, z1: bz0 })
  })
  // el motor pone el frente de la estructura en y = 0 y deja los cajones donde están: todo se recorre
  // un grosor para que los frentes queden delante de los costados (y las correderas, en su lugar)
  return t.map((x) => ({ ...x, y0: r1(x.y0 - e), y1: r1(x.y1 - e) }))
}

/** Escritorio: cubierta, dos costados, pedestal con repisa y faldón trasero. */
export function escritorio(o: { ancho: number; fondo: number; alto: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o
  const xp = r1(Math.max(A * 0.55, A - 450)) // pedestal de ~40 cm a la derecha
  return [
    { nombre: "Cubierta", plano: "horizontal", rol: "estructura", x0: 0, x1: A, y0: 0, y1: F, z0: H - e, z1: H },
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: F, z0: 0, z1: H - e },
    { nombre: "Costado del pedestal", plano: "lateral", rol: "estructura", x0: xp, x1: xp + e, y0: 0, y1: F, z0: 0, z1: H - e },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - e, x1: A, y0: 0, y1: F, z0: 0, z1: H - e },
    { nombre: "Piso del pedestal", plano: "horizontal", rol: "estructura", x0: xp + e, x1: A - e, y0: 0, y1: F, z0: 60, z1: 60 + e },
    { nombre: "Repisa del pedestal", plano: "horizontal", rol: "estructura", x0: xp + e, x1: A - e, y0: 0, y1: F, z0: r1(H * 0.48), z1: r1(H * 0.48) + e },
    { nombre: "Faldón trasero", plano: "frontal", rol: "estructura", x0: e, x1: xp, y0: F - e - 40, y1: F - 40, z0: r1(H * 0.6), z1: H - e },
  ]
}

/**
 * Mostrador o mesa demostradora: del lado del cliente un panel cerrado (para el
 * logo o el vinil) y del lado del vendedor abierto, con piso y una repisa.
 */
export function mostrador(o: { ancho: number; fondo: number; alto: number; repisas: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o
  const t: TableroC[] = [
    { nombre: "Cubierta", plano: "horizontal", rol: "estructura", x0: 0, x1: A, y0: -30, y1: F, z0: H - e, z1: H },
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: F, z0: 0, z1: H - e },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - e, x1: A, y0: 0, y1: F, z0: 0, z1: H - e },
    { nombre: "Panel frontal (logo)", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: 0, y1: e, z0: 0, z1: H - e },
    { nombre: "Piso", plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: e, y1: F, z0: 80, z1: 80 + e },
  ]
  const n = Math.max(0, Math.min(3, Math.round(o.repisas)))
  for (let i = 1; i <= n; i++) {
    const z = r1(80 + e + ((H - e - 80 - e) * i) / (n + 1))
    t.push({ nombre: `Repisa ${i}`, plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: e, y1: F, z0: z, z1: z + e })
  }
  return t
}

/**
 * Exhibidor de repisas para tienda: costados, repisas, techo, respaldo y una
 * cenefa arriba al frente para el logo. Se arma con caja y espiga (desarmable).
 */
export function exhibidorRepisas(o: { ancho: number; fondo: number; alto: number; repisas: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o
  const cenefa = 200
  const t: TableroC[] = [
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: F, z0: 0, z1: H },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - e, x1: A, y0: 0, y1: F, z0: 0, z1: H },
    { nombre: "Techo", plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: 0, y1: F, z0: H - e, z1: H },
    { nombre: "Respaldo", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: F - e, y1: F, z0: 0, z1: H - e },
    { nombre: "Cenefa (logo)", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: 0, y1: e, z0: H - e - cenefa, z1: H - e },
    { nombre: "Zoclo", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: 20, y1: 20 + e, z0: 0, z1: 80 },
  ]
  // la de abajo sobre el zoclo; la de arriba deja 30 cm libres bajo la cenefa
  const n = Math.max(1, Math.min(8, Math.round(o.repisas)))
  const z0 = 80, z1 = H - e - cenefa - 300 - e
  for (let i = 0; i < n; i++) {
    const z = n === 1 ? z0 : r1(z0 + ((z1 - z0) * i) / (n - 1))
    t.push({ nombre: i === 0 ? "Repisa inferior" : `Repisa ${i + 1}`, plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: 0, y1: F - e, z0: z, z1: z + e })
  }
  return t
}

/**
 * Kiosko o demo stand: mueble bajo con panel frontal para el logo, mampara alta
 * atrás y marquesina arriba con su letrero. Para expos, plazas y degustaciones.
 */
export function kiosko(o: { ancho: number; fondo: number; alto: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o
  const Hb = 950 // alto del mostrador
  const marquesina = Math.min(300, F)
  return [
    { nombre: "Mampara", plano: "frontal", rol: "estructura", x0: 0, x1: A, y0: F, y1: F + e, z0: 0, z1: H },
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: F, z0: 0, z1: Hb - e },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - e, x1: A, y0: 0, y1: F, z0: 0, z1: Hb - e },
    { nombre: "Cubierta", plano: "horizontal", rol: "estructura", x0: 0, x1: A, y0: 0, y1: F, z0: Hb - e, z1: Hb },
    { nombre: "Panel frontal (logo)", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: 0, y1: e, z0: 0, z1: Hb - e },
    { nombre: "Repisa", plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: e, y1: F, z0: 420, z1: 420 + e },
    { nombre: "Marquesina", plano: "horizontal", rol: "estructura", x0: 0, x1: A, y0: F - marquesina, y1: F, z0: H - e, z1: H },
    { nombre: "Letrero de la marquesina", plano: "frontal", rol: "estructura", x0: 0, x1: A, y0: F - marquesina, y1: F - marquesina + e, z0: H - e - 180, z1: H - e },
  ]
}

/** Mampara (backdrop) con dos pies de cada lado: para fotos, logo o vinil en eventos. */
export function mampara(o: { ancho: number; alto: number; e: number }): TableroC[] {
  const { ancho: A, alto: H, e } = o
  const y = 250 // el panel va a la mitad de los pies
  const pie = 250
  const xs = [r1(A * 0.18), r1(A * 0.82 - e)]
  const t: TableroC[] = [{ nombre: "Panel", plano: "frontal", rol: "estructura", x0: 0, x1: A, y0: y, y1: y + e, z0: 0, z1: H }]
  xs.forEach((x, i) => {
    const lado = i === 0 ? "izquierdo" : "derecho"
    t.push({ nombre: `Pie ${lado} delantero`, plano: "lateral", rol: "estructura", x0: x, x1: x + e, y0: 0, y1: y, z0: 0, z1: pie })
    t.push({ nombre: `Pie ${lado} trasero`, plano: "lateral", rol: "estructura", x0: x, x1: x + e, y0: y + e, y1: 2 * y + e, z0: 0, z1: pie })
  })
  return t
}

/** Mesa de centro: cubierta, dos costados y repisa baja (revistero). */
export function mesaCentro(o: { ancho: number; fondo: number; alto: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o
  return [
    { nombre: "Cubierta", plano: "horizontal", rol: "estructura", x0: 0, x1: A, y0: 0, y1: F, z0: H - e, z1: H },
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 40, x1: 40 + e, y0: 30, y1: F - 30, z0: 0, z1: H - e },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - 40 - e, x1: A - 40, y0: 30, y1: F - 30, z0: 0, z1: H - e },
    { nombre: "Repisa baja", plano: "horizontal", rol: "estructura", x0: 40 + e, x1: A - 40 - e, y0: 30, y1: F - 30, z0: 90, z1: 90 + e },
    { nombre: "Travesaño", plano: "frontal", rol: "estructura", x0: 40 + e, x1: A - 40 - e, y0: r1(F / 2 - e / 2), y1: r1(F / 2 + e / 2), z0: H - e - 100, z1: H - e },
  ]
}

/** Exhibidor escalonado: repisas en escalera (más alta y más angosta hacia atrás) para producto chico. */
export function exhibidorEscalonado(o: { ancho: number; fondo: number; alto: number; repisas: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o
  const n = Math.max(2, Math.min(5, Math.round(o.repisas)))
  const t: TableroC[] = [
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: F, z0: 0, z1: H },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - e, x1: A, y0: 0, y1: F, z0: 0, z1: H },
    { nombre: "Respaldo", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: F - e, y1: F, z0: 0, z1: H },
  ]
  const paso = (F - e) / n
  for (let i = 0; i < n; i++) {
    const z = r1(60 + ((H - e - 60) * i) / Math.max(1, n - 1)) - (i === n - 1 ? 0 : 0)
    const zz = Math.min(z, H - e)
    t.push({ nombre: `Escalón ${i + 1}`, plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: r1(i * paso), y1: F - e, z0: zz, z1: zz + e })
  }
  return t
}

/** Exhibidor de ropa: espacio para colgar arriba (la barra se compra aparte), entrepaños abajo y repisa superior. */
export function exhibidorRopa(o: { ancho: number; fondo: number; alto: number; repisas: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o
  const t: TableroC[] = [
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: F, z0: 0, z1: H },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - e, x1: A, y0: 0, y1: F, z0: 0, z1: H },
    { nombre: "Repisa superior", plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: 0, y1: F, z0: H - e, z1: H },
    { nombre: "Respaldo bajo", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: F - e, y1: F, z0: 0, z1: r1(H * 0.45) },
    { nombre: "Travesaño trasero", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: F - e, y1: F, z0: H - e - 150, z1: H - e },
  ]
  const n = Math.max(1, Math.min(4, Math.round(o.repisas)))
  const tope = r1(H * 0.45) - e
  for (let i = 0; i < n; i++) {
    const z = r1(60 + ((tope - 60) * i) / Math.max(1, n - 1))
    t.push({ nombre: i === n - 1 ? "Entrepaño alto" : `Entrepaño ${i + 1}`, plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: 0, y1: F - e, z0: z, z1: z + e })
  }
  return t
}

/** Góndola central de doble cara (isla de tienda): respaldo al centro y repisas de los dos lados. */
export function gondolaDoble(o: { ancho: number; fondo: number; alto: number; repisas: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o // F = fondo de cada cara
  const Ft = 2 * F + e
  const t: TableroC[] = [
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: Ft, z0: 0, z1: H },
    { nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - e, x1: A, y0: 0, y1: Ft, z0: 0, z1: H },
    { nombre: "Respaldo central", plano: "frontal", rol: "estructura", x0: e, x1: A - e, y0: F, y1: F + e, z0: 0, z1: H },
  ]
  const n = Math.max(2, Math.min(6, Math.round(o.repisas)))
  for (let i = 0; i < n; i++) {
    const z = r1(80 + ((H - e - 80) * i) / (n - 1))
    t.push({ nombre: `Repisa ${i + 1} frente`, plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: 0, y1: F, z0: z, z1: z + e })
    t.push({ nombre: `Repisa ${i + 1} atrás`, plano: "horizontal", rol: "estructura", x0: e, x1: A - e, y0: F + e, y1: Ft, z0: z, z1: z + e })
  }
  return t
}

/** Banco de trabajo de taller: cubierta, patas de tablero, repisa baja y travesaño. */
export function bancoTrabajo(o: { ancho: number; fondo: number; alto: number; e: number }): TableroC[] {
  const { ancho: A, fondo: F, alto: H, e } = o
  return [
    { nombre: "Cubierta", plano: "horizontal", rol: "estructura", x0: 0, x1: A, y0: 0, y1: F, z0: H - e, z1: H },
    { nombre: "Pata izquierda", plano: "lateral", rol: "estructura", x0: 60, x1: 60 + e, y0: 40, y1: F - 40, z0: 0, z1: H - e },
    { nombre: "Pata derecha", plano: "lateral", rol: "estructura", x0: A - 60 - e, x1: A - 60, y0: 40, y1: F - 40, z0: 0, z1: H - e },
    { nombre: "Repisa baja", plano: "horizontal", rol: "estructura", x0: 60 + e, x1: A - 60 - e, y0: 40, y1: F - 40, z0: 150, z1: 150 + e },
    { nombre: "Travesaño trasero", plano: "frontal", rol: "estructura", x0: 60 + e, x1: A - 60 - e, y0: F - 40 - e, y1: F - 40, z0: H - e - 160, z1: H - e },
    { nombre: "Faldón frontal", plano: "frontal", rol: "estructura", x0: 60 + e, x1: A - 60 - e, y0: 40, y1: 40 + e, z0: H - e - 120, z1: H - e },
  ]
}

/** Litera: dos camas una sobre otra, con cabecera y piecera altas y barandal arriba (la escalera se compra o se hace aparte). */
export function litera(o: { colchonAncho: number; colchonLargo: number; alto: number; e: number }): TableroC[] {
  const e = o.e
  const W = r1(o.colchonAncho + 2 * e + 10), L = r1(o.colchonLargo + 2 * e + 10)
  const H = o.alto
  const mid = W / 2
  const t: TableroC[] = [
    { nombre: "Cabecera", plano: "frontal", rol: "estructura", x0: 0, x1: W, y0: L - e, y1: L, z0: 0, z1: H },
    { nombre: "Piecera", plano: "frontal", rol: "estructura", x0: 0, x1: W, y0: 0, y1: e, z0: 0, z1: H },
  ]
  const nivel = (z0: number, z1: number, n: string, barandal: boolean) => {
    t.push({ nombre: `Larguero izquierdo ${n}`, plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: e, y1: L - e, z0, z1: barandal ? z1 + 280 : z1 })
    t.push({ nombre: `Larguero derecho ${n}`, plano: "lateral", rol: "estructura", x0: W - e, x1: W, y0: e, y1: L - e, z0, z1 })
    t.push({ nombre: `Travesaño ${n}`, plano: "lateral", rol: "estructura", x0: r1(mid - e / 2), x1: r1(mid + e / 2), y0: e, y1: L - e, z0, z1 })
    t.push({ nombre: `Base izquierda ${n}`, plano: "horizontal", rol: "estructura", x0: e, x1: r1(mid - e / 2), y0: e, y1: L - e, z0: z1 - e, z1 })
    t.push({ nombre: `Base derecha ${n}`, plano: "horizontal", rol: "estructura", x0: r1(mid + e / 2), x1: W - e, y0: e, y1: L - e, z0: z1 - e, z1 })
  }
  nivel(120, 320, "abajo", false)
  const zArriba = r1(Math.max(1100, H - 450))
  nivel(zArriba - 200, zArriba, "arriba", true)
  return t
}

/** Mueble esquinero: dos costados en escuadra y repisas cuadradas entre ellos, para una esquina. */
export function esquinero(o: { lado: number; alto: number; repisas: number; e: number }): TableroC[] {
  const { lado: S, alto: H, e } = o
  const t: TableroC[] = [
    { nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: S, z0: 0, z1: H },
    { nombre: "Costado del fondo", plano: "frontal", rol: "estructura", x0: e, x1: S, y0: S - e, y1: S, z0: 0, z1: H },
  ]
  const n = Math.max(2, Math.min(8, Math.round(o.repisas)))
  for (let i = 0; i < n; i++) {
    const z = r1(60 + ((H - e - 60) * i) / (n - 1))
    t.push({ nombre: i === 0 ? "Piso" : i === n - 1 ? "Techo" : `Repisa ${i}`, plano: "horizontal", rol: "estructura", x0: e, x1: S, y0: r1(S * 0.25), y1: S - e, z0: z, z1: z + e })
  }
  return t
}

/** Vitrina mostrador: mostrador con ventanas al frente para vidrio (el vidrio se compra aparte). */
export function vitrinaMostrador(o: { ancho: number; fondo: number; alto: number; repisas: number; e: number }): TableroC[] {
  const t = mostrador(o)
  const panel = t.find((x) => x.nombre.startsWith("Panel frontal"))!
  const w = panel.x1 - panel.x0, h = panel.z1 - panel.z0
  // ventana: 80 mm de marco a los lados y arriba, 250 mm de zoclo abajo
  panel.nombre = "Panel frontal con ventana"
  // las repisas no llegan al panel (si no, su unión cae dentro de la ventana)
  for (const x of t) if (x.nombre.startsWith("Repisa")) x.y0 = o.e + 30
  panel.aberturas = [{ u0: 80, v0: 250, u1: w - 80, v1: h - 80 }]
  return t
}

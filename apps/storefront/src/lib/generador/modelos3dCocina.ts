// Utensilios de cocina (25 dic 2026, pedido de Vlado). Mismo contrato que modelos3d.ts.
// Se eligieron piezas de contacto seco o breve con la comida, u organizadores: las rayitas
// entre capas no se lavan bien y el PETG se ablanda cerca de los 80 °C (ver consejoImpresion).
import type { Kit, Modelo3D } from "./modelos3d"

type S = any // un sólido de manifold

/** Cadena de discos unidos (mangos). Cada punto es [x, y, diámetro]. */
const tira = (k: Kit, puntos: number[][], h: number, z0 = 0) =>
  k.unir(...puntos.slice(1).map((b, i) => k.envolver(k.cil(puntos[i][2], h, puntos[i][0], puntos[i][1], z0), k.cil(b[2], h, b[0], b[1], z0))))

/** Base con paredes de pie que hacen `lugares` huecos de `hueco` mm: para tapas y tacos. */
const peine = (k: Kit, lugares: number, hueco: number, fondo: number, alto: number, base: number, abajo: number, arriba: number): S => {
  const n = Math.round(lugares), W = n * hueco + (n + 1) * abajo
  return k.unir(
    k.bloque(W, fondo, base, 0, 0, 0, 3),
    ...Array.from({ length: n + 1 }, (_, i) => {
      const x = i * (hueco + abajo)
      return k.envolver(k.bloque(abajo, fondo, 0.6, x, 0, base - 0.6, Math.min(1, abajo / 3)), k.bloque(arriba, fondo * 0.7, 0.6, x + (abajo - arriba) / 2, fondo * 0.15, base + alto - 0.6))
    })
  )
}

/** Diámetro del cilindro de 48 lados que tiene la misma área que uno redondo. */
const parejo = (d: number) => d * Math.sqrt((2 * Math.PI) / (48 * Math.sin((2 * Math.PI) / 48)))

export const MODELOS_COCINA: Modelo3D[] = [
  {
    id: "taza-medidora",
    nombre: "Cuchara o taza medidora",
    texto: "Pon los mililitros y sale con ese volumen exacto al ras: 5 ml es una cucharadita, 15 ml una cucharada y 240 ml una taza. Para harina, azúcar, café, arroz o detergente.",
    categoria: "cocina",
    claves: "cuchara medidora taza cucharada cucharadita ml scoop measuring cafe harina medir utensilio",
    params: [
      { k: "ml", nombre: "Volumen", def: 15, min: 2.5, max: 300, paso: 0.5, unidad: "ml" },
      { k: "mango", nombre: "Largo del mango", def: 60, min: 30, max: 120 },
      { k: "anchoMango", nombre: "Ancho del mango", def: 14, min: 9, max: 25 },
      { k: "pared", nombre: "Pared", def: 1.6, min: 1.2, max: 3, paso: 0.1 },
    ],
    construir: (p, k) => {
      const d = Math.cbrt((4 * p.ml * 1000 * 1.6) / Math.PI), h = (p.ml * 1000) / ((Math.PI * d * d) / 4), D = d + 2 * p.pared, a = p.anchoMango
      const fin = D / 2 + p.mango
      return k.restar(
        k.unir(k.cil(D, h + p.pared), tira(k, [[0, 0, Math.min(a, D * 0.9)], [fin - a / 2, 0, a]], Math.min(4, h + p.pared))),
        k.cil(parejo(d), h + 1, 0, 0, p.pared),
        k.barreno(Math.min(5, a - 4), 5, fin - a / 2, 0)
      )
    },
  },
  {
    id: "embudo-cocina",
    nombre: "Embudo de cocina",
    texto: "Embudo a la medida de tu frasco o botella, con costillas en el tubo para que salga el aire y no se ahogue. Se imprime con la boca ancha en la cama.",
    categoria: "cocina",
    claves: "embudo funnel botella frasco especias aceite rellenar utensilio",
    params: [
      { k: "boca", nombre: "Diámetro de la boca", def: 90, min: 40, max: 180 },
      { k: "tubo", nombre: "Diámetro del tubo por fuera", def: 16, min: 8, max: 35 },
      { k: "largo", nombre: "Largo del tubo", def: 30, min: 10, max: 70 },
      { k: "pared", nombre: "Pared", def: 1.6, min: 1.2, max: 3, paso: 0.1 },
    ],
    construir: (p, k) => {
      // el diámetro pedido ya cuenta las costillas: es lo que tiene que entrar en el cuello
      const R = p.boca / 2, rc = p.tubo / 2, r = rc - Math.min(1.5, rc * 0.2), w = Math.min(p.pared, r - 1), h = (R - r) * 1.15, e = w * 1.32, z = 4 + h + p.largo
      const cuerpo = k.revolver([[R - w, 0], [R, 0], [R, 4], [r, 4 + h], [r, z], [r - w, z], [r - w, 4 + h - (e - w)], [R - w, 4 - (e - w)]])
      // costillas del lado de afuera del tubo; arrancan dentro del cono, sin soportes
      const z0 = 4 + h, costilla = k.envolver(k.bloque(0.4, 1.6, 0.4, r - 0.5, -0.8, z0 - 2), k.bloque(Math.sqrt(rc * rc - 0.64) - r + 0.5, 1.6, p.largo * 0.8 - 1.5, r - 0.5, -0.8, z0 + 1.5))
      return k.unir(cuerpo, ...[0, 120, 240].map((g) => k.girar(costilla, 0, 0, g)))
    },
  },
  {
    id: "medidor-espagueti",
    nombre: "Medidor de espagueti",
    texto: "Placa con un agujero por porción: mete el manojo de pasta seca y sabes para cuántos alcanza. Ajusta el diámetro de una porción a lo que comen en tu casa.",
    categoria: "cocina",
    claves: "medidor espagueti pasta porcion spaghetti measure utensilio",
    params: [
      { k: "porcion", nombre: "Diámetro de una porción", def: 23, min: 15, max: 32 },
      { k: "personas", nombre: "Porciones", def: 4, min: 2, max: 6, paso: 1, unidad: "" },
      { k: "orilla", nombre: "Orilla alrededor", def: 6, min: 3, max: 12 },
      { k: "grueso", nombre: "Grueso", def: 4, min: 2.4, max: 8, paso: 0.2 },
    ],
    construir: (p, k) => {
      let x = 0
      const agujeros = Array.from({ length: Math.round(p.personas) }, (_, i) => {
        // el doble de pasta es el doble de área, no de diámetro
        const d = p.porcion * Math.sqrt(i + 1)
        x += d / 2
        const c = [x, 0, d]
        x += d / 2 + p.orilla
        return c
      })
      return k.restar(tira(k, agujeros.map(([a, b, d]) => [a, b, d + 2 * p.orilla]), p.grueso), ...agujeros.map(([a, b, d]) => k.barreno(d, p.grueso, a, b)))
    },
  },
  {
    id: "abridor-botellas",
    nombre: "Abridor de botellas de rosca",
    texto: "Llave con mango que agarra la tapa de la botella de refresco o agua y la afloja sin lastimarte la mano. Mide tu tapa: las de refresco andan por 30 mm.",
    categoria: "cocina",
    claves: "abridor botella tapa rosca pet refresco agua artritis opener utensilio",
    params: [
      { k: "tapa", nombre: "Diámetro de la tapa", def: 30, min: 20, max: 90, paso: 0.1 },
      { k: "hondo", nombre: "Cuánto entra la tapa", def: 12, min: 6, max: 25 },
      { k: "mango", nombre: "Largo del mango", def: 80, min: 40, max: 140 },
      { k: "pared", nombre: "Pared", def: 4, min: 3, max: 7, paso: 0.5 },
    ],
    construir: (p, k) => {
      // hueco de 12 lados, apenas cónico: la tapa se aprieta al empujar
      const n = 12, d = (p.tapa * 0.985) / Math.cos(Math.PI / n), R = d / 2, piso = 3
      const poli = Array.from({ length: n }, (_, i): [number, number] => [R * Math.cos((2 * Math.PI * i) / n), R * Math.sin((2 * Math.PI * i) / n)])
      const D = d * 1.03 + 2 * p.pared, fin = D / 2 + p.mango, a = 18
      return k.restar(
        k.unir(k.cil(D, p.hondo + piso), tira(k, [[0, 0, Math.min(D * 0.8, 40)], [D / 2 + p.mango * 0.4, 0, 15], [fin - a / 2, 0, a]], Math.min(9, p.hondo + piso))),
        k.extruir(poli, p.hondo + 0.2, 0, 1.03, piso),
        k.barreno(7, 12, fin - a / 2, 0)
      )
    },
  },
  {
    id: "escalera-especias",
    nombre: "Escalera para especias",
    texto: "Repisa escalonada para que se vean los frascos de atrás en la alacena. Se imprime parada de lado, así que el ancho es la altura de tu impresora; pon varias juntas.",
    categoria: "cocina",
    claves: "especiero especias frascos escalera repisa alacena spice rack organizador",
    params: [
      { k: "frasco", nombre: "Diámetro del frasco", def: 48, min: 25, max: 90 },
      { k: "escalones", nombre: "Escalones", def: 3, min: 2, max: 4, paso: 1, unidad: "" },
      { k: "sube", nombre: "Cuánto sube cada escalón", def: 28, min: 12, max: 50 },
      { k: "ancho", nombre: "Ancho", def: 150, min: 60, max: 250 },
      { k: "pared", nombre: "Pared", def: 3, min: 2, max: 6, paso: 0.2 },
    ],
    construir: (p, k) => {
      const n = Math.round(p.escalones), t = p.frasco + 4, w = p.pared, h = p.ancho
      // perfil acostado en la cama: x = fondo, y = alto
      const partes: S[] = [k.bloque(w, n * p.sube, h, n * t - w, 0, 0)]
      for (let i = 0; i < n; i++) {
        const y = (i + 1) * p.sube
        partes.push(k.bloque(t + (i < n - 1 ? w : 0), w, h, i * t, y - w, 0), k.bloque(w, i ? p.sube + w : p.sube, h, i * t, i ? y - p.sube - w : 0, 0))
      }
      return k.unir(...partes)
    },
  },
  {
    id: "porta-esponja",
    nombre: "Porta esponja para el fregadero",
    texto: "Charolita con costillas para que la esponja quede levantada y se seque, y ranuras al frente para que el agua escurra al fregadero.",
    categoria: "cocina",
    claves: "esponja fibra fregadero tarja jabon escurrir sponge holder",
    params: [
      { k: "largo", nombre: "Largo de la esponja", def: 110, min: 60, max: 180 },
      { k: "fondo", nombre: "Ancho de la esponja", def: 75, min: 35, max: 120 },
      { k: "alto", nombre: "Alto de la orilla", def: 22, min: 12, max: 50 },
      { k: "pared", nombre: "Pared", def: 2.4, min: 1.6, max: 4, paso: 0.2 },
    ],
    construir: (p, k) => {
      const w = p.pared, L = p.largo + 6, F = p.fondo + 6, n = Math.max(3, Math.round(L / 18)), paso = L / n
      return k.unir(
        k.restar(
          k.bloque(L + 2 * w, F + 2 * w, p.alto, 0, 0, 0, 6),
          k.bloque(L, F, p.alto, w, w, w, 4),
          // el agua sale por el frente, al ras del piso
          ...Array.from({ length: n }, (_, i) => k.bloque(paso * 0.5, w + 4, 4, w + paso * (i + 0.25), -2, w))
        ),
        // costillas de atrás hacia el frente, entre ranura y ranura
        ...Array.from({ length: n - 1 }, (_, i) => k.bloque(2, F - 6, 5, w + paso * (i + 1) - 1, w + 5, w - 0.5))
      )
    },
  },
  {
    id: "descansa-cucharas",
    nombre: "Descansa cucharas",
    texto: "Platito para dejar la cuchara o la pala junto a la estufa sin ensuciar. Escoge cuántos utensilios caben. Déjalo lejos del quemador: el plástico se ablanda con el calor.",
    categoria: "cocina",
    claves: "descansa cuchara plato estufa pala spoon rest utensilio",
    params: [
      { k: "largo", nombre: "Largo", def: 140, min: 90, max: 220 },
      { k: "ancho", nombre: "Ancho", def: 95, min: 60, max: 160 },
      { k: "alto", nombre: "Alto", def: 16, min: 10, max: 30 },
      { k: "lugares", nombre: "Utensilios", def: 2, min: 1, max: 4, paso: 1, unidad: "" },
      { k: "ranura", nombre: "Ancho de la muesca", def: 13, min: 7, max: 20 },
    ],
    construir: (p, k) => {
      // con muchos utensilios las esquinas se hacen menos redondas para que quepan las muescas
      const w = 3, n = Math.round(p.lugares), r = Math.max(8, Math.min(Math.min(p.largo, p.ancho) * 0.28, (p.ancho - n * (p.ranura + 3)) / 1.4)), m = Math.min(p.ranura, (p.ancho - 2 * r * 0.7) / n - 3)
      const caja = (q: number, h: number, z0: number) => k.bloque(p.largo - 2 * q, p.ancho - 2 * q, h, q, q, z0, r - q * 0.6)
      return k.restar(
        caja(0, p.alto, 0),
        k.envolver(caja(w + 5, 0.2, w), caja(w, 0.2, w + 5)),
        caja(w, p.alto, w + 5),
        ...Array.from({ length: n }, (_, i) => {
          const y = p.ancho / 2 + (i - (n - 1) / 2) * (m + 4)
          // el fondo de la muesca queda arriba del piso: si no, el caldo se sale
          return k.envolver(k.mover(k.girar(k.cil(m, w + r + 4), 0, 90, 0), -2, y, Math.max(p.alto - m * 0.1, w + 3 + m / 2)), k.mover(k.girar(k.cil(m, w + r + 4), 0, 90, 0), -2, y, p.alto + m))
        })
      )
    },
  },
  {
    id: "porta-tapas",
    nombre: "Organizador de tapas y charolas",
    texto: "Separadores para guardar de pie las tapas de ollas, charolas o tablas de picar en la alacena.",
    categoria: "cocina",
    claves: "tapas ollas sartenes charolas tablas picar organizador alacena lid rack",
    params: [
      { k: "lugares", nombre: "Lugares", def: 5, min: 2, max: 8, paso: 1, unidad: "" },
      { k: "hueco", nombre: "Ancho de cada lugar", def: 25, min: 12, max: 50 },
      { k: "fondo", nombre: "Fondo", def: 110, min: 60, max: 200 },
      { k: "alto", nombre: "Alto de los separadores", def: 80, min: 40, max: 150 },
      { k: "base", nombre: "Grueso de la base", def: 4, min: 3, max: 8, paso: 0.5 },
    ],
    construir: (p, k) => peine(k, p.lugares, p.hueco, p.fondo, p.alto, p.base, 5, 2.4),
  },
  {
    id: "porta-tacos",
    nombre: "Porta tacos",
    texto: "Base para que los tacos se queden parados mientras los sirves. Ponles papel encerado y lávalo a mano al terminar.",
    categoria: "cocina",
    claves: "tacos taquero tortillas base servir fiesta taco holder",
    params: [
      { k: "tacos", nombre: "Cuántos tacos", def: 3, min: 1, max: 6, paso: 1, unidad: "" },
      { k: "hueco", nombre: "Ancho de cada taco", def: 38, min: 20, max: 60 },
      { k: "fondo", nombre: "Fondo", def: 80, min: 50, max: 160 },
      { k: "alto", nombre: "Alto de los separadores", def: 45, min: 25, max: 80 },
      { k: "base", nombre: "Grueso de la base", def: 3, min: 2.4, max: 6, paso: 0.2 },
    ],
    construir: (p, k) => peine(k, p.tacos, p.hueco, p.fondo, p.alto, p.base, 10, 3),
  },
  {
    id: "raspador-masa",
    nombre: "Raspador de masa",
    texto: "Para juntar y dividir la masa y limpiar la mesa: una orilla delgada, dos esquinas redondas para la olla y lomo grueso para agarrarlo.",
    categoria: "cocina",
    claves: "raspador masa pan pizza espatula rasqueta scraper bowl utensilio",
    params: [
      { k: "largo", nombre: "Largo", def: 125, min: 70, max: 200 },
      { k: "ancho", nombre: "Ancho", def: 90, min: 50, max: 130 },
      { k: "hoja", nombre: "Grueso de la hoja", def: 2.4, min: 1.6, max: 4, paso: 0.2 },
      { k: "filo", nombre: "Grueso de la orilla", def: 0.8, min: 0.6, max: 1.6, paso: 0.1 },
      { k: "lomo", nombre: "Grueso del lomo", def: 7, min: 4, max: 12, paso: 0.5 },
    ],
    construir: (p, k) => {
      const L = p.largo, r = Math.min(p.ancho * 0.3, 25), bisel = 14
      return k.unir(
        // la hoja se adelgaza en los últimos 14 mm
        k.envolver(
          k.cil(2 * r, p.filo, r, r), k.cil(2 * r, p.filo, L - r, r),
          k.cil(2 * (r - 4), p.hoja, r + 2, r + bisel - 2), k.cil(2 * (r - 4), p.hoja, L - r - 2, r + bisel - 2),
          k.bloque(L, 4, p.hoja, 0, p.ancho - 4, 0)
        ),
        k.envolver(k.bloque(L, 16, p.hoja, 0, p.ancho - 16, 0, 3), k.bloque(L - 6, 10, p.lomo, 3, p.ancho - 13, 0, 3))
      )
    },
  },
  {
    id: "aros-rodillo",
    nombre: "Aros para emparejar masa",
    texto: "Par de aros que se ponen en las puntas del rodillo para que toda la masa quede del mismo grueso: 3 mm para galletas, 6 para pan o pay.",
    categoria: "cocina",
    flexible: true,
    claves: "aros rodillo masa galletas grueso parejo rolling pin rings utensilio",
    params: [
      { k: "rodillo", nombre: "Diámetro del rodillo", def: 50, min: 25, max: 90, paso: 0.5 },
      { k: "masa", nombre: "Grueso de la masa", def: 4, min: 2, max: 15, paso: 0.5 },
      { k: "ancho", nombre: "Ancho del aro", def: 12, min: 6, max: 25 },
    ],
    construir: (p, k) => {
      const D = p.rodillo + 2 * p.masa
      const aro = (x: number) => k.restar(k.cil(D, p.ancho, x), k.barreno(p.rodillo - 0.4, p.ancho, x))
      return k.unir(aro(0), aro(D + 5))
    },
  },
  {
    id: "tapa-lata",
    nombre: "Tapa para lata abierta",
    texto: "Tapa flexible que entra a presión sobre la lata de atún, chiles o comida de mascota. Mide el borde de la lata por fuera.",
    categoria: "cocina",
    flexible: true,
    claves: "tapa lata atun chiles mascota croquetas refrigerador can lid",
    params: [
      { k: "lata", nombre: "Diámetro del borde de la lata", def: 75, min: 45, max: 160, paso: 0.5 },
      { k: "falda", nombre: "Alto de la orilla", def: 9, min: 6, max: 20 },
      { k: "pared", nombre: "Pared", def: 1.8, min: 1.2, max: 3, paso: 0.1 },
    ],
    construir: (p, k) => {
      const r = p.lata / 2, w = p.pared, h = w + p.falda
      // una ceja de 0.7 mm abraza el borde por abajo
      return k.revolver([[0, 0], [r + w - 0.8, 0], [r + w, 0.8], [r + w, h], [r + 0.2, h], [r - 0.6, h - 1.2], [r + 0.1, h - 2.6], [r + 0.1, w], [0, w]])
    },
  },
  {
    id: "colgador-utensilios",
    nombre: "Colgador de utensilios",
    texto: "Barra de pared con pernos inclinados para colgar cucharones, palas, tazas o trapos. Se fija con dos tornillos.",
    categoria: "cocina",
    claves: "colgador ganchos utensilios cucharon trapos tazas pared cocina hooks",
    params: [
      { k: "ganchos", nombre: "Ganchos", def: 5, min: 2, max: 8, paso: 1, unidad: "" },
      { k: "separa", nombre: "Separación", def: 35, min: 22, max: 60 },
      { k: "sale", nombre: "Cuánto sale", def: 32, min: 15, max: 55 },
      { k: "perno", nombre: "Grueso del perno", def: 9, min: 6, max: 14 },
      { k: "tornillo", nombre: "Tornillo de pared", def: 4.2, min: 3, max: 6, paso: 0.1 },
    ],
    construir: (p, k) => {
      const n = Math.round(p.ganchos), e = 5, H = 32, m = p.perno / 2 + 16, L = (n - 1) * p.separa + 2 * m, a = (22 * Math.PI) / 180
      return k.unir(
        k.restar(k.bloque(L, H, e, 0, 0, 0, 5), k.avellanado(p.tornillo, p.tornillo * 2, e, 8, H / 2), k.avellanado(p.tornillo, p.tornillo * 2, e, L - 8, H / 2)),
        ...Array.from({ length: n }, (_, i) => {
          const x = m + i * p.separa, y = 9, z = e + p.sale - 1, dy = (p.sale - 1) * Math.tan(a)
          return k.unir(
            k.envolver(k.cil(p.perno, 0.5, x, y, e - 0.5), k.cil(p.perno, 0.5, x, y + dy, z - 0.5)),
            // la punta crece poco a poco para que no se resbale
            k.envolver(k.cil(p.perno, 0.5, x, y + dy * 0.78, e + (z - e) * 0.78), k.cil(p.perno + 3, 1.5, x, y + dy, z - 0.5))
          )
        })
      )
    },
  },
  {
    id: "pala-servir",
    nombre: "Pala para servir pastel",
    texto: "Pala triangular de orilla delgada para levantar rebanadas de pastel, pay o pizza ya tibia. No es para la sartén ni para el horno.",
    categoria: "cocina",
    claves: "pala pastel pay pizza servir rebanada espatula cake server utensilio",
    params: [
      { k: "hoja", nombre: "Largo de la hoja", def: 110, min: 70, max: 160 },
      { k: "ancho", nombre: "Ancho de la hoja", def: 60, min: 35, max: 100 },
      { k: "mango", nombre: "Largo del mango", def: 100, min: 60, max: 150 },
      { k: "grueso", nombre: "Grueso de la hoja", def: 3, min: 2, max: 5, paso: 0.2 },
      { k: "gruesoMango", nombre: "Grueso del mango", def: 8, min: 5, max: 14, paso: 0.5 },
    ],
    construir: (p, k) => {
      const f = 0.8, a = p.ancho, fin = p.hoja + p.mango
      return k.restar(
        k.unir(
          // punta delgada y lomo grueso atrás
          k.envolver(k.cil(12, f, 6, 0), k.cil(16, f, p.hoja - 8, a / 2 - 8), k.cil(16, f, p.hoja - 8, -a / 2 + 8), k.cil(a * 0.5, p.grueso, p.hoja - a * 0.25 - 2, 0), k.cil(5, p.grueso * 0.8, 18, 0)),
          k.envolver(k.cil(16, p.grueso, p.hoja - 22, 0), k.cil(18, p.gruesoMango, p.hoja + 14, 0)),
          tira(k, [[p.hoja + 14, 0, 18], [p.hoja + p.mango * 0.45, 0, 20], [fin - 12, 0, 24]], p.gruesoMango)
        ),
        k.barreno(8, p.gruesoMango, fin - 12, 0)
      )
    },
  },
]

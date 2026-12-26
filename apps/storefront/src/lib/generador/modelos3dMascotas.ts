// Piezas para mascotas (26 dic 2026, pedido de Vlado). Mismo contrato que modelos3d.ts.
// Las que llevan `conNombre` reciben el nombre de la mascota ya en contornos (kit.letras).
import type { Modelo3D } from "./modelos3d"

type S = any // un sólido de manifold

const PUNTA = 1.35
/** Gota de radio 1 con la punta hacia -x: el círculo y sus dos tangentes desde la punta. */
const GOTA: [number, number][] = (() => {
  const a = Math.PI - Math.acos(1 / PUNTA), n = 60
  return [...Array.from({ length: n + 1 }, (_, i): [number, number] => [Math.cos(-a + (2 * a * i) / n), Math.sin(-a + (2 * a * i) / n)]), [-PUNTA, 0]]
})()
const AREA_GOTA = GOTA.reduce((s, [x, y], i) => { const [u, v] = GOTA[(i + 1) % GOTA.length]; return s + (x * v - u * y) / 2 }, 0)

/** Por dónde va un obstáculo del inserto: de `dentro` a la orilla, girando `giro` radianes. */
const puntosBrazo = (R: number, g: number, dentro: number, giro: number, n = 8) =>
  Array.from({ length: n }, (_, i): [number, number] => {
    const t = i / (n - 1), r = dentro + (R * 0.92 - g / 2 - dentro) * t
    return [r * Math.cos(t * giro), r * Math.sin(t * giro)]
  })
/** La curva más cerrada que deja 11 mm libres entre obstáculos, para que quepan la lengua y la esponja. */
function curvaLenta(R: number, n: number, g: number): [number, number] {
  const LIBRE = 11, c = Math.cos((2 * Math.PI) / n), s = Math.sin((2 * Math.PI) / n)
  for (let giro = 1.25; giro > 0; giro -= 0.05)
    for (const f of [0.45, 0.5, 0.55, 0.6]) {
      const dentro = Math.max(R * f, 8 + g / 2 + LIBRE), a = puntosBrazo(R, g, dentro, giro, 40)
      if (a.every(([x, y]) => a.every(([u, v]) => Math.hypot(x - (u * c - v * s), y - (u * s + v * c)) >= g + LIBRE))) return [dentro, giro]
    }
  return [R * 0.6, 0]
}

export const MODELOS_MASCOTAS: Modelo3D[] = [
  {
    id: "base-plato-mascota",
    nombre: "Base para plato de mascota con nombre",
    texto: "Base donde se asienta un plato de acero: se saca para lavarlo. Mide el plato justo debajo del borde y haz la base más alta que lo hondo del plato. Para gatos y perros chicos; a un perro grande o de pecho hondo sírvele en el piso, salvo que tu veterinario diga otra cosa.",
    categoria: "mascotas",
    conNombre: true,
    claves: "plato elevado comedero perro gato mascota base soporte acero bowl stand feeder nombre personalizado",
    params: [
      { k: "plato", nombre: "Diámetro del plato debajo del borde", def: 130, min: 70, max: 240 },
      { k: "alto", nombre: "Alto de la base", def: 65, min: 35, max: 160 },
      { k: "ensancha", nombre: "Cuánto se ensancha abajo (mínimo)", def: 24, min: 0, max: 50 },
      { k: "pared", nombre: "Pared", def: 4, min: 2.4, max: 8, paso: 0.2 },
    ],
    construir: (p, k) => {
      const H = p.alto, w = p.pared, r = p.plato / 2 + 0.75, e = Math.max(Math.min(p.ensancha / 2, H * 0.7), H / 2 - r - w), fuera = (z: number) => r + w + e * (1 - z / H)
      // abajo mide por lo menos lo mismo que de alto, para que no se voltee
      const cuerpo = k.revolver([[r + e, 0], [r + e + w, 0], [r + w, H], [r, H]], 128)
      // dos muescas a los lados para meter los dedos y sacar el plato
      const dedos = k.mover(k.girar(k.cil(26, 4 * fuera(0), 0, 0, -2 * fuera(0)), 0, 90, 0), 0, 0, H + 13 - Math.min(10, H * 0.2))
      // girada para que el nombre quede de frente en la vista
      return k.girar(k.pegarNombre(k.restar(cuerpo, dedos), k.letrasEnPared(fuera, H * 0.47, 1.7 * r, H * 0.5, 1)), 0, 0, 45)
    },
  },
  {
    id: "plato-lento-mascota",
    nombre: "Inserto para que coma despacio",
    texto: "Disco con obstáculos que se pone dentro del plato para que no se trague las croquetas de golpe. Mide el fondo plano de tu plato. Trae una perilla al centro para sacarlo.",
    categoria: "mascotas",
    claves: "comedero lento plato antivoracidad perro gato mascota croquetas slow feeder insert",
    params: [
      { k: "diametro", nombre: "Diámetro del fondo del plato", def: 110, min: 90, max: 230 },
      { k: "alto", nombre: "Alto de los obstáculos", def: 25, min: 12, max: 45 },
      { k: "brazos", nombre: "Obstáculos", def: 5, min: 3, max: 6, paso: 1, unidad: "" },
      { k: "grueso", nombre: "Grueso de cada obstáculo", def: 8, min: 6, max: 11, paso: 0.5 },
    ],
    construir: (p, k) => {
      const R = p.diametro / 2, n = Math.round(p.brazos), g = p.grueso, base = 2.4
      // sin orillas filosas arriba: todo remata más angosto
      const poste = (d: number, x: number, y: number) => k.envolver(k.cil(d, p.alto - 2, x, y, base), k.cil(d - 3, p.alto, x, y, base))
      const [dentro, giro] = curvaLenta(R, n, g)
      const arco = puntosBrazo(R, g, dentro, giro).map(([x, y]) => poste(g, x, y))
      const brazo = k.unir(...arco.slice(1).map((s, i) => k.envolver(arco[i], s)))
      return k.unir(k.cil(p.diametro, base + 0.01), poste(16, 0, 0), ...Array.from({ length: n }, (_, i) => k.girar(brazo, 0, 0, (360 * i) / n)))
    },
  },
  {
    id: "pala-croquetas",
    nombre: "Pala medidora de croquetas con nombre",
    texto: "Pon los mililitros de la ración y sale con ese volumen exacto al ras; una taza son 240 ml. Trae punta para meterla al costal y el nombre en el mango. Los gramos cambian con cada marca: pésalos la primera vez.",
    categoria: "mascotas",
    conNombre: true,
    claves: "pala cuchara medidora croquetas alimento racion perro gato mascota food scoop taza nombre",
    params: [
      { k: "ml", nombre: "Volumen", def: 240, min: 30, max: 600, paso: 5, unidad: "ml" },
      { k: "mango", nombre: "Largo del mango", def: 95, min: 60, max: 130 },
      { k: "anchoMango", nombre: "Ancho del mango", def: 26, min: 18, max: 36 },
      { k: "pared", nombre: "Pared", def: 2, min: 1.6, max: 3.2, paso: 0.2 },
    ],
    construir: (p, k) => {
      // la gota crece pareja: a escala (r + pared) queda la misma pared en todo el contorno
      const r = Math.cbrt((p.ml * 1000) / (AREA_GOTA * 1.1)), h = 1.1 * r, w = p.pared, a = p.anchoMango, R = r + w, fin = R + p.mango, e = 5
      const gota = (s: number, alto: number, z: number) => k.extruir(GOTA.map(([x, y]): [number, number] => [x * s, y * s]), alto, 0, 1, z)
      const mango = k.envolver(k.cil(Math.min(a, 2 * R * 0.8), e), k.cil(a, e, fin - a / 2, 0))
      const pala = k.restar(k.unir(gota(R, h + w, 0), mango), gota(r, h + 1, w), k.barreno(6, e, fin - 9, 0))
      const desde = R + 5, hasta = fin - 16, l = k.letras(hasta - desde, a * 0.6, 1.4)
      return k.pegarNombre(pala, l && k.mover(l, (desde + hasta) / 2, 0, e - 0.5))
    },
  },
  {
    id: "porta-bolsas-correa",
    nombre: "Porta bolsas para la correa",
    texto: "Tubo para un rollo de bolsitas, con ranura para jalarlas, tapa a presión y broche para meterlo en la correa sin quitarle el gancho. Un rollo común mide unos 33 mm de diámetro por 64 de largo: mide el tuyo.",
    categoria: "mascotas",
    conNombre: true,
    claves: "porta bolsas dispensador correa paseo perro popo mascota poop bag dispenser leash nombre",
    params: [
      { k: "rollo", nombre: "Diámetro del rollo", def: 33, min: 25, max: 45 },
      { k: "largo", nombre: "Largo del rollo", def: 64, min: 45, max: 90 },
      { k: "correa", nombre: "Ancho de la correa", def: 25, min: 12, max: 40 },
      { k: "grosor", nombre: "Grueso de la correa", def: 4, min: 2, max: 8, paso: 0.5 },
      { k: "holgura", nombre: "Holgura de la tapa", def: 0.2, min: 0.1, max: 0.5, paso: 0.05 },
    ],
    construir: (p, k) => {
      const w = 2.4, di = p.rollo + 3, D = di + 2 * w, R = D / 2, tapon = 7, H = w + p.largo + 3 + tapon, c = 3
      // broche en C: la correa entra de lado por la abertura de afuera
      const W = p.correa + 2 * c + 1, y0 = R + 1.5, y1 = y0 + p.grosor + 1, abre = Math.min(p.grosor + 1, p.correa - 4), alto = Math.min(32, H * 0.45)
      const broche = k.restar(k.bloque(W, y1 + c, alto, -W / 2, 0, 0, 2), k.bloque(p.correa + 1, y1 - y0, alto + 2, -(p.correa + 1) / 2, y0, -1), k.bloque(abre, c + 2, alto + 2, -abre / 2, y1 - 1, -1))
      // aro de la tapa y su canal: un triángulo a 45° que truena al entrar
      const aro = (r: number, sale: number, z: number) => k.revolver([[r - 1, z - sale - 1], [r + sale, z], [r - 1, z + sale + 1]])
      const tubo = k.restar(
        k.unir(k.cil(D, H), broche),
        k.cil(di, H, 0, 0, w),
        k.bloque(R + 2, 5, H - w - 6 - tapon - 5, -R - 2, -2.5, w + 6), // ranura de las bolsas
        aro(di / 2, 0.5, H - 4)
      )
      const x = Math.max(R, W / 2) + R + 8, rt = di / 2 - p.holgura
      const espiga = k.restar(k.unir(k.cil(2 * rt, 3.2 + tapon - 1, 0, 0), aro(rt, p.holgura + 0.3, 3 + 4)), k.cil(2 * rt - 4.4, tapon + 5, 0, 0, 3), k.bloque(D, 1.6, 9, -R, -0.8, 3.6), k.bloque(1.6, D, 9, -0.8, -R, 3.6))
      const tapa = k.unir(k.cil(D, 3), espiga)
      return k.unir(k.pegarNombre(tubo, k.letrasEnPared(() => R, H * 0.52, R * 1.7, 16, 0.8)), k.mover(tapa, x, 0, 0))
    },
  },
  {
    id: "juguete-premios",
    nombre: "Juguete para esconder premios",
    texto: "Barril flexible que se rellena de croquetas y las va soltando al rodar. Trae un respiradero abajo para que no le haga vacío en la lengua. Elígelo más ancho y más alto que su hocico, úsalo mientras lo cuidas y tíralo si le arranca pedazos.",
    categoria: "mascotas",
    flexible: true,
    claves: "juguete premios croquetas perro gato mascota dispensador treat toy enriquecimiento",
    params: [
      { k: "diametro", nombre: "Diámetro", def: 80, min: 60, max: 120 },
      { k: "salida", nombre: "Diámetro de la salida", def: 24, min: 14, max: 30 },
      { k: "pared", nombre: "Pared", def: 5, min: 4, max: 8, paso: 0.5 },
    ],
    construir: (p, k) => {
      // cono de arriba y chaflán de abajo a 45°: se imprime sin soportes
      const R = p.diametro / 2, w = p.pared, s = p.salida / 2, b = s + w, c = R * 0.35, H = c + R * 0.35 + (R - b), q = w * Math.SQRT2
      const fuera = k.revolver([[0, 0], [R - c, 0], [R, c], [R, H - (R - b)], [b, H], [0, H]])
      const dentro = k.revolver([[0, w], [R - c - q + w, w], [R - w, c - w + q], [R - w, b + H - q - R + w], [s, b + H - q - s], [s, H + 1], [0, H + 1]])
      return k.restar(fuera, dentro, k.barreno(Math.min(12, p.salida * 0.6), w))
    },
  },
  {
    id: "perchero-correas",
    nombre: "Perchero para correas con nombre",
    texto: "Placa con orejitas, el nombre y ganchos para la correa, la pechera y las llaves. Va atornillada a la pared con dos pijas.",
    categoria: "mascotas",
    conNombre: true,
    claves: "perchero gancho correa pechera collar perro gato mascota pared leash holder nombre orejas",
    params: [
      { k: "ancho", nombre: "Ancho de la placa", def: 160, min: 120, max: 250 },
      { k: "alto", nombre: "Alto de la placa", def: 90, min: 80, max: 140 },
      { k: "ganchos", nombre: "Ganchos", def: 3, min: 1, max: 4, paso: 1, unidad: "" },
      { k: "salida", nombre: "Salida del gancho", def: 40, min: 25, max: 60 },
      { k: "orejas", nombre: "Orejas (0 = sin, 1 = gato, 2 = perro)", def: 1, min: 0, max: 2, paso: 1, unidad: "" },
      { k: "tornillo", nombre: "Barreno", def: 4.5, min: 3, max: 6, paso: 0.1 },
    ],
    construir: (p, k) => {
      const e = 6, W = p.ancho, H = p.alto, n = Math.round(p.ganchos), o = Math.round(p.orejas), partes: S[] = [k.bloque(W, H, e, 0, 0, 0, 10)]
      for (const m of [0, 1]) {
        const x = (v: number) => (m ? W - v : v)
        if (o === 1) partes.push(k.envolver(k.cil(8, e, x(10), H - 12), k.cil(8, e, x(46), H - 6), k.cil(6, e, x(16), H + 28)))
        if (o === 2) partes.push(k.envolver(k.cil(26, e, x(16), H - 6), k.cil(22, e, x(-8), H - 34)))
      }
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? W / 2 : 22 + ((W - 44) * i) / (n - 1), sube = p.salida * 0.2, y = 18 + sube, z = e + p.salida
        // el gancho sale inclinado hacia arriba y remata en botón para que no se zafe la correa
        partes.push(k.envolver(k.cil(16, 1, x, 18, e - 1), k.cil(12, 1, x, y, z - 7)), k.cono(12, 19, 3.5, x, y, z - 6.5), k.cil(19, 3, x, y, z - 3))
      }
      const yl = H * 0.7, l = k.letras(W - 56, H * 0.34, 1.7)
      return k.pegarNombre(k.restar(k.unir(...partes), ...[13, W - 13].map((x) => k.avellanado(p.tornillo, p.tornillo * 2, e, x, yl))), l && k.mover(l, W / 2, yl, e - 0.5))
    },
  },
  {
    id: "pala-arenero",
    nombre: "Pala para el arenero",
    texto: "Pala con rejilla para cernir la arena del gato. Ajusta la ranura al grano: angosta para arena fina, ancha para pellets.",
    categoria: "mascotas",
    claves: "pala arenero gato arena cernidor mascota litter scoop pellets",
    params: [
      { k: "ancho", nombre: "Ancho", def: 115, min: 70, max: 180 },
      { k: "largo", nombre: "Largo de la charola", def: 120, min: 80, max: 180 },
      { k: "ranura", nombre: "Ancho de la ranura", def: 8, min: 4, max: 15, paso: 0.5 },
      { k: "alto", nombre: "Alto atrás", def: 40, min: 20, max: 60 },
      { k: "mango", nombre: "Largo del mango", def: 110, min: 70, max: 150 },
    ],
    construir: (p, k) => {
      const e = 3, W = p.ancho, L = p.largo, r = p.ranura, barra = 4
      const lado = k.envolver(k.bloque(e, 1, 8, 0, 0, 0), k.bloque(e, 1, p.alto, 0, L - 1, 0))
      const mango = k.unir(k.envolver(k.bloque(28, 1, 10, W / 2 - 14, L - 2, 0), k.cil(28, 10, W / 2, L + p.mango - 14)), k.envolver(k.bloque(16, 1, p.alto * 0.8, W / 2 - 8, L - 1, 0), k.bloque(16, 1, 10, W / 2 - 8, L + p.mango * 0.45, 0)))
      const n = Math.max(1, Math.floor((W - 2 * e - 4 - barra) / (r + barra))), x0 = (W - (n * (r + barra) - barra)) / 2
      // un travesaño a la mitad para que las barras no bailen
      const ranuras = Array.from({ length: 2 * n }, (_, i) => {
        const l = (L - 14 - 10 - 6) / 2
        return k.bloque(r, l, e + 2, x0 + (i >> 1) * (r + barra), 14 + (i % 2) * (l + 6), -1, Math.min(2, r / 2 - 0.5))
      })
      return k.restar(k.unir(k.bloque(W, L, e), lado, k.mover(lado, W - e, 0, 0), k.bloque(W, e, p.alto, 0, L - e, 0), mango), ...ranuras, k.barreno(8, 10, W / 2, L + p.mango - 14))
    },
  },
  {
    id: "marco-huella",
    nombre: "Marco para la huella con nombre",
    texto: "Marco para guardar la huella de tu mascota: rellénalo de masa para modelar que seque al aire, marca la patita y cuélgalo. Límpiale la pata al terminar.",
    categoria: "mascotas",
    conNombre: true,
    claves: "huella patita recuerdo marco perro gato mascota paw print keepsake arcilla nombre",
    params: [
      { k: "diametro", nombre: "Diámetro de la huella", def: 85, min: 50, max: 150 },
      { k: "hondo", nombre: "Fondo para la masa", def: 8, min: 5, max: 15 },
      { k: "orilla", nombre: "Ancho de la orilla", def: 9, min: 5, max: 20 },
      { k: "franja", nombre: "Alto de la franja del nombre", def: 26, min: 14, max: 45 },
    ],
    construir: (p, k) => {
      const D = p.diametro, W = D + 2 * p.orilla, arriba = 15, L = p.franja + D + arriba, h = p.hondo + 2, cy = p.franja + D / 2
      // el hueco abre un poco hacia abajo para que la masa seca no se salga
      const hueco = k.unir(k.cono(D + 1.6, D, 3, W / 2, cy, 2), k.cil(D, h, W / 2, cy, 4.9))
      const l = k.letras(W - 14, p.franja * 0.62, 1.5)
      return k.pegarNombre(k.restar(k.bloque(W, L, h, 0, 0, 0, 8), hueco, k.barreno(5, h, W / 2, L - 7)), l && k.mover(l, W / 2, p.franja / 2, h - 0.5))
    },
  },
  {
    id: "casita-hamster",
    nombre: "Casita para hámster con nombre",
    texto: "Casita sin piso, para levantarla y limpiar, con techo a dos aguas y respiraderos. Puerta de 7 cm para hámster sirio y de 5 cm para enano. Es escondite dentro de su jaula, no una jaula; sácala si la roe.",
    categoria: "mascotas",
    conNombre: true,
    claves: "casa casita hamster jerbo raton roedor escondite mascota hideout nombre",
    params: [
      { k: "ancho", nombre: "Ancho", def: 160, min: 130, max: 220 },
      { k: "fondo", nombre: "Fondo", def: 140, min: 100, max: 220 },
      { k: "muro", nombre: "Alto mínimo de las paredes", def: 55, min: 40, max: 110 },
      { k: "puerta", nombre: "Puerta", def: 70, min: 40, max: 90 },
      { k: "pared", nombre: "Pared", def: 3, min: 2, max: 5, paso: 0.2 },
    ],
    construir: (p, k) => {
      const W = p.ancho, F = p.fondo, w = p.pared, d = p.puerta, letra = 15, techoLetra = d + 7 + letra
      // techo a 45° (sin soportes). Las paredes suben si hace falta para que quepan la puerta y el nombre
      const h = Math.max(p.muro, 1.207 * d + 15 - W / 2, techoLetra - (W - 66) / 2)
      const cuerpo = (g: number, abajo: number, largo: number, y: number) => {
        const s = g * Math.SQRT2
        const perfil: [number, number][] = [[g, abajo], [W - g, abajo], [W - g, h + g - s], [W / 2, h + W / 2 - s], [g, h + g - s]]
        return k.mover(k.girar(k.extruir(perfil, largo), 90, 0, 0), 0, y + largo, 0)
      }
      const enY = (dia: number, largo: number, x: number, y: number, z: number) => k.mover(k.girar(k.cil(dia, largo), -90, 0, 0), x, y, z)
      const enX = (dia: number, y: number, z: number) => k.mover(k.girar(k.cil(dia, W + 4), 0, 90, 0), -2, y, z)
      const casa = k.restar(
        cuerpo(0, 0, F, 0),
        cuerpo(w, -1, F - 2 * w, w),
        k.unir(enY(d, w + 4, W / 2, -2, d / 2), k.bloque(d, w + 4, d / 2 + 1, W / 2 - d / 2, -2, -1)),
        ...[0.25, 0.5, 0.75].map((f) => enX(11, F * f, h * 0.65)),
        enY(14, w + 4, W / 2, F - w - 2, h + W / 4)
      )
      const l = k.letras(W - 2 * (techoLetra - h) - 14, letra, 1.4)
      return k.pegarNombre(casa, l && k.mover(k.girar(l, 90, 0, 0), W / 2, 0.5, d + 7 + letra / 2))
    },
  },
  {
    id: "protector-cable-mascota",
    nombre: "Protector de cable contra mordidas",
    texto: "Canal donde el cable entra a presión. Pégalo con cinta doble cara y la abertura contra la pared o el piso, para que a tu gato, conejo o cachorro le cueste alcanzarlo. Es una ayuda: desconecta lo que no uses y cambia el cable si ya está mordido.",
    categoria: "mascotas",
    claves: "protector cable mordidas gato conejo perro cachorro mascota cable cover chew",
    params: [
      { k: "cable", nombre: "Diámetro del cable", def: 6, min: 3, max: 15, paso: 0.5 },
      { k: "largo", nombre: "Largo del tramo", def: 150, min: 40, max: 250 },
      { k: "pared", nombre: "Pared", def: 3, min: 2, max: 6, paso: 0.5 },
    ],
    construir: (p, k) => {
      const d = p.cable + 0.6, entra = p.cable * 0.85, w = p.pared, a = d + 2 * w, z = w + d / 2, alto = z + d * 0.45 + 1
      const canal = k.mover(k.girar(k.cil(d, p.largo + 2), 0, 90, 0), -1, a / 2, z)
      // la entrada mide 85 % del cable: entra empujando y no se sale sola
      return k.restar(k.bloque(p.largo, a, alto, 0, 0, 0, Math.min(3, a / 3)), canal, k.bloque(p.largo + 2, entra, a, -1, (a - entra) / 2, z))
    },
  },
]

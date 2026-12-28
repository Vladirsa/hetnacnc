import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { DISENOS_2D, FAMILIAS } from "../lib/generador/disenos2d/catalogo"
import { cargarFicha } from "../lib/generador/disenos2d/cargar"
import { ESTUDIOS, HERRAMIENTAS_DISENO, MODULOS_2D } from "../lib/hetna/disenar"
import { SECCIONES } from "../lib/hetna/disenar-catalogo"
import { EN, REGLAS } from "./diccionario"
import { EN as EN_SRV, REGLAS as REGLAS_SRV } from "./diccionario-servidor"
import { EN_DISENOS2D } from "./en-disenos2d"
import { EN_DISENOS2D_AVISOS } from "./en-disenos2d-avisos"
import { A_PRESION } from "../lib/generador/disenos2d/escritorio"
import { ORILLA } from "../lib/generador/disenos2d/llaveros"
import { PARED as PARED_MEDALLERO } from "../lib/generador/disenos2d/premios"
import { traducirTexto } from "./traducir"

// Se escriben igual en los dos idiomas: estados, medidas, siglas y estas palabras
const AQUI = __dirname
const IGUALES = new Set(["WhatsApp", "QR", "Rectangular", "Hexagonal", "Octagonal", "Jazz", "Kalimba", "Agave", "Cactus", "Tangram", "Material", "Base", "Panel", "Exterior", "Total"])
const igual = (x: string) => IGUALES.has(x) || !/[a-záéíóúñ]{3}/i.test(x)
const falta = (x: string[]) => [...new Set(x)].filter((y) => y.trim() && !igual(y) && traducirTexto(y, EN, REGLAS) === null)

test("diseños 2D: catálogo, opciones y páginas en inglés", async () => {
  const x = FAMILIAS.flatMap((f) => [f.nombre, f.texto]), srv: string[] = []
  for (const d of DISENOS_2D) {
    const f = await cargarFicha(d)
    x.push(d.nombre, d.texto, ...f.letras.map((l) => l.etiqueta))
    for (const s of f.secciones) {
      x.push(s.titulo, typeof s.nota === "string" ? s.nota : "")
      for (const c of s.campos) x.push(c.etiqueta ?? "", ...(c.tipo === "opciones" && c.clave !== "estado" ? c.opciones.map((o) => o.nombre) : []))
    }
    srv.push(`${d.nombre}: DXF y SVG gratis a tu medida`, `${d.texto} Ponle tu texto y tus medidas y descarga gratis el DXF, SVG o PDF para cortar.`)
  }
  for (const a of ["src/components/hetna/disenar/CatalogoDisenos2D.tsx", "src/components/hetna/generador/GeneradorDiseno2D.tsx", "src/app/[locale]/(estudio)/disenar/disenos-2d/page.tsx", "src/app/[locale]/(estudio)/disenar/disenos-2d/[diseno]/page.tsx"])
    for (const m of readFileSync(`${AQUI}/../../${a}`, "utf8").matchAll(/<TS?>([^<{]+)<|\bt\("([^"]+)"/g)) srv.push(m[1] ?? m[2])
  const h = HERRAMIENTAS_DISENO.find((y) => y.slug === "disenos-2d")!
  x.push("Abriendo el diseño…", "No se pudo abrir el diseño. Revisa tu conexión y vuelve a cargar la página.")
  srv.push(h.nombre, h.texto, h.titulo, h.descripcion, h.meta!)
  x.push(...ESTUDIOS["2d"].herramientas.map((y) => y.corto), ...MODULOS_2D.map((m) => m.nombre))
  const sec = SECCIONES.find((y) => y.id === "disenos-2d")!
  x.push(sec.titulo, sec.subtitulo, sec.ver!.texto, ...sec.tarjetas.flatMap((c) => [c.nombre, c.texto]))
  expect(sec.ver!.texto).toBe(`Ver los ${DISENOS_2D.length}`)
  for (const c of sec.tarjetas) expect(DISENOS_2D.some((d) => c.href.endsWith(`/${d.id}`))).toBe(true)
  expect(falta(x)).toEqual([])
  const en = srv.map((y) => traducirTexto(y, EN_SRV, REGLAS_SRV))
  expect(srv.filter((_, i) => en[i] === null)).toEqual([])
  // que la regla no deje medio texto en español
  expect(en.filter((y) => /\b(para|tus?|con|medidas|gratis|todos|los|las|del)\b/i.test(y!))).toEqual([])
})

test("diseños 2D: nombres de pieza, avisos y datos en inglés", () => {
  const D = `${AQUI}/../lib/generador/disenos2d/`, x: string[] = []
  for (const a of ["negocios", "senales", "herreria", "industria", "taller", "mascotas", "escuela", "bodas", "hogar", "recuerdo", "luz", "cruzSombra", "sombras", "premios", "escritorio", "religiosos", "llaveros", "casaRegalos", "muebles", "juegosMusica", "parches", "auto", "jardin", "papel", "comunes", "kit", "identificacion", "familiaRegalos", "escuelaDeportes", "tocador"]) {
    const s = readFileSync(`${D}${a}.ts`, "utf8")
    for (const re of [/noSale\("([^"]+)"/g, /avisa\("([^"]+)"/g, /nombre: "([^"]+)"/g, /marca\("([^"]+)"/g, /marca\([a-z]+ \? `[^`]*` : "([^"]+)"/g, /opcional\("([^"]+)"/g, /\[\["([A-ZÁÉÍÓÚ][^"]+)", (?:`|String|r1)/g, /, \["([A-ZÁÉÍÓÚ][^"]+)", (?:`|String)/g]) for (const m of s.matchAll(re)) x.push(m[1])
    for (const m of s.matchAll(/avisos: (?:\[|[^[]{0,60}\? \[)(.*)/g)) for (const q of m[1].split("datos:")[0].matchAll(/"([^"]{12,})"/g)) x.push(q[1])
  }
  // con números: una muestra de cada frase
  x.push(PARED_MEDALLERO, A_PRESION, ORILLA, "Llavero: Sofía", "Cruz: Mateo", "Frente de charola 2", "Agujero para la argolla: de 2 a 10 mm.", "Lo que sale el gancho: de 14 a 60 mm.", "Cuántos pares: de 1 a 200.", "equipo de hasta 13 mm de grueso", "El nombre «Sofía»: a ese tamaño tu máquina no lo puede cortar y se quitó. Haz la pieza más grande, o ponlo con vinil.", "La frase que cruza las dos mitades sólo sale en máquinas que graban.", "La frase de abajo no cabe a ese tamaño: haz el par más grande.", "Medalla: 21K", "Tapa: Ana", "Pared 12", "El nombre queda muy delgado para tu máquina: hazlo más grande.", "El dibujo queda muy delgado para tu máquina: hazlo más grande.", "La cruz tapa parte de la figura: sube la sombra a 130 %.", "El plato de la vela tapa parte de la sombra: baja la luz, o usa una vela más angosta o con el foco más alto.", "La vela no cabe: los brazos deben medir al menos 77 mm de ancho.", "Sube la luz a 136 mm o más, para que quepa la base de la vela.", "Sube la luz a 34 mm o más: con tan poca altura la sombra sale muy grande.", "Lado 2", "Peón claro 8", "Ficha oscura 12", "Árbol 2", "Tapa: Ana", "Medalla: Primer lugar", "Ficha: caballo 4", "Pieza: A", "Medio gajo 2", "La leva aprieta 8 mm en media vuelta: fija su tornillo sin apretarla contra la mesa para que gire.", "La fresa de 6.4 mm no entra en algunas ranuras o huecos de: Frente, Lado. Usa una fresa más delgada.", "3 de 983 mm", "Bolsa 2 derecha", "Bolsa 1", "4 bolsas", "5 pares", "12.5 kg en acero", "Catarina 40 de 17", "Ficha 3-4", "Tabla 2", "Cruz XIV", "Estación III", "Vidrio 7", "Rumbo O", "Rumbo W", "Número 7", "42% de luz y aire", "hasta 120.5 mm de ancho", "La caja creció a 600 × 420 mm para que quepan las bocinas.", "Adorno: a ese tamaño tu máquina no lo puede cortar y se quitó. Haz la pieza más grande, o ponlo con vinil.", "Los radios van de 1.6 a 50 mm con ese largo.", "No les cabe el nombre: Colima, Morelos.", "La tierra mojada pesa: llena serían unos 48 kg.")
  expect(falta(x)).toEqual([])
})

test("diseños 2D: el inglés no trae restos de español", () => {
  const malo = Object.values({ ...EN_DISENOS2D, ...EN_DISENOS2D_AVISOS }).filter((y) => /[¿¡ñ]|\b(que|para|con|sin|tu|los|las|del)\b/.test(y))
  expect(malo).toEqual([])
})

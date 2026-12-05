// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/modelos3d/fuentes.test.ts`
// Las respuestas son reales (Sketchfab y Poly Haven, 1 dic 2026), recortadas, más casos maliciosos
// (dominios ajenos, ligas javascript:) para probar que no se pintan.
import assert from "node:assert/strict"
import { test } from "node:test"

import { claveIngles, conPalabra, enIngles, licenciaComercial, quitarFueraDeTema, leerPolyHaven, leerSketchfab, ligasExternas, limpiarConsulta, mezclar } from "./fuentes"

const SKETCHFAB = {
  results: [
    {
      uid: "93d72156cca445448755bc8853bd5b64",
      name: "15 - Engrane Diente Exterior",
      viewerUrl: "https://sketchfab.com/3d-models/none-93d72156cca445448755bc8853bd5b64",
      isDownloadable: true,
      thumbnails: { images: [{ width: 256, height: 144, url: "https://media.sketchfab.com/models/93d72156cca445448755bc8853bd5b64/thumbnails/f471cf5ed41640bc8e8a238b4ffcbd3e/79c4cf5d0ac64dc0919a5ae2941e172a.jpeg" }] },
      user: { username: "gerardo.huerta", displayName: "Ing. Gerardo Huerta Bringas" },
      license: { uid: "322a749bcfa841b29dff1e8a1bb74b0b", label: "CC Attribution" },
    },
    {
      uid: "chibi",
      name: "Chibi Gear Solid",
      viewerUrl: "https://sketchfab.com/3d-models/chibi",
      isDownloadable: true,
      thumbnails: { images: [{ width: 256, url: "https://evil.example.com/x.jpg" }] },
      user: { username: "alguien" },
      license: { label: "CC Attribution-NonCommercial-NoDerivs" },
    },
    { uid: "malo", name: "Liga rara", viewerUrl: "javascript:alert(1)", isDownloadable: true },
  ],
}

const POLY = {
  ArmChair_01: { name: "Arm Chair 01", categories: ["furniture", "seating"], tags: ["gothic", "vintage", "chair", "furniture"], authors: { "Kirill Sannikov": "All" }, download_count: 33420, thumbnail_url: "https://cdn.polyhaven.com/asset_img/thumbs/ArmChair_01.png?width=256&height=256&format=webp&v=abbc4732" },
  BarberShopChair_01: { name: "Barber Shop Chair 01", categories: ["furniture", "seating"], tags: ["chair", "vintage", "barber"], authors: { "Fernando Quinn": "All" }, download_count: 20718, thumbnail_url: "https://cdn.polyhaven.com/asset_img/thumbs/BarberShopChair_01.png?width=256&height=256&format=webp&v=5ed6c0ec" },
  modified_thermos: { name: "Thermos", categories: ["props"], tags: ["survival gear", "bottle"], authors: { X: "All" } },
}

test("Sketchfab: lee título, autor, licencia y miniatura; descarta ligas e imágenes de otros dominios", () => {
  const m = leerSketchfab(SKETCHFAB)
  assert.equal(m.length, 2)
  assert.equal(m[0].titulo, "15 - Engrane Diente Exterior")
  assert.equal(m[0].autor, "Ing. Gerardo Huerta Bringas")
  assert.equal(m[0].licencia, "CC Attribution")
  assert.equal(m[0].comercial, true)
  assert.match(m[0].miniatura!, /^https:\/\/media\.sketchfab\.com\//)
  assert.equal(m[1].comercial, false) // NonCommercial
  assert.equal(m[1].miniatura, null) // imagen fuera de media.sketchfab.com
  assert.deepEqual(leerSketchfab({ nada: 1 }), [])
  // una miniatura vacía no tira los demás resultados
  assert.equal(leerSketchfab({ results: [{ ...SKETCHFAB.results[0], thumbnails: { images: [null, { width: 256, url: SKETCHFAB.results[0].thumbnails!.images[0].url }] } }] }).length, 1)
})

test("Poly Haven: filtra por nombre y etiquetas, CC0 y página pública", () => {
  const m = leerPolyHaven(POLY, ["silla", "chair"])
  assert.deepEqual(m.map((x) => x.id), ["ph:ArmChair_01", "ph:BarberShopChair_01"])
  assert.equal(m[0].url, "https://polyhaven.com/a/ArmChair_01")
  assert.equal(m[0].licencia, "CC0")
  assert.equal(m[0].comercial, true)
  assert.equal(leerPolyHaven(POLY, ["engrane"]).length, 0)
})

test("licencias que permiten uso comercial", () => {
  assert.equal(licenciaComercial("CC Attribution"), true)
  assert.equal(licenciaComercial("CC0 Public Domain"), true)
  assert.equal(licenciaComercial("CC Attribution-ShareAlike"), true)
  assert.equal(licenciaComercial("CC Attribution-NonCommercial"), false)
  assert.equal(licenciaComercial("CC Attribution-NoDerivs"), true) // imprimirlo tal cual no es modificarlo
  assert.equal(licenciaComercial("CC Attribution-NonCommercial-NoDerivs"), false)
  assert.equal(licenciaComercial("Standard"), false)
})

test("consulta limpia, traducción y ligas a otros sitios", () => {
  assert.equal(limpiarConsulta("  <script>Engrane</script>  "), "script engrane script")
  assert.equal(limpiarConsulta("x".repeat(100)).length, 60)
  assert.equal(enIngles("engrane"), "mechanical gear")
  assert.equal(enIngles("soporte celular"), "phone stand")
  assert.equal(enIngles("Lámpara"), "lamp")
  assert.equal(enIngles("dragon"), null)
  assert.equal(enIngles("benchy"), null)
  assert.ok(ligasExternas("maceta grande").every((l) => l.url.startsWith("https://")))
  assert.match(ligasExternas("maceta grande")[0].url, /q=maceta%20grande/)
})

test("mezclar alterna fuentes y no repite", () => {
  const a = leerSketchfab(SKETCHFAB)
  const b = leerPolyHaven(POLY, ["chair"])
  const m = mezclar([a, b, a])
  assert.deepEqual(m.map((x) => x.fuente), ["Sketchfab", "Poly Haven", "Sketchfab", "Poly Haven"])
})

test("quita armas y equipo táctico, salvo que se busquen", () => {
  const base = leerSketchfab(SKETCHFAB)[0]
  const m = ["15 - Engrane", "Soldier Full Tactical Gear", "AWP", "Mauser C96", "Hypoid Gear", "Glue Gun Holder", "Toy soldier", "Gun"].map((titulo, i) => ({ ...base, id: String(i), titulo }))
  assert.deepEqual(quitarFueraDeTema(m, ["engrane", "mechanical gear"]).map((x) => x.titulo), ["15 - Engrane", "Hypoid Gear", "Glue Gun Holder", "Toy soldier"])
  assert.equal(quitarFueraDeTema(m, ["rifle"]).length, 8)
  assert.equal(quitarFueraDeTema(m, ["pistola de juguete"]).length, 8)
  // "desarmador" no es una búsqueda de armas
  assert.equal(quitarFueraDeTema(m, ["desarmador"]).length, 4)
})

test("de la búsqueda en español sólo quedan los que traen la palabra completa", () => {
  const base = leerSketchfab(SKETCHFAB)[0]
  const m = ["15 - Engrane Diente Exterior", "Engraved Sword", "Engranes rectos", "1911A1 Engraved", "Mechanical Howitzer"].map((titulo, i) => ({ ...base, id: String(i), titulo }))
  assert.deepEqual(conPalabra(m, "engrane").map((x) => x.titulo), ["15 - Engrane Diente Exterior", "Engranes rectos"])
  assert.deepEqual(quitarFueraDeTema(m, ["engrane", "mechanical gear"]).map((x) => x.titulo), ["15 - Engrane Diente Exterior", "Engraved Sword", "Engranes rectos"])
})

test("conPalabra: varias palabras, acentos, relleno y entradas raras", () => {
  const base = leerSketchfab(SKETCHFAB)[0]
  const m = ["Soporte para Celular", "Piñón 20T", "Macetas", "Lámpara", "Titanic 1911", "Engraved"].map((titulo, i) => ({ ...base, id: String(i), titulo }))
  const t = (q: string) => conPalabra(m, q).map((x) => x.titulo)
  assert.deepEqual(t("soporte para celular"), ["Soporte para Celular"]) // "para" no cuenta
  assert.deepEqual(t("soporte celular grande"), []) // con varias palabras se exigen todas
  assert.deepEqual(t("piñón"), ["Piñón 20T"])
  assert.deepEqual(t("macetas"), ["Macetas"])
  assert.deepEqual(t("maceta grande"), []) // en español se exigen todas
  assert.deepEqual(t("engrane."), []) // el punto del final no rompe la búsqueda
  assert.equal(t("ab").length, m.length) // sin palabras de 3 letras: no filtra
  assert.doesNotThrow(() => conPalabra(m, "(( [a] *"))
  assert.doesNotThrow(() => conPalabra(m, "soporte t-rex"))
})

test("armas: los términos nuevos se pueden buscar a propósito; los modelos históricos se quedan", () => {
  const base = leerSketchfab(SKETCHFAB)[0]
  const m = ["Colt Revolver", "Glock 19", "Titanic 1911", "Colt 1911A1"].map((titulo, i) => ({ ...base, id: String(i), titulo }))
  assert.deepEqual(quitarFueraDeTema(m, ["barco"]).map((x) => x.titulo), ["Titanic 1911"])
  assert.equal(quitarFueraDeTema(m, ["revolver"]).length, 4)
  assert.equal(quitarFueraDeTema(m, ["cañón"]).length, 4)
})

test("en inglés: todas las palabras de la clave", () => {
  const base = leerSketchfab(SKETCHFAB)[0]
  const m = ["Phone Stand V1.0", "Korean Public Payphone 01", "Katana Stand 01", "Classic Nightstand 01", "Monster Phone Stand", "Gear Column", "Vintage Pocket Watch", "Gears"].map((titulo, i) => ({ ...base, id: String(i), titulo }))
  assert.deepEqual(conPalabra(m, claveIngles("phone stand")).map((x) => x.titulo), ["Phone Stand V1.0", "Monster Phone Stand"])
  assert.deepEqual(conPalabra(m, claveIngles("mechanical gear", "engrane")).map((x) => x.titulo), ["Gear Column", "Gears"])
  // sólo cuentan las palabras traducidas: "maceta grande" → "planter grande" exige "planter"
  assert.equal(claveIngles("planter grande", "maceta grande"), "planter")
})

test("traducción: nombres del prototipo y puntos en las orillas", () => {
  assert.equal(enIngles("constructor"), null)
  assert.equal(enIngles("soporte celular."), "phone stand")
  assert.equal(claveIngles("stand constructor", "soporte constructor"), "stand")
})

test("Poly Haven: palabra completa en el nombre", () => {
  const poly = {
    KoreanPublicPayphone_01: { name: "Korean Public Payphone 01", tags: ["telephone"], categories: ["props"] },
    PhoneStand_01: { name: "Phone Stand 01", tags: [], categories: [] },
    OfficeChairs_01: { name: "Office Chairs", tags: [], categories: [] },
  }
  assert.deepEqual(leerPolyHaven(poly, ["phone"]).map((x) => x.titulo), ["Phone Stand 01"])
  assert.deepEqual(leerPolyHaven(poly, ["silla", "chair"]).map((x) => x.titulo), ["Office Chairs"]) // plural
})

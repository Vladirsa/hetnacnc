// Que el asistente de /us/cotizar no salga a medias en español, y que lo que
// recibe el taller siga en español.
import { expect, test } from "bun:test"
import { readFileSync } from "fs"
import { join } from "path"

import * as A from "@/lib/cotizador/asistente"
import { parametrosTaller } from "@/lib/cotizador/parametros-taller"
import { PARTES } from "@/lib/cotizador/partes-proyecto"

import { EN as EN_SERVIDOR, REGLAS as REGLAS_SERVIDOR } from "./diccionario-servidor"
import { EN, REGLAS } from "./diccionario" // el del navegador: el asistente es de cliente
import { crearT } from "./traducir"

const t = crearT(EN, REGLAS)
const ESPANOL = /[áéíóúñ¿¡]|\b(de|del|la|el|los|las|con|para|y|que|tu|se|una?|taller|hojas?|piezas?|medidas|grueso|delgado|medio|firme|ligera|resistente|madera|acero|calibre|placa|recomendado|mueble|menos|Paso)\b/i
const enEspanol = (xs: Iterable<string>) => [...new Set(xs)].filter((x) => x && ESPANOL.test(t(x))).map((x) => `${x} => ${t(x)}`)

const base = A.RESPUESTAS_INICIALES
/** Todas las combinaciones de respuestas que cambian lo que se muestra */
function* respuestas(): Generator<A.Respuestas> {
  for (const { clave: que } of A.OPCIONES_QUE)
    for (const { clave: forma } of A.OPCIONES_FORMA)
      for (const { clave: lugar } of A.OPCIONES_LUGAR)
        for (const material of A.materialesPara(que, forma)) {
          const r = { ...base, que, forma, lugar, material }
          const m = A.materialFinal(r)
          for (const grosor of ["no_se", ...(m ? A.grososPara(m).map((g) => g.clave) : [])]) yield { ...r, grosor, tamano: "mediano" }
        }
}

test("opciones, materiales y grosores del asistente en inglés", () => {
  const xs: string[] = []
  for (const l of [A.OPCIONES_QUE, A.OPCIONES_FORMA, A.OPCIONES_LUGAR, A.OPCIONES_TAMANO])
    for (const o of l as { titulo: string; texto: string; cm?: number[] }[]) xs.push(o.titulo, o.cm ? `${o.texto} (${o.cm[0]} × ${o.cm[1]} cm)` : o.texto)
  for (const m of Object.keys(A.NOMBRE_MATERIAL) as A.Material[]) {
    xs.push(A.NOMBRE_MATERIAL[m], A.TEXTO_MATERIAL[m])
    for (const g of A.grososPara(m)) xs.push(g.titulo, g.texto, `${g.texto} · Lo más común para lo tuyo`, `Usamos ${g.titulo.toLowerCase()} y el taller lo confirma`)
  }
  expect(enEspanol(xs)).toEqual([])
})

test("resumen, máquina y datos técnicos en inglés", () => {
  const xs = new Set<string>()
  for (const r of respuestas()) {
    for (const s of [r, { ...r, servicioPagina: "Corte plasma" }]) {
      const p = A.procesoDe(s)
      xs.add(p.maquina).add(p.porque)
      for (const f of A.resumen(s)) xs.add(f.etiqueta).add(f.valor)
      const d = parametrosTaller(s, { tipo: "2d", corte_mm: 5200, perforaciones: 3 })
      if (d) for (const x of [d.maquina, ...d.filas.flatMap((f) => [f.etiqueta, f.valor])]) xs.add(x)
    }
  }
  const mdf = { ...base, que: "letrero", forma: "recorte", lugar: "adentro", material: "mdf", grosor: "6" } as A.Respuestas
  for (const cantidad of [1, 2, 3, 7, 10, 50, 100])
    for (const [ancho, alto] of [["60", "120"], ["40", "60"], ["10", "10"], ["150", "300"]])
      for (const medidasArchivo of [false, true]) for (const f of A.resumen({ ...mdf, cantidad, tamano: "medidas", ancho, alto, medidasArchivo })) xs.add(f.valor)
  for (const f of A.resumen({ ...mdf, tamano: "no_se" })) xs.add(f.valor)
  expect(enEspanol(xs)).toEqual([])
})

test("todos los textos fijos del asistente y del formulario en inglés", () => {
  const leer = (f: string) => readFileSync(join(import.meta.dir, "../components/hetna", f), "utf8")
  const xs: string[] = []
  for (const f of ["cotizador/AsistenteCotizar.tsx", "cotizador/VistaMaterial.tsx", "taller/FormSolicitudTaller.tsx", "taller/LeerFotoIA.tsx", "taller/TalleresCerca.tsx", "AceptaTerminos.tsx"]) {
    const s = leer(f)
    const fijo = (x: string) => xs.push(x.replace(/\s+/g, " ").trim())
    for (const m of s.matchAll(/<T>([^<>{}]+)<\/T>/g)) fijo(m[1])
    for (const m of s.matchAll(/placeholder="([^"]+)"|<option[^>]*>([^<{]+)</g)) fijo(m[1] ?? m[2])
    for (const m of s.matchAll(/<T>\{([^<>]*?)\}<\/T>/g)) for (const c of m[1].matchAll(/"([^"]+)"/g)) fijo(c[1])
    for (const m of s.matchAll(/(?:\bt|setMensaje|avisar)\("([^"]+)"\)/g)) fijo(m[1])
  }
  const asistente = leer("cotizador/AsistenteCotizar.tsx")
  for (const bloque of asistente.matchAll(/const (?:TITULOS|AYUDA)[^=]*= \{([\s\S]*?)\n\}/g)) for (const c of bloque[1].matchAll(/: "([^"]+)"/g)) xs.push(c[1])
  xs.push("290 × 190 mm · 1.08 m de corte · 1 perforaciones", "Vista previa del plano", "rueda para acercar · arrastra para mover", "arrastra para girar · rueda para acercar")
  xs.push("Paso 2 de 8", "Ej. 60", "Hasta 5 archivos de 100 MB.", "2 de 5 archivos")
  for (const p of PARTES) for (const d of [{}, { cantoM: 3, herrajes: true, muebles: 1 }, { muebles: 2 }] as any[]) xs.push(p.nombre, p.dato(d), p.nota(d))
  expect(xs.length).toBeGreaterThan(200)
  expect(enEspanol(xs)).toEqual([])
  expect(t("Paso 2 de 8")).toBe("Step 2 of 8")
})

test("avisos de archivos en inglés, con el nombre del archivo intacto", () => {
  expect(t("«mi pieza.dxf» no se agregó: pesa más de 100 MB.")).toBe("“mi pieza.dxf” wasn't added: it's over 100 MB.")
  expect(t("«a.dwg»: no lo podemos medir aquí, pero va adjunto y el taller lo revisa.")).toBe("“a.dwg”: we can't measure it here, but it's attached and the shop will check it.")
})

test("al taller le sigue llegando en español", () => {
  const d = A.descripcionSolicitud({ ...base, que: "letrero", forma: "recorte", lugar: "afuera", material: "acero", grosor: "c14", tamano: "chico" })
  expect(d).toContain("Letrero, nombre o logo")
  expect(d).toContain("Acero al carbón Calibre 14 (1.9 mm)")
})

test("las tarjetas de trabajos abiertos salen en inglés", () => {
  const xs = ["Cierra hoy", "Cierra mañana", "4 días para cotizar", "Suministro", "El cliente ya eligió taller", "Ya no recibe propuestas", "Sin propuestas aún", "1 propuesta", "3 propuestas"]
  expect(xs.filter((x) => t(x) === x)).toEqual([])
  const servidor = crearT(EN_SERVIDOR, REGLAS_SERVIDOR)
  for (const n of ["1 trabajo", "3 trabajos"]) expect(servidor(`Hay ${n} esperando precio. Regístrate gratis y manda tu propuesta.`)).toContain("waiting for a price")
})

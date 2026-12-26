import { expect, test } from "bun:test"
import { MODELOS_COCINA } from "../lib/generador/modelos3dCocina"
import { MODELOS_DRON } from "../lib/generador/modelos3dDron"
import { MODELOS_LENTES } from "../lib/generador/modelos3dLentes"
import { MODELOS_MASCOTAS } from "../lib/generador/modelos3dMascotas"
import { MODELOS_PREMIOS } from "../lib/generador/modelos3dPremios"
import { CATEGORIAS, consejoImpresion } from "../lib/generador/modelos3d"
import { MODOS_DISENO, PATRONES } from "../lib/generador/fundas3d"
import { ESTUDIOS, MODULOS_3D, HERRAMIENTAS_DISENO } from "../lib/hetna/disenar"
import { GUIAS_3D, MUESTRAS_3D } from "../lib/hetna/guia-herramientas-3d"
import { EN, REGLAS } from "./diccionario"
import { EN as EN_SRV, REGLAS as REGLAS_SRV } from "./diccionario-servidor"
import { traducirTexto } from "./traducir"

test("fundas de celular, dron, lentes, cocina, mascotas y trofeos: nada se queda en español", () => {
  const x = [...CATEGORIAS, ...PATRONES].map((c) => c.nombre)
  for (const m of [...MODELOS_DRON, ...MODELOS_LENTES, ...MODELOS_COCINA, ...MODELOS_MASCOTAS, ...MODELOS_PREMIOS]) x.push(`${m.nombre}: modelo 3D a tu medida`, m.nombre, m.texto, consejoImpresion(m), ...m.params.map((p) => p.nombre))
  for (const m of MODOS_DISENO) x.push(m.nombre, m.nota)
  x.push("Nombre o texto", "Escríbelo aquí", "Trofeos y medalleros para imprimir en 3D", "Copas, trofeos de lugar, medalla que gira, medallero, caja y soporte. Escribe el nombre, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima.")
  x.push("Con todas las piezas acomodadas, el archivo mide 140 × 128 × 9 mm.", "Funda para POCO F6 Pro", "Funda compatible con iPhone 17", ...ESTUDIOS["3d"].herramientas.map((h) => h.corto), ...MODULOS_3D.map((m) => m.nombre))
  const srv: string[] = []
  for (const s of ["fundas-celular", "piezas-dron", "armazones-lentes", "utensilios-cocina", "mascotas-3d", "trofeos-3d"]) {
    const h = HERRAMIENTAS_DISENO.find((y) => y.slug === s)!, g = GUIAS_3D[s]
    srv.push(h.nombre, h.texto, h.titulo, h.descripcion, h.meta!)
    x.push(g.que, ...g.pasos, ...g.ejemplos.flatMap((e) => [e.titulo, e.texto]), MUESTRAS_3D[s].alt)
  }
  expect(x.filter((y) => traducirTexto(y, EN, REGLAS) === null)).toEqual([])
  expect(srv.filter((y) => traducirTexto(y, EN_SRV, REGLAS_SRV) === null)).toEqual([])
})

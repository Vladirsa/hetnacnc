// Carga masiva de máquinas desde la plantilla de Excel (lib/maquinas/excel.ts).
//
//   Plantilla vacía:   medusa exec ./src/scripts/importar-maquinas.ts plantilla /ruta/salida.xlsx
//   Revisar sin subir: medusa exec ./src/scripts/importar-maquinas.ts revisar archivo.xlsx
//   Subir:             medusa exec ./src/scripts/importar-maquinas.ts subir archivo.xlsx <handle-del-vendedor> [publicar]
//
// "subir" deja cada máquina en BORRADOR para revisarla en Admin → Productos, salvo que
// se agregue "publicar". Si el modelo ya existe, sólo agrega la oferta del vendedor.
import type { ExecArgs } from "@medusajs/framework/types"
import { readFileSync, writeFileSync } from "fs"

import { validarMaquina, validarOferta } from "../lib/maquinas/catalogo"
import { leerExcel, partirFila, plantillaExcel } from "../lib/maquinas/excel"
import { ErrorAltaMaquina, publicarMaquina } from "../lib/maquinas/publicar"

export default async function importarMaquinas({ container, args }: ExecArgs) {
  const [accion, archivo, vendedor, publicar] = args || []
  if (accion === "plantilla") {
    const salida = archivo || "plantilla-maquinas-hetna.xlsx"
    writeFileSync(salida, await plantillaExcel())
    console.log(`Plantilla guardada en ${salida}`)
    return
  }
  if (!archivo || !["revisar", "subir"].includes(accion)) {
    console.log("Uso: importar-maquinas.ts plantilla <salida.xlsx> | revisar <archivo.xlsx> | subir <archivo.xlsx> <vendedor> [publicar]")
    return
  }
  const filas = await leerExcel(readFileSync(archivo))
  console.log(`${filas.length} máquinas en el archivo`)
  let bien = 0
  for (const f of filas) {
    const p = partirFila(f)
    const etiqueta = `${f.hoja} fila ${f.fila} (${p.ficha.marca || "?"} ${p.ficha.modelo || "?"})`
    if (accion === "revisar") {
      const v = validarMaquina({ categoria: p.categoria, ficha: p.ficha, etiquetas: p.etiquetas, fotos: p.imagenes.length })
      const o = validarOferta(p.oferta)
      const probs = [...v.problemas, ...o.problemas, ...(Number(String(p.oferta.precio_mxn ?? "").replace(/[^\d.]/g, "")) > 0 ? [] : ["Falta: Precio en MXN"])]
      if (probs.length) console.log(`✘ ${etiqueta}\n    ${probs.join("\n    ")}`)
      else { bien++; console.log(`✔ ${etiqueta}`) }
      continue
    }
    if (!vendedor) { console.log("Falta el handle del vendedor"); return }
    try {
      const r = await publicarMaquina(container, { vendedor: { handle: vendedor }, ...p, publicar: publicar === "publicar" })
      bien++
      console.log(`✔ ${etiqueta} → ${r.creado ? "modelo nuevo" : "oferta en modelo existente"} /mx/maquinas/${r.categoria}/${r.handle}${r.publicado ? "" : " (borrador)"}`)
    } catch (e) {
      console.log(`✘ ${etiqueta}\n    ${e instanceof ErrorAltaMaquina ? e.problemas.join("\n    ") : (e as Error).message}`)
    }
  }
  console.log(`\n${bien} de ${filas.length} ${accion === "revisar" ? "listas para subir" : "subidas"}.`)
}

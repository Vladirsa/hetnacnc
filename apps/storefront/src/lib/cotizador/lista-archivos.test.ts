import { describe, expect, it } from "bun:test"

import { MAX_ARCHIVOS } from "@/lib/fabricacion/opciones"

import { agregarArchivos, esImagen, faltanPorAdjuntar, principalDe, type Adjunto } from "./lista-archivos"

let n = 0
const id = () => `a${++n}`
const archivo = (nombre: string, texto = "x") => new File([texto], nombre, { lastModified: 1 })

describe("archivos del cotizador", () => {
  it("el segundo archivo se agrega: no reemplaza al primero", () => {
    const uno = agregarArchivos([], [archivo("repisa.dxf")], id).lista
    const dos = agregarArchivos(uno, [archivo("shelf_brown.png")], id).lista
    expect(dos.map((a) => a.file.name)).toEqual(["repisa.dxf", "shelf_brown.png"])
  })
  it("acepta hasta el máximo y dice cuál no entró", () => {
    const r = agregarArchivos([], Array.from({ length: MAX_ARCHIVOS + 1 }, (_, i) => archivo(`p${i}.dxf`)), id)
    expect(r.lista).toHaveLength(MAX_ARCHIVOS)
    expect(r.aviso).toContain(`«p${MAX_ARCHIVOS}.dxf»`)
  })
  it("rechaza lo que el servidor no acepta y lo vacío, sin perder lo demás", () => {
    const r = agregarArchivos([], [archivo("virus.exe"), archivo("vacio.dxf", ""), archivo("bien.STEP")], id)
    expect(r.lista.map((a) => a.file.name)).toEqual(["bien.STEP"])
    expect(r.aviso).toContain("virus.exe")
    expect(r.aviso).toContain("vacio.dxf")
  })
  it("no repite el mismo archivo", () => {
    const f = archivo("a.dxf")
    expect(agregarArchivos(agregarArchivos([], [f], id).lista, [f], id).lista).toHaveLength(1)
  })
  it("después de recargar pide los que faltan, hasta que se vuelven a adjuntar", () => {
    const guardados = ["repisa.dxf", "foto.png"]
    expect(faltanPorAdjuntar(guardados, [])).toEqual(guardados)
    expect(faltanPorAdjuntar(guardados, agregarArchivos([], [archivo("repisa.dxf")], id).lista)).toEqual(["foto.png"])
    expect(faltanPorAdjuntar(undefined, [])).toEqual([])
  })
  it("las medidas salen del primer diseño que se pudo leer", () => {
    const xs = [{ id: "1", file: archivo("f.png") }, { id: "2", file: archivo("b.dxf"), geo: { largo: 5 } }] as unknown as Adjunto[]
    expect(principalDe(xs)?.id).toBe("2")
    expect(esImagen({ name: "x.HEIC" })).toBe(true)
    expect(esImagen({ name: "x.dxf" })).toBe(false)
  })
})

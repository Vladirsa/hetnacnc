// Huella de los archivos de un diseño, para avisar que ya está en la tienda ANTES
// de subirlo. Es la MISMA regla que packages/api/src/lib/origen-disenos.ts
// (juntarHuellas): si cambia una, cambia la otra.
import { leerZip } from "./zip-ligero"

const EXT_DISENO = /\.(dxf|svg|dwg|ai|eps|pdf|stl|step|stp|3mf|obj|crv|crv3d|nc|tap|gcode)$/i
const ACOMPANA = /licencia|license|leeme|l[eé]ame|readme|instruc/i

const sha = async (b: BufferSource) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("")
const baseDe = (n: string) => n.split("/").pop()!.replace(/\.[^.]+$/, "").trim().toLowerCase()

export async function huellasDeArchivos(archivos: File[]): Promise<string[]> {
  const lista: { nombre: string; sha: string }[] = []
  for (const a of archivos) {
    const dentro = /\.zip$/i.test(a.name)
      ? (await leerZip(a).catch(() => [])).filter((e) => EXT_DISENO.test(e.nombre) && !ACOMPANA.test(e.nombre.split("/").pop()!))
      : []
    try {
      if (!dentro.length) throw new Error("no es ZIP con diseños")
      const suyos: typeof lista = []
      for (const e of dentro) suyos.push({ nombre: e.nombre, sha: await sha(await e.datos()) })
      lista.push(...suyos)
    } catch {
      lista.push({ nombre: a.name, sha: await sha(await a.arrayBuffer()) })
    }
  }
  const shas = [...new Set(lista.map((x) => x.sha))].sort()
  if (new Set(lista.map((x) => baseDe(x.nombre))).size <= 1) return shas
  return [`p:${await sha(new TextEncoder().encode(shas.join(",")))}`]
}

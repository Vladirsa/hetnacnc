// Tipografías (Fontsource, licencia OFL) y opentype.js servidos desde HETNA.
// Antes las herramientas de letras (Letras 3D, Llaveros, Texturizador,
// Letreros) las bajaban directo de cdn.jsdelivr.net; si ese servidor tardaba o
// estaba bloqueado en la red del cliente, la vista previa se quedaba en
// "Cargando la tipografía…". Aquí se piden del lado del servidor y se guardan
// en caché un año (los archivos de una versión fija no cambian).
import { NextResponse } from "next/server"

const CDN = "https://cdn.jsdelivr.net/npm"
const UN_ANO = "public, max-age=31536000, immutable"

export async function GET(_req: Request, { params }: { params: Promise<{ archivo: string }> }) {
  const { archivo } = await params
  let url: string
  let tipo: string
  if (archivo === "opentype.js") {
    url = `${CDN}/opentype.js@1.3.4/dist/opentype.min.js`
    tipo = "text/javascript; charset=utf-8"
  } else {
    // <id>-<peso>.<woff|woff2>, p. ej. "bebas-neue-400.woff2"
    const m = /^([a-z0-9]+(?:-[a-z0-9]+)*)-([1-9]00)\.(woff2?)$/.exec(archivo)
    if (!m) return NextResponse.json({ mensaje: "Archivo no válido" }, { status: 400 })
    const [, id, peso, ext] = m
    url = `${CDN}/@fontsource/${id}@5.3.0/files/${id}-latin-${peso}-normal.${ext}`
    tipo = ext === "woff2" ? "font/woff2" : "font/woff"
  }
  try {
    const r = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 30 } })
    if (!r.ok) return NextResponse.json({ mensaje: "No encontrado" }, { status: r.status === 404 ? 404 : 502 })
    return new NextResponse(await r.arrayBuffer(), { headers: { "content-type": tipo, "cache-control": UN_ANO } })
  } catch {
    return NextResponse.json({ mensaje: "No se pudo obtener el archivo" }, { status: 502 })
  }
}

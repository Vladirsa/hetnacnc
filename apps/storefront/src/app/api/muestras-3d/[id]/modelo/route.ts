// El GLB de una muestra de "Imagen a 3D" para el visor de la página de venta.
// Sólo modelos de las cuentas de HETNA (los que da /store/hetna-muestras-3d);
// se baja del lado del servidor para que el navegador no necesite permiso de
// CORS hacia Backblaze ni vea el enlace firmado.
import { NextResponse } from "next/server"

import { muestras } from "@/lib/escaneos/muestras"

const MAX = 60 * 1024 * 1024

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^esc3d_[A-Za-z0-9]+$/.test(id)) return NextResponse.json({ mensaje: "Muestra inválida" }, { status: 400 })
  const m = (await muestras()).find((x) => x.id === id)
  if (!m?.glb) return NextResponse.json({ mensaje: "Esta muestra no tiene modelo 3D" }, { status: 404 })

  const archivo = await fetch(m.glb, { cache: "no-store" })
  if (!archivo.ok || !archivo.body) return NextResponse.json({ mensaje: "No se pudo leer el modelo" }, { status: 502 })
  const largo = Number(archivo.headers.get("content-length") || 0)
  if (largo > MAX) return NextResponse.json({ mensaje: "El modelo es demasiado grande para la vista 3D" }, { status: 413 })

  return new NextResponse(archivo.body, {
    headers: {
      "content-type": "model/gltf-binary",
      "cache-control": "public, max-age=3600",
      ...(largo ? { "content-length": String(largo) } : {}),
    },
  })
}

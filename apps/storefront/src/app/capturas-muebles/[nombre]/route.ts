// Las capturas de /mx/muebles-para-carpinteros (/capturas-muebles/cocina.webp). Van guardadas como
// texto en lib/muebles/capturas porque la vía con la que se sube el código no acepta imágenes.
import { cocina } from "@/lib/muebles/capturas/cocina"
import { hojas } from "@/lib/muebles/capturas/hojas"
import { lista } from "@/lib/muebles/capturas/lista"
import { presupuesto } from "@/lib/muebles/capturas/presupuesto"

const CAPTURAS: Record<string, string> = { cocina, hojas, lista, presupuesto }

export async function GET(_: Request, { params }: { params: Promise<{ nombre: string }> }) {
  const { nombre } = await params
  const clave = nombre.replace(/\.webp$/, "")
  if (!Object.hasOwn(CAPTURAS, clave)) return new Response("No existe", { status: 404 })
  return new Response(Buffer.from(CAPTURAS[clave], "base64"), { headers: { "content-type": "image/webp", "cache-control": "public, max-age=604800" } })
}

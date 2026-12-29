// /mx/maquinas/<tipo>/en/<ciudad> — "Router CNC en Guadalajara": máquinas de ese tipo con
// algún vendedor que envía desde esa ciudad o su estado. Se indexa sólo con MIN_INDEXAR o más.
import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"
import { noExiste } from "@/lib/helpers/no-existe"

import { ListadoLanding } from "@/components/hetna/maquinas/ListadoLanding"
import { MIN_INDEXAR, categoriaMaquinas } from "@/lib/maquinas/datos"
import { CIUDADES } from "@/lib/seo/guias"

export const revalidate = 600
type Props = { params: Promise<{ locale: string; categoria: string; ciudad: string }> }

// Alias de la ciudad para buscar en "Ciudad desde donde se envía" (sin los genéricos como "mexico")
const aliasDe = (c: (typeof CIUDADES)[number]) => [...new Set([c.nombre, c.estado, ...c.alias])].map((a) => a.toLowerCase()).filter((a) => a.length >= 4 && a !== "mexico")

async function cargar(p: Awaited<Props["params"]>) {
  const c = CIUDADES.find((x) => x.slug === p.ciudad)
  if (!c) return null
  const d = await categoriaMaquinas(p.categoria, { en: aliasDe(c).join("|") })
  if (!d) return null
  return { c, d }
}

async function generateMetadataEs({ params }: Props): Promise<Metadata> {
  const p = await params
  const x = await cargar(p)
  if (!x) return {}
  const lugar = x.c.nombre.includes(x.c.estado) ? x.c.nombre : `${x.c.nombre}, ${x.c.estado}`
  return {
    title: `${x.d.categoria.singular || x.d.categoria.nombre} en ${lugar}: precios y vendedores`,
    description: `${x.d.categoria.nombre} con envío desde ${lugar}: compara ficha técnica, precio, entrega, garantía e instalación de distribuidores y fabricantes. Compra protegido o pide cotización.`,
    alternates: { canonical: `https://hetnacnc.com/mx/maquinas/${p.categoria}/en/${p.ciudad}` },
    robots: x.d.maquinas.length >= MIN_INDEXAR ? { index: true, follow: true } : { index: false, follow: true },
  }
}
export async function generateMetadata(props: Props) {
  return metaEnIdioma(await generateMetadataEs(props))
}

export default async function MaquinasEnCiudad({ params }: Props) {
  const p = await params
  const x = await cargar(p)
  if (!x) noExiste()
  const lugar = x.c.nombre.includes(x.c.estado) ? x.c.nombre : `${x.c.nombre}, ${x.c.estado}`
  return (
    <ListadoLanding
      categoria={x.d.categoria}
      titulo={`${x.d.categoria.singular || x.d.categoria.nombre} en ${lugar}`}
      intro={`${x.d.categoria.nombre} de vendedores que envían desde ${lugar}: entrega más rápida y, muchas veces, instalación y soporte en tu ciudad. Compara y pide cotización a varios.`}
      maquinas={x.d.maquinas}
      ruta={`/maquinas/${p.categoria}/en/${p.ciudad}`}
      otras={CIUDADES.filter((o) => o.slug !== x.c.slug).map((o) => ({ texto: `En ${o.nombre}`, href: `/maquinas/${p.categoria}/en/${o.slug}` }))}
    />
  )
}

// /mx/maquinas/<tipo>/para/<etiqueta> — "Láser CO2 para regalos personalizados", "Router CNC
// para MDF": las máquinas de ese tipo con esa etiqueta. Se indexa sólo con MIN_INDEXAR o más.
import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"
import { noExiste } from "@/lib/helpers/no-existe"

import { ListadoLanding } from "@/components/hetna/maquinas/ListadoLanding"
import { MIN_INDEXAR, categoriaMaquinas, esquemaMaquinas, slugEtiqueta } from "@/lib/maquinas/datos"

export const revalidate = 600
type Props = { params: Promise<{ locale: string; categoria: string; etiqueta: string }> }

async function cargar(p: Awaited<Props["params"]>) {
  const esq = await esquemaMaquinas()
  const grupos = esq?.etiquetas || {}
  const etiqueta = Object.values(grupos).flat().find((e) => slugEtiqueta(e) === p.etiqueta)
  if (!etiqueta) return null
  const d = await categoriaMaquinas(p.categoria, { etiqueta })
  if (!d) return null
  const esMaterial = (grupos.materiales || []).includes(etiqueta)
  const esNivel = (grupos.nivel || []).includes(etiqueta)
  const titulo = esNivel ? `${d.categoria.nombre}: ${etiqueta.toLowerCase()}` : `${d.categoria.nombre} para ${esMaterial ? etiqueta : etiqueta.toLowerCase()}`
  const otras = Object.values(grupos).flat().filter((e) => e !== etiqueta).slice(0, 10)
  return { d, etiqueta, titulo, otras }
}

async function generateMetadataEs({ params }: Props): Promise<Metadata> {
  const p = await params
  const x = await cargar(p)
  if (!x) return {}
  return {
    title: `${x.titulo}: precios y comparador`,
    description: `${x.d.maquinas.length || ""} ${x.d.categoria.nombre.toLowerCase()} para ${x.etiqueta.toLowerCase()} de distribuidores y fabricantes mexicanos. Ficha técnica, precio, entrega y garantía de cada vendedor.`.replace(/\s+/g, " ").trim(),
    alternates: { canonical: `https://hetnacnc.com/mx/maquinas/${p.categoria}/para/${p.etiqueta}` },
    robots: x.d.maquinas.length >= MIN_INDEXAR ? { index: true, follow: true } : { index: false, follow: true },
  }
}
export async function generateMetadata(props: Props) {
  return metaEnIdioma(await generateMetadataEs(props))
}

export default async function MaquinasPorEtiqueta({ params }: Props) {
  const p = await params
  const x = await cargar(p)
  if (!x) noExiste()
  return (
    <ListadoLanding
      categoria={x.d.categoria}
      titulo={x.titulo}
      intro={`Las ${x.d.categoria.nombre.toLowerCase()} que sus vendedores recomiendan para ${x.etiqueta.toLowerCase()}. Compara potencia, área, precio, entrega y garantía, y compra protegido o pide cotización.`}
      maquinas={x.d.maquinas}
      ruta={`/maquinas/${p.categoria}/para/${p.etiqueta}`}
      otras={x.otras.map((e) => ({ texto: `Para ${e.toLowerCase()}`, href: `/maquinas/${p.categoria}/para/${slugEtiqueta(e)}` }))}
    />
  )
}

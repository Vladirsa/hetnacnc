// /mx/paquetes — «Arma tu paquete» (1 dic 2026): el cliente escoge 3, 6, 9 o
// 12 productos distintos de la tienda HETNA CNC y el carrito le aplica el
// descuento del escalón (packages/api/src/lib/paquetes.ts). Mientras el
// servidor no lo tenga prendido (PAQUETES=on), la página no existe.
import type { Metadata } from "next"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { TS } from "@/i18n/TS"
import { HttpTypes } from "@medusajs/types"

import { ArmaPaquete, type ProductoPaquete } from "@/components/hetna/paquetes/ArmaPaquete"
import { vendedoresPorProducto } from "@/components/hetna/TarjetaProducto"
import { listProducts } from "@/lib/data/products"
import { origenDe } from "@/lib/hetna/origen"
import { reglasPaquete } from "@/lib/paquetes/acciones"
import { textoCondiciones } from "@/lib/paquetes/condiciones"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  // Ronda 21 (mariana): el layout ya agrega «| HETNA CNC»; sin prometer descuento mientras esté desactivado
  title: "Arma tu paquete",
  description: "Escoge 3, 6, 9 o 12 productos de la tienda HETNA CNC y ahorra hasta 20 % en tu carrito.",
  alternates: { canonical: "https://hetnacnc.com/mx/paquetes" },
}

const verdadero = (v: unknown) => v === true || v === "true"

export default async function PaquetesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const reglas = await reglasPaquete(true)
  // Apagado: en vez de 404, un aviso con liga a la tienda (el enlace puede estar
  // en anuncios o correos). Ronda 17: antes mandaba a la tienda sin decir nada.
  if (!reglas?.activo)
    return (
      <main className="mx-auto w-full max-w-[640px] px-4 py-14 text-center">
        <h1 className="text-[26px] font-extrabold text-[#142033]"><TS>«Arma tu paquete» no está disponible por ahora</TS></h1>
        <p className="mt-3 text-[15px] text-[#40403A]"><TS>Puedes ver todos los productos en la tienda y comprarlos por separado.</TS></p>
        <LocalizedClientLink href="/tienda" className="mt-6 inline-flex min-h-[48px] items-center rounded-xl bg-[#C2560A] px-6 font-bold text-white"><TS>Ir a la tienda</TS></LocalizedClientLink>
      </main>
    )

  const [paginas, mapa] = await Promise.all([
    Promise.all(
      [1, 2].map((pagina) =>
        listProducts({ countryCode: locale, pageParam: pagina, queryParams: { limit: 100, order: "-created_at" } })
          .then((r) => r.response.products)
          .catch(() => [] as HttpTypes.StoreProduct[])
      )
    ),
    vendedoresPorProducto(locale),
  ])
  const productos = [...new Map(paginas.flat().map((p) => [p.id, p])).values()]

  // Lo que entra: de la tienda HETNA, con precio de $100 o más, que no sea
  // servicio, créditos ni gratis (mismas reglas que el servidor)
  const lista: ProductoPaquete[] = []
  for (const p of productos) {
    const v = mapa.get(p.id)
    const m = (p.metadata || {}) as Record<string, unknown>
    if (!v?.ofertaId || typeof v.precio !== "number") continue
    // Tienda de HETNA: todo el escalón. Talleres (parte 2, con PAQUETES_TALLERES): sólo
    // los productos a los que les pusieron tope en su panel, hasta ese %.
    const esCasa = origenDe({ handle: v.handle, name: v.nombre }) === "hetna"
    const topes = (v.metaTaller as Record<string, unknown> | null | undefined)?.paquete_topes as Record<string, unknown> | undefined
    const tope = esCasa ? null : Math.min(20, Math.max(0, Math.round(Number(topes?.[p.id]) || 0)))
    if (!esCasa && (!reglas.talleres || !tope)) continue
    if (v.precio < reglas.precio_minimo) continue
    if (verdadero(m.archivo_gratis) || verdadero(m.producto_servicio) || verdadero(m.producto_creditos_3d) || m.hetna_cam_service) continue
    if (typeof v.existencias === "number" && v.existencias <= 0) continue
    lista.push({
      id: p.id,
      handle: p.handle || "",
      titulo: p.title || "Producto",
      foto: p.thumbnail || null,
      ofertaId: v.ofertaId,
      precio: v.precio,
      moneda: v.moneda || "mxn",
      rebajado: typeof v.precioLista === "number" && v.precioLista > v.precio + 0.01,
      tope,
      taller: esCasa ? null : v.nombre || null,
      digital: verdadero(m.producto_digital),
    })
  }

  return (
    <main className="w-full bg-[#F6F4EF] text-[#142033]">
      <div className="mx-auto max-w-[1200px] px-4 pb-28 pt-8 sm:px-6 lg:px-8">
        <ArmaPaquete
          locale={locale}
          productos={lista}
          escalones={reglas.escalones}
          enCarrito={reglas.estado?.productos ?? []}
          condiciones={textoCondiciones(reglas.escalones, reglas.precio_minimo, !!reglas.talleres)}
        />
      </div>
    </main>
  )
}

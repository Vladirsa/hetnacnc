import { redirect } from "next/navigation"

// /disenos: atajo corto (anuncios, WhatsApp) a la tienda de diseños digitales.
export default async function Disenos({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(`/${locale}/tienda/disenos-digitales`)
}

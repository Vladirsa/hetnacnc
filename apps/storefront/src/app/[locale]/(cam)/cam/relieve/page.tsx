import { permanentRedirect } from "next/navigation"

// La pestaña «Relieve 3D» se quitó (21 dic 2026): el relieve se hace en Diseñar y de ahí pasa directo a
// «3, 4 y 5 ejes» con el botón «Maquinar relieve». Esta dirección queda viva y lleva a Diseñar.
export default async function Relieve({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  permanentRedirect(`/${locale}/cam/disenar`)
}

import type { Metadata } from "next"

import { PiezaTaller } from "@/components/hetna/cam/muebles/PiezaTaller"

// Hoja de taller en el celular: la abre el QR de la etiqueta de cada pieza (Un mueble → Etiquetas).
// El diseño viaja en la liga; no se guarda nada ni pide cuenta. No se indexa.
export const metadata: Metadata = { title: "Pieza · HETNA CNC", robots: { index: false, follow: false } }

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || ""

export default async function Pieza({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams
  return <PiezaTaller codigo={uno(q.d).slice(0, 1200)} indice={Number(uno(q.i))} numero={Number(uno(q.n))} />
}

"use client"

import { useEffect, useState } from "react"

import { AvisoBeta } from "@/components/hetna/comun/InsigniaBeta"
import { T } from "@/components/hetna/i18n/Idioma"

// Ronda 8 (dic 2026, decisión del dueño): las herramientas de IA se prueban
// sin cuenta. Se elige la foto y se ve en pantalla (sólo en el navegador, no
// se sube nada) junto con un ejemplo de lo que entrega la herramienta. La
// cuenta se pide hasta "Procesar", porque ahí sí se llama a la IA y gasta
// créditos. Este componente nunca llama a la IA.
const EJEMPLOS: Record<string, { titulo: string; puntos: string[] }> = {
  "imagen-a-3d": {
    titulo: "Ejemplo: foto de una figura → modelo 3D",
    puntos: [
      "Modelo 3D (GLB y STL) listo para ver, girar e imprimir.",
      "Vista previa 3D en el navegador antes de descargar.",
      "Funciona mejor con un solo objeto, fondo liso y buena luz.",
    ],
  },
  "muebles-desde-imagen": {
    titulo: "Ejemplo: foto de un librero → despiece",
    puntos: [
      "Medidas generales estimadas del mueble (alto, ancho, fondo).",
      "Lista de piezas con medidas y cantidad, para cortar en CNC.",
      "Acomodo en hojas de 122 × 244 cm y archivo de corte.",
    ],
  },
}

export function PruebaIaSinCuenta({
  locale,
  ruta,
  herramienta,
  nombre,
  costo,
}: {
  locale: string
  ruta: string
  herramienta: string
  nombre: string
  costo?: string
}) {
  const [foto, setFoto] = useState<string | null>(null)
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto) }, [foto])
  const volver = encodeURIComponent(`/${locale}${ruta}`)
  const ej = EJEMPLOS[herramienta] || EJEMPLOS["imagen-a-3d"]
  return (
    <div className="flex flex-1 bg-[#0D1015] px-4 py-8 text-white lg:px-10" data-testid="prueba-ia-sin-cuenta">
      <div className="mx-auto grid w-full max-w-[1100px] gap-6 lg:grid-cols-2">
        <div>
          <h1 className="text-[26px] font-bold leading-tight">{nombre}</h1>
          <AvisoBeta className="mt-2" />
          <p className="mt-2 text-[15px] text-white/75">
            <T>Pruébala sin cuenta: elige tu foto y mira el ejemplo de lo que obtienes. La cuenta (gratis) se pide sólo al procesar con IA.</T>
          </p>
          {costo && <p className="mt-2 text-[14px] text-[#F59A4A]">{costo}</p>}
          <label className="mt-5 flex min-h-[180px] cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#2B3648] bg-[#12161D] text-center text-[14px] text-white/70">
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto} alt="Tu foto" className="max-h-[320px] w-full object-contain" />
            ) : (
              <span className="px-4"><T>Toca para elegir una foto (se queda en tu teléfono, no se sube)</T></span>
            )}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              data-testid="foto-ia"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) setFoto(URL.createObjectURL(f))
              }}
            />
          </label>
          <a
            href={`/${locale}/register?volver=${volver}`}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-lg bg-[#F07A1A] px-5 text-[16px] font-bold text-white"
            data-testid="procesar-ia"
          >
            <T>Procesar con IA (crear cuenta gratis)</T>
          </a>
          <p className="mt-2 text-center text-[13px] text-white/60">
            <T>¿Ya tienes cuenta?</T>{" "}
            <a href={`/${locale}/login?volver=${volver}`} className="font-semibold text-[#F59A4A] underline"><T>Entrar</T></a>
          </p>
        </div>
        <div className="rounded-xl border border-[#2B3648] bg-[#12161D] p-5">
          <span className="inline-block rounded-full bg-[#F07A1A]/15 px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-[#F59A4A]"><T>Ejemplo de resultado</T></span>
          <h2 className="mt-3 text-[18px] font-bold"><T>{ej.titulo}</T></h2>
          <ul className="mt-3 space-y-2 text-[14.5px] text-white/80">
            {ej.puntos.map((p) => <li key={p}>• <T>{p}</T></li>)}
          </ul>
        </div>
      </div>
    </div>
  )
}

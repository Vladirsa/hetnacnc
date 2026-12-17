"use client"

import { T } from "@/components/hetna/i18n/Idioma"

// Herramientas gratis sin cuenta. Ronda 4: sólo se podía ver la vista previa y
// bajar el archivo pedía cuenta. Ronda 8 (dic 2026, decisión del dueño): las
// herramientas gratis también descargan sin cuenta. La cuenta queda como
// sugerencia (guardar diseños), sin bloquear nada. Lo que gasta créditos (IA,
// despiece de muebles, CAM) sigue con su propia puerta.
export function VistaPreviaSinCuenta({ locale, ruta }: { locale: string; ruta: string; nombre?: string }) {
  const volver = encodeURIComponent(`/${locale}${ruta}`)
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#2B3648] bg-[#12161D] px-4 py-1.5 sm:py-2.5 text-[13.5px] text-white/80 lg:px-6" data-testid="aviso-sin-cuenta">
      <span>
        <b className="text-white"><T>Gratis, sin cuenta.</T></b>{" "}
        {/* en celular sólo la primera línea y la liga: la herramienta queda más arriba */}
        <span className="hidden sm:inline"><T>Diseña y descarga tu archivo. Si quieres guardar tus diseños, crea tu cuenta gratis.</T></span>
      </span>
      <a href={`/${locale}/register?volver=${volver}`} className="inline-flex min-h-[32px] items-center font-semibold text-[#F59A4A] underline underline-offset-2">
        <T>Crear cuenta gratis</T>
      </a>
    </div>
  )
}

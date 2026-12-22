"use client"

// Distribución del 2D Studio para las herramientas con pantalla propia (las de
// tarjetas claras): parámetros a la izquierda, el dibujo al centro y
// «Exportar y fabricar» a la derecha, con las mismas medidas que Estudio2D.
// En el celular todo va en una columna, en el orden de siempre.
import { T, useT } from "@/components/hetna/i18n/Idioma"

export const REJILLA_ESTUDIO =
  "grid gap-5 items-start lg:grid-cols-[300px_minmax(0,1fr)_280px] xl:grid-cols-[330px_minmax(0,1fr)_300px]"

// La columna existe desde el primer pintado (el dibujo no se encoge cuando
// llega el resultado); mientras no hay nada que bajar, sólo un texto corto.
export function ColumnaExportar({ listo, className = "", children }: { listo: boolean; className?: string; children: React.ReactNode }) {
  const tr = useT()
  return (
    <section
      aria-label={tr("Exportar y fabricar")}
      className={`flex min-w-0 flex-col gap-3 [&_button]:whitespace-normal [&_button]:leading-tight lg:sticky lg:top-[calc(var(--alto-barra,3.5rem)+1rem)] lg:max-h-[calc(100dvh-var(--alto-barra,3.5rem)-2rem)] lg:overflow-y-auto ${className}`}
    >
      <h2 className="m-0 hidden text-[12px] font-bold uppercase tracking-wide text-[#6B6A63] lg:block"><T>Exportar y fabricar</T></h2>
      {!listo && (
        <p className="m-0 hidden rounded-[12px] border border-dashed border-[#E7E4DC] px-3 py-4 text-[13px] text-[#6B6A63] lg:block">
          <T>Cuando tu diseño esté listo, aquí lo descargas o lo mandas a fabricar.</T>
        </p>
      )}
      {children}
    </section>
  )
}

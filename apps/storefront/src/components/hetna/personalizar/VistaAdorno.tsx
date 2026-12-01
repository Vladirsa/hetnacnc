"use client"

// Vista previa del adorno con nombre (corte láser): con lo que escribe el cliente se arma la pieza
// real con el mismo generador que usa el taller (lib/generador/adornosApellido), así ve su esfera
// con su nombre, su marco, su adorno y su letra antes de pagar.
import { useDeferredValue, useMemo } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useFuente } from "@/components/hetna/generador/useFuente"
import { ADORNO_INICIO, ADORNOS_CALADO, CALADO_INICIO, MARCOS_CALADO, hacerAdornos, todoMayusculas } from "@/lib/generador/adornosApellido"
import { caja } from "@/lib/generador/poligonos"
import { LETRAS_PERSONALIZADO, idDeOpcion } from "@/lib/impresion/personalizados-laser"
import type { Respuestas } from "@/lib/personalizacion"

// (el texto de ejemplo mientras el cliente no escribe nada)
const EJEMPLO = "Tu apellido"

export function VistaAdorno({ r, ancho }: { r: Respuestas; ancho: number }) {
  const t = useT()
  const texto = typeof r.nombre === "string" && r.nombre.trim() ? r.nombre.trim() : t(EJEMPLO)
  const nombre = useDeferredValue(texto)
  const marco = idDeOpcion(MARCOS_CALADO, r.marco as string | undefined) || CALADO_INICIO.marco
  const adorno = idDeOpcion(ADORNOS_CALADO, r.adorno as string | undefined) || CALADO_INICIO.adorno
  const elegida = idDeOpcion(LETRAS_PERSONALIZADO, r.letra as string | undefined)
  // una letra que ya no se vende (una oferta vieja todavía la ofrece): se avisa, no se dibuja otra
  const letraRara = typeof r.letra === "string" && !!r.letra && !elegida
  const letra = elegida || LETRAS_PERSONALIZADO[0].id
  const { fuente, error } = useFuente(letra)
  const d = useMemo(() => {
    if (!fuente) return null
    try {
      // (como en la herramienta: hacerAdornos revisa el nombre y las medidas antes de dibujar)
      const { piezas } = hacerAdornos(fuente, [nombre], { ...ADORNO_INICIO, ancho }, { ...CALADO_INICIO, marco, adorno, ancho })
      const p = piezas[0]
      if (!p) return "error" as const
      const k = caja(p.corte)
      const m = 2
      const camino = p.corte.map((c) => "M" + c.map(([x, y]) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join("L") + "Z").join("")
      return { camino, vb: `${k.x0 - m} ${-k.y1 - m} ${k.x1 - k.x0 + 2 * m} ${k.y1 - k.y0 + 2 * m}` }
    } catch {
      return "error" as const
    }
  }, [fuente, nombre, marco, adorno, ancho])
  return (
    <div className="sticky -top-4 z-10 -mx-5 -mt-4 mb-4 border-b border-[#E7E4DC] bg-white px-5 pb-3 pt-4">
      <div className="relative flex h-[200px] items-center justify-center overflow-hidden rounded-[12px] border border-[#E7E4DC] bg-[#F4F2EC] sm:h-[240px]" data-testid="vista-adorno">
        {letraRara ? (
          <span className="px-4 text-center text-[13px] text-[#9B3225]"><T>Esta letra ya no está disponible para el adorno: elige otra.</T></span>
        ) : d && d !== "error" ? (
          <svg viewBox={d.vb} className="h-full max-h-[184px] w-auto max-w-full sm:max-h-[224px]" role="img" aria-label={nombre}>
            <path d={d.camino} fill="#D2A26B" fillRule="evenodd" stroke="#8B5A2B" strokeWidth={0.25} />
          </svg>
        ) : (
          <span className="text-[13px] text-[#6B6A63]">{error || d === "error" ? <T>No se pudo cargar la vista previa.</T> : <T>Cargando vista previa…</T>}</span>
        )}
        {todoMayusculas(nombre) && (
          // (las letras del adorno a la venta son cursivas)
          <span className="absolute left-2 top-2 right-2 rounded-[6px] bg-[#FFF3EC] px-2 py-1 text-[12px] font-semibold text-[#9A3F06]" data-testid="aviso-mayusculas">
            <T>En cursiva se lee mejor así: Miss Malou (mayúscula sólo al inicio).</T>
          </span>
        )}
        <span className="absolute bottom-1.5 right-2 rounded-[6px] bg-white/85 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#6B6A63]">
          <T>Así se corta tu adorno</T> · {Math.round(ancho / 10)} cm
        </span>
      </div>
    </div>
  )
}

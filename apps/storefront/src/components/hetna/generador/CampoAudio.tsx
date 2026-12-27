"use client"

// Subir un audio para dibujar su onda (disenos2d › onda-voz). El navegador lo decodifica y de aquí
// sólo salen los picos, como texto: el audio no sale del equipo de la persona.
import { useRef, useState } from "react"

import { Aviso } from "@/components/hetna/estudio3d/Controles"
import { T } from "@/components/hetna/i18n/Idioma"
import { SEGUNDOS_ONDA, codificarPicos, picosDeAudio } from "@/lib/generador/ondaAudio"

/** Lo más que se abre: un WAV de minuto y medio pesa esto; un MP3 o M4A, mucho menos. */
const PESO_MAXIMO = 16 * 1024 * 1024

/**
 * Para dibujar la onda basta con poca frecuencia de muestreo: así un audio largo (se decodifica entero
 * antes de recortarlo) ocupa cinco veces menos memoria. Fuera de línea no abre la salida de sonido.
 */
function decodificador(): { ctx: BaseAudioContext; cerrar: () => void } {
  for (const hz of [8000, 22050]) {
    try { return { ctx: new OfflineAudioContext(1, 1, hz), cerrar: () => {} } } catch { /* ese navegador no baja tanto */ }
  }
  const ctx = new AudioContext()
  return { ctx, cerrar: () => void ctx.close().catch(() => {}) }
}

type Estado = { nombre?: string; error?: string; leyendo?: boolean; recortado?: boolean }

export function CampoAudio({ etiqueta, valor, cambiar }: { etiqueta: string; valor: string; cambiar: (picos: string) => void }) {
  const [estado, setEstado] = useState<Estado>({})
  const turno = useRef(0)

  const abrir = async (f?: File) => {
    if (!f) return
    const mio = ++turno.current
    if (f.size > PESO_MAXIMO) { setEstado({ error: "El audio pesa más de 16 MB: recórtalo a minuto y medio o menos." }); return }
    setEstado({ leyendo: true })
    let cerrar = () => {}
    try {
      const d = decodificador()
      cerrar = d.cerrar
      const audio = await d.ctx.decodeAudioData(await f.arrayBuffer())
      if (mio !== turno.current) return
      const tope = Math.min(audio.length, Math.floor(audio.sampleRate * SEGUNDOS_ONDA))
      const picos = picosDeAudio(Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i).subarray(0, tope)))
      if (!picos.length) { setEstado({ error: "Ese audio está en silencio: no hay onda que dibujar." }); return }
      cambiar(codificarPicos(picos))
      setEstado({ nombre: f.name, recortado: audio.duration > SEGUNDOS_ONDA })
    } catch {
      if (mio === turno.current) setEstado({ error: "No se pudo abrir ese audio. Prueba con MP3, WAV o M4A." })
    } finally {
      cerrar()
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="cursor-pointer rounded-[8px] border border-dashed border-[#46536A] px-3 py-3 text-center text-[13px] font-semibold text-white hover:border-[#F28A3C] focus-within:ring-1 focus-within:ring-[#C2560A]">
        <T>{estado.leyendo ? "Leyendo el audio…" : valor ? "Cambiar audio" : etiqueta}</T>
        <input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.opus,.aac" className="sr-only" disabled={estado.leyendo} onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = "" }} />
      </label>
      {valor && !estado.leyendo && (
        <div className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
          <span className="min-w-0 truncate">{estado.nombre ?? <T>Audio cargado</T>}</span>
          <button type="button" onClick={() => { turno.current++; cambiar(""); setEstado({}) }} className="shrink-0 rounded-[6px] px-2 py-1 font-semibold text-[#F28A3C] hover:underline focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C2560A]">
            <T>Quitar audio</T>
          </button>
        </div>
      )}
      {estado.recortado && <Aviso><T>El audio es largo: se dibujó el primer minuto y medio.</T></Aviso>}
      {estado.error && <Aviso tipo="error"><T>{estado.error}</T></Aviso>}
      <p className="text-[12px] leading-snug text-[#8A97AB]"><T>El audio se lee en tu equipo y no se sube a ningún lado: sólo se guarda el dibujo de la onda.</T></p>
    </div>
  )
}

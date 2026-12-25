"use client"

// La cámara de un celular no viene en ninguna ficha: el cliente toma una foto de
// la espalda, pone un marco en el celular y otro en la cámara, y como el largo y el
// ancho sí se conocen, de ahí salen sus milímetros. La foto no sale del equipo.
import { useEffect, useRef, useState } from "react"

import { Aviso } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"

import { useImagenSubida } from "./useImagenSubida"

type Marco = { x0: number; y0: number; x1: number; y1: number } // fracción de la foto
type Esquina = "a" | "z"
const INICIO = { celular: { x0: 0.1, y0: 0.05, x1: 0.9, y1: 0.95 }, camara: { x0: 0.16, y0: 0.1, x1: 0.5, y1: 0.32 } }

/** De los dos marcos (fracción de una foto de `an` × `al` px) a la cámara en mm. */
export function camaraDeFoto(celular: Marco, camara: Marco, ancho: number, largo: number) {
  const w = celular.x1 - celular.x0, h = celular.y1 - celular.y0
  const r = (n: number) => Math.round(n * 10) / 10
  return { x0: r(((camara.x0 - celular.x0) / w) * ancho), x1: r(((camara.x1 - celular.x0) / w) * ancho), y0: r(((camara.y0 - celular.y0) / h) * largo), y1: r(((camara.y1 - celular.y0) / h) * largo) }
}

export function CalcarCamara({ celular, ancho, largo, alCalcar }: { celular: string; ancho: number; largo: number; alCalcar: (r: Marco) => void }) {
  const t = useT()
  const [marcos, setMarcos] = useState(INICIO)
  const ultimo = useRef(INICIO) // al soltar se usa lo último, aunque React no haya pintado
  const poner = (m: typeof INICIO) => { ultimo.current = m; setMarcos(m) }
  const { subida, error, abrir } = useImagenSubida(900, () => poner(INICIO))
  const caja = useRef<HTMLDivElement>(null)
  const jala = useRef<{ cual: keyof typeof INICIO; e: Esquina } | null>(null)

  const llevar = (cual: keyof typeof INICIO, e: Esquina, px: number, py: number) => {
    const x = Math.min(1, Math.max(0, px)), y = Math.min(1, Math.max(0, py))
    const v = { ...ultimo.current[cual] }
    if (e === "a") { v.x0 = Math.min(x, v.x1 - 0.03); v.y0 = Math.min(y, v.y1 - 0.03) }
    else { v.x1 = Math.max(x, v.x0 + 0.03); v.y1 = Math.max(y, v.y0 + 0.03) }
    poner({ ...ultimo.current, [cual]: v })
  }
  const medido = useRef("") // el celular que ya se calcó
  const medir = () => {
    medido.current = celular
    alCalcar(camaraDeFoto(ultimo.current.celular, ultimo.current.camara, ancho, largo))
  }
  // si después corrige el largo o el ancho del mismo celular, la cámara se vuelve a medir
  useEffect(() => { if (medido.current === celular) medir() }, [ancho, largo]) // eslint-disable-line react-hooks/exhaustive-deps
  const mover = (ev: React.PointerEvent) => {
    const j = jala.current, el = caja.current
    if (!j || !el) return
    const b = el.getBoundingClientRect()
    llevar(j.cual, j.e, (ev.clientX - b.left) / b.width, (ev.clientY - b.top) / b.height)
  }
  const flechas = (cual: keyof typeof INICIO, e: Esquina) => (ev: React.KeyboardEvent) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[ev.key]
    if (!d) return
    ev.preventDefault()
    const m = ultimo.current[cual], paso = ev.shiftKey ? 0.02 : 0.003
    llevar(cual, e, (e === "a" ? m.x0 : m.x1) + d[0] * paso, (e === "a" ? m.y0 : m.y1) + d[1] * paso)
    medir()
  }
  const soltar = () => {
    if (!jala.current) return
    jala.current = null
    medir()
  }

  const f = marcos.celular
  // una foto ladeada o de muy cerca no guarda la proporción del celular
  const proporcion = subida ? (((f.y1 - f.y0) * subida.im.height) / ((f.x1 - f.x0) * subida.im.width)) / (largo / ancho) : 1
  const chueca = Math.abs(proporcion - 1) > 0.04
  const asa = (cual: keyof typeof INICIO, e: Esquina) => {
    const m = marcos[cual]
    return (
      <button
        type="button"
        aria-label={t(`${cual === "celular" ? "Celular" : "Cámara"}: ${e === "a" ? "esquina de arriba a la izquierda" : "esquina de abajo a la derecha"}`)}
        onPointerDown={(ev) => { ev.preventDefault(); ev.currentTarget.setPointerCapture(ev.pointerId); jala.current = { cual, e } }}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onKeyDown={flechas(cual, e)}
        className="absolute grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center"
        style={{ left: `${(e === "a" ? m.x0 : m.x1) * 100}%`, top: `${(e === "a" ? m.y0 : m.y1) * 100}%` }}
        data-testid={`asa-${cual}-${e}`}
      >
        <span className="h-4 w-4 rounded-full border-2 border-white" style={{ background: cual === "celular" ? "#0EA5E9" : "#C2560A" }} />
      </button>
    )
  }
  const marco = (cual: keyof typeof INICIO) => {
    const m = marcos[cual]
    return <span className="pointer-events-none absolute border-2" style={{ borderColor: cual === "celular" ? "#0EA5E9" : "#FF7A2E", left: `${m.x0 * 100}%`, top: `${m.y0 * 100}%`, width: `${(m.x1 - m.x0) * 100}%`, height: `${(m.y1 - m.y0) * 100}%` }} />
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="relative cursor-pointer self-start focus-within:ring-2 focus-within:ring-[#C2560A] rounded-[8px] bg-[#1C2431] px-3 py-2 text-[12.5px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">
        <T>{subida ? "Cambiar la foto" : "Calcar la cámara con una foto"}</T>
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => abrir(e.target.files?.[0])} data-testid="foto-espalda" />
      </label>
      {!subida && <span className="text-[11.5px] text-[#8A97AB]"><T>Acuesta el celular boca abajo y toma la foto derecha, desde arriba y a un metro, con zoom. La foto no sale de tu equipo.</T></span>}
      {subida && (
        <>
          <span className="text-[12px] text-[#C9D2E0]"><T>Jala los puntos: el marco azul a las orillas del celular y el naranja a las orillas de la cámara con todo y flash.</T></span>
          <div ref={caja} className="relative w-full select-none overflow-hidden rounded-[8px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={subida.url} alt="" className="block w-full" draggable={false} />
            {marco("celular")}
            {marco("camara")}
            {asa("celular", "a")}
            {asa("celular", "z")}
            {asa("camara", "a")}
            {asa("camara", "z")}
          </div>
          {chueca && <Aviso><T>El marco azul no tiene la proporción de tu celular: revisa que toque las cuatro orillas o repite la foto más derecha.</T></Aviso>}
        </>
      )}
      {error && <Aviso tipo="error"><T>{error}</T></Aviso>}
    </div>
  )
}

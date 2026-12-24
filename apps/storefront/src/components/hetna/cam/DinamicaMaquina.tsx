"use client"

// Velocidad y aceleración de la máquina del usuario, para el tiempo real. Se guardan en su navegador
// (son de la máquina, no del trabajo) y las comparten Torno, Maquinar y «3 y 4 ejes».
import { useEffect, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { guardarDinamica, leerDinamica, limpiarDinamica, type Dinamica } from "@/lib/cam/tiempo-real"

const CAMPOS: { k: "vxy" | "vz" | "va" | "axy" | "az" | "aa"; n: string }[] = [
  { k: "vxy", n: "X y Y: velocidad (mm/min)" },
  { k: "vz", n: "Z: velocidad (mm/min)" },
  { k: "va", n: "Eje giratorio: velocidad (°/min)" },
  { k: "axy", n: "X y Y: aceleración (mm/s²)" },
  { k: "az", n: "Z: aceleración (mm/s²)" },
  { k: "aa", n: "Eje giratorio: aceleración (°/s²)" },
]

/** Lee los datos guardados (en el navegador) al montar. */
export function useDinamica(): [Dinamica | null, (d: Dinamica) => void] {
  const [din, setDin] = useState<Dinamica | null>(null)
  useEffect(() => setDin(leerDinamica()), [])
  return [din, (d) => { const l = limpiarDinamica(d); guardarDinamica(l); setDin(l) }]
}

export default function DinamicaMaquina({ din, onCambio, minutosSinAjuste, giratorio = true, oscuro = false }: {
  /** para pantallas de fondo oscuro (Maquinar 2D) */
  oscuro?: boolean
  din: Dinamica | null
  onCambio: (d: Dinamica) => void
  /** minutos calculados del programa actual, sin el ajuste: para afinar con un tiempo cronometrado */
  minutosSinAjuste?: number | null
  /** false esconde los campos del eje giratorio (máquinas de 3 ejes) */
  giratorio?: boolean
}) {
  const t = useT()
  const [real, setReal] = useState("")
  const [nota, setNota] = useState("")
  if (!din) return null
  const caja = oscuro ? "h-[36px] w-full rounded-[8px] border border-[#2B3648] bg-[#1C2431] px-2 font-mono text-[13px] text-white" : "h-[36px] w-full rounded-[8px] border border-[#D8D3C7] bg-white px-2 font-mono text-[13px] text-[#1B1B18]"
  const rot = oscuro ? "block text-[11.5px] font-semibold text-[#C9D2E0]" : "block text-[11.5px] font-semibold text-[#6B6A63]"
  const poner = (k: keyof Dinamica, txt: string) => { const v = Number(txt); if (Number.isFinite(v) && v > 0) onCambio({ ...din, [k]: v }) }
  const ajustar = () => {
    const r = Number(real)
    if (!minutosSinAjuste || !(minutosSinAjuste > 0)) return setNota("Primero genera el programa que cronometraste.")
    if (!(r > 0)) return setNota("Escribe cuántos minutos tardó de verdad.")
    const k = r / minutosSinAjuste
    if (k < 0.2 || k > 5) return setNota("Ese tiempo queda muy lejos del cálculo: revisa primero las velocidades y aceleraciones.")
    onCambio({ ...din, k: Math.round(k * 1000) / 1000 })
    setNota("Ajuste guardado. Se aplicará a todos tus tiempos en esta máquina.")
  }
  return (
    <details data-testid="dinamica-maquina" className={oscuro ? "rounded-[10px] border border-[#2B3648] bg-[#111722] p-3" : "rounded-[10px] border border-[#E4DFD3] bg-[#FBFAF7] p-3"}>
      <summary className={`cursor-pointer text-[13px] font-bold ${oscuro ? "text-white" : "text-[#1B1B18]"}`}><T>Velocidad y aceleración de tu máquina (para el tiempo real)</T></summary>
      <p className={`mt-2 text-[12px] leading-snug ${oscuro ? "text-[#8A97AB]" : "text-[#6B6A63]"}`}><T>Cópialas de tu control. En Mach3: Config → Motor Tuning, un eje a la vez («Velocity» y «Acceleration»). Con estos datos el tiempo considera que la máquina acelera y frena.</T></p>
      <div className={`mt-2 grid grid-cols-2 gap-2 ${oscuro ? "" : "md:grid-cols-3"}`}>
        {CAMPOS.filter((c) => giratorio || (c.k !== "va" && c.k !== "aa")).map((c) => (
          <label key={c.k} className={rot}>
            <T>{c.n}</T>
            <input key={din[c.k]} data-testid={`din-${c.k}`} inputMode="decimal" defaultValue={din[c.k]} onBlur={(e) => poner(c.k, e.target.value)} className={caja} />
          </label>
        ))}
        <label className={rot}>
          <T>Esquinas</T>
          <select data-testid="din-cv" value={din.cv ? "1" : "0"} onChange={(e) => onCambio({ ...din, cv: e.target.value === "1" })} className={caja}>
            <option value="1">{t("Velocidad constante (G64)")}</option>
            <option value="0">{t("Parada exacta (G61)")}</option>
          </select>
        </label>
        <label className={rot}>
          <T>Redondeo de esquina (mm)</T>
          <input key={din.tol} data-testid="din-tol" inputMode="decimal" defaultValue={din.tol} onBlur={(e) => poner("tol", e.target.value)} className={caja} />
        </label>
        <label className={rot}>
          <T>Ajuste con cronómetro (×)</T>
          <input key={din.k} data-testid="din-k" inputMode="decimal" defaultValue={din.k} onBlur={(e) => poner("k", e.target.value)} className={caja} />
        </label>
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label className={rot}>
          <T>¿Cronometraste este programa? Minutos reales</T>
          <input data-testid="din-real" inputMode="decimal" value={real} placeholder="42.5" onChange={(e) => setReal(e.target.value.slice(0, 8))} className={`${caja} w-[130px]`} />
        </label>
        <button type="button" data-testid="din-ajustar" onClick={ajustar} className={`h-[36px] rounded-[8px] border px-3 text-[12.5px] font-bold ${oscuro ? "border-[#F28A3C] text-[#F6B27A] hover:bg-[#F28A3C]/15" : "border-[#C2560A] text-[#C2560A] hover:bg-[#C2560A]/10"}`}><T>Ajustar con este tiempo</T></button>
      </div>
      {nota && <p role="status" data-testid="din-nota" className={`mt-1.5 text-[12px] ${oscuro ? "text-[#F6C79B]" : "text-[#8A4B00]"}`}><T>{nota}</T></p>}
    </details>
  )
}

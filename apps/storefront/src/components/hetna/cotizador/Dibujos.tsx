// Dibujos de línea propios para el asistente de cotizar (sin fotos de terceros).
// Ligeros (SVG en línea) para que la página siga rápida en el celular.
import type { Que, Forma, Material, Tamano } from "@/lib/cotizador/asistente"

const T = "#142033"
const N = "#C2560A"
const base = { width: 64, height: 64, viewBox: "0 0 64 64", fill: "none", stroke: T, strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true }

export function DibujoQue({ q }: { q: Que }) {
  switch (q) {
    case "letrero":
      return (
        <svg {...base}><path d="M22 10l10-6 10 6" /><rect x="6" y="16" width="52" height="28" rx="4" /><text x="32" y="35.5" textAnchor="middle" fontSize="13" fontWeight="800" fill={N} stroke="none" fontFamily="sans-serif">ABC</text><path d="M20 44v12M44 44v12" /></svg>
      )
    case "celosia":
      return (
        <svg {...base}><rect x="10" y="6" width="44" height="52" rx="2" /><circle cx="21" cy="18" r="6" stroke={N} /><circle cx="43" cy="18" r="6" stroke={N} /><circle cx="32" cy="32" r="6" stroke={N} /><circle cx="21" cy="46" r="6" stroke={N} /><circle cx="43" cy="46" r="6" stroke={N} /></svg>
      )
    case "figura":
      return (
        <svg {...base}><path d="M32 8l6.5 13.2 14.5 2.1-10.5 10.2 2.5 14.5L32 41.2l-13 6.8 2.5-14.5L11 23.3l14.5-2.1z" stroke={N} /><path d="M32 41v15M24 56h16" /></svg>
      )
    case "caja":
      return (
        <svg {...base}><path d="M8 22l24-10 24 10-24 10z" /><path d="M8 22v22l24 10 24-10V22M32 32v22" /><path d="M20 17l24 10" stroke={N} /></svg>
      )
    case "mueble":
      return (
        <svg {...base}><rect x="10" y="8" width="44" height="46" rx="2" /><path d="M10 23h44M10 38h44" /><path d="M16 18h8M16 33h12M16 48h6" stroke={N} /><path d="M14 54v4M50 54v4" /></svg>
      )
    case "relieve":
      return (
        <svg {...base}><rect x="8" y="10" width="48" height="44" rx="3" /><path d="M16 44c4-10 8-16 16-16s12 6 16 16" stroke={N} /><path d="M20 44c3-6 6-10 12-10s9 4 12 10" stroke={N} /><circle cx="44" cy="20" r="4" /></svg>
      )
    case "metal":
      return (
        <svg {...base}><path d="M8 40h48v10H8z" /><path d="M8 40l10-26h28l10 26" /><circle cx="24" cy="28" r="3.5" stroke={N} /><circle cx="40" cy="28" r="3.5" stroke={N} /></svg>
      )
    case "grabado":
      return (
        <svg {...base}><path d="M20 12h24l-3 44H23z" /><path d="M26 28c2-3 4-3 6 0s4 3 6 0M27 36h10" stroke={N} /><path d="M46 6l8 8M50 4v6M56 10h-6" stroke={N} /></svg>
      )
    case "impresion3d":
      return (
        <svg {...base}><path d="M8 10h48M12 10v44M52 10v44M8 54h48" /><path d="M28 10v8l4 4 4-4v-8" /><path d="M22 48h20M24 44h16M26 40h12" stroke={N} /></svg>
      )
    default:
      return (
        <svg {...base}><rect x="8" y="12" width="48" height="38" rx="4" /><circle cx="22" cy="26" r="5" /><path d="M8 44l14-10 10 8 8-6 16 12" stroke={N} /><path d="M50 4v10M45 9h10" stroke={N} /></svg>
      )
  }
}

export function DibujoForma({ f }: { f: Forma }) {
  if (f === "recorte")
    return <svg {...base}><path d="M14 50V22a8 8 0 0 1 16 0v4a8 8 0 0 1 16 0v24z" stroke={N} /><path d="M6 58h52" strokeDasharray="3 4" /></svg>
  if (f === "grabado")
    return <svg {...base}><rect x="8" y="12" width="48" height="40" rx="3" /><path d="M18 38c4-8 8-12 14-12s10 4 14 12" stroke={N} strokeDasharray="2 3" /></svg>
  if (f === "recorte_grabado")
    return <svg {...base}><circle cx="32" cy="32" r="24" stroke={N} /><path d="M22 36c3-6 6-8 10-8s7 2 10 8" strokeDasharray="2 3" /></svg>
  if (f === "relieve")
    return <svg {...base}><path d="M8 46l12-8h24l12 8z" /><path d="M20 38l4-14h16l4 14" stroke={N} /><path d="M24 24l8-10 8 10" stroke={N} /></svg>
  return <svg {...base}><circle cx="32" cy="32" r="24" /><path d="M25 26a7 7 0 1 1 9 7c-2 1-2 3-2 5M32 45v1" stroke={N} /></svg>
}

const COLORES: Record<Material, [string, string]> = {
  mdf: ["#C89B6D", "#B5885A"],
  madera: ["#B07A45", "#8E5D30"],
  acrilico: ["#CFE8F6", "#8EC5E6"],
  acero: ["#6E7580", "#4C525B"],
  inoxidable: ["#D7DBE0", "#A9B0B8"],
  aluminio: ["#E6E8EB", "#BFC4CA"],
  pvc: ["#FFFFFF", "#D9D4C8"],
  plastico: ["#F2A65A", "#C2560A"],
  no_se: ["#F7F6F2", "#E7E4DC"],
}

export function MuestraMaterial({ m }: { m: Material }) {
  const [a, b] = COLORES[m]
  if (m === "no_se") return <DibujoForma f="no_se" />
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M6 22l20-12 32 12-20 12z" fill={a} stroke={T} strokeWidth="1.6" />
      <path d="M6 22v8l32 12v-8zM38 34v8l20-12v-8z" fill={b} stroke={T} strokeWidth="1.6" />
      {m === "madera" && <path d="M14 21c8-3 16-3 24 1M20 17c6-2 12-1 18 2" stroke="#6E4520" strokeWidth="1.2" fill="none" />}
      {(m === "acrilico" || m === "inoxidable") && <path d="M20 14l16 6M28 12l10 4" stroke="#FFFFFF" strokeWidth="2" />}
    </svg>
  )
}

/** Tamaño junto a una persona de 1.60 m, para darse una idea */
export function DibujoTamano({ t }: { t: Tamano }) {
  const px: Partial<Record<Tamano, [number, number]>> = { chico: [8, 10], mediano: [14, 20], grande: [20, 34], muy_grande: [26, 52] }
  const r = px[t]
  if (!r) return t === "medidas" ? (
    <svg {...base}><path d="M8 50h48M8 46v8M56 46v8M14 40V10M10 10h8M10 40h8" stroke={N} /><path d="M24 22h26v18H24z" /></svg>
  ) : <DibujoForma f="no_se" />
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="12" cy="13" r="4" fill={T} />
      <path d="M12 18v20M12 38l-5 18M12 38l5 18M12 24l-6 8M12 24l6 8" stroke={T} strokeWidth="2.2" strokeLinecap="round" />
      <rect x={58 - r[0]} y={57 - r[1]} width={r[0]} height={r[1]} fill="#FDEEE1" stroke={N} strokeWidth="2" rx="1.5" />
      <path d="M2 57h60" stroke="#C9C4B8" strokeWidth="1.5" />
    </svg>
  )
}

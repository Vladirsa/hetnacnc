"use client"

// Dibujo del montaje giratorio (4.º eje): dónde queda el mandril, dónde está el cero y hacia dónde gira
// la pieza con +A. A la izquierda, la pieza vista de lado a lo largo del eje (de − a +). A la derecha,
// vista de frente al eje, mirando desde el contrapunto hacia el mandril.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { sentidoDeGiro, type ProyectoCam } from "@/lib/cam/proyecto-campos"

const GRIS = "#8A97AB"
const NARANJA = "#F28A3C"
const MADERA = "#C9A26B"

export function DibujoGiratorio({ p }: { p: ProyectoCam }) {
  const t = useT()
  const eje = p.ejeGiro ?? "Y"
  const mandril = p.mandril ?? "fin"
  const cero = p.ceroLargo ?? "contrapunto"
  const forma = p.tocho ?? "redondo"
  const s = sentidoDeGiro(eje, mandril)
  // vista de lado: la pieza de x=70 a x=230; el mandril en el extremo que toque
  const x0 = 70, x1 = 230, cy = 62
  const xMandril = mandril === "fin" ? x1 : x0
  const xContra = mandril === "fin" ? x0 : x1
  const xCero = cero === "mandril" ? xMandril : cero === "contrapunto" ? xContra : (x0 + x1) / 2
  const haciaDerecha = s.vista.arribaVaA === "derecha"
  // vista de frente
  const fx = 320, fy = 62, R = 30
  const ladoMandril = eje === "X" ? (mandril === "fin" ? "derecha" : "izquierda") : mandril === "fin" ? "fondo" : "frente"
  return (
    <figure data-testid="dibujo-giratorio" className="m-0">
      <svg viewBox="0 0 400 150" role="img" aria-label={t("Montaje del eje giratorio y sentido de +A")} className="block h-auto w-full max-w-[420px]">
        <defs>
          <marker id="dg-flecha" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill={NARANJA} />
          </marker>
          <marker id="dg-eje" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0L10 5L0 10z" fill={GRIS} />
          </marker>
        </defs>
        {/* --- vista de lado --- */}
        <rect x={x0} y={cy - 18} width={x1 - x0} height="36" rx={forma === "redondo" ? 4 : 0} fill={MADERA} fillOpacity="0.85" stroke={GRIS} />
        <line x1={x0 - 6} y1={cy} x2={x1 + 6} y2={cy} stroke={GRIS} strokeDasharray="5 4" />
        {/* mandril: bloque con mordazas */}
        <g data-lado={ladoMandril}>
          <rect x={mandril === "fin" ? xMandril : xMandril - 26} y={cy - 28} width="26" height="56" rx="3" fill="#2B3648" stroke={GRIS} />
          <rect x={mandril === "fin" ? xMandril - 8 : xMandril} y={cy - 24} width="8" height="10" fill={GRIS} />
          <rect x={mandril === "fin" ? xMandril - 8 : xMandril} y={cy + 14} width="8" height="10" fill={GRIS} />
        </g>
        {/* contrapunto: punta */}
        <path d={mandril === "fin" ? `M${xContra - 26} ${cy - 12}h14l12 12l-12 12h-14z` : `M${xContra + 26} ${cy - 12}h-14l-12 12l12 12h14z`} fill="#2B3648" stroke={GRIS} />
        {/* cero a lo largo del eje */}
        <circle cx={xCero} cy={cy} r="5" fill={NARANJA} stroke="#0D1015" strokeWidth="1.5" />
        <text x={xCero} y={cy - 26} textAnchor="middle" fontSize="11" fontWeight="700" fill={NARANJA}>{eje}0</text>
        {/* eje de la mesa */}
        <line x1={x0} y1="118" x2={x1} y2="118" stroke={GRIS} markerEnd="url(#dg-eje)" />
        <text x={(x0 + x1) / 2} y="134" textAnchor="middle" fontSize="11" fill={GRIS}>{t("eje")} {eje} (− → +)</text>
        <text x={mandril === "fin" ? xMandril + 13 : xMandril - 13} y="104" textAnchor="middle" fontSize="10" fill={GRIS}>{t("mandril")}</text>
        <text x={mandril === "fin" ? xContra - 13 : xContra + 13} y="104" textAnchor="middle" fontSize="10" fill={GRIS}>{t("contrapunto")}</text>
        {/* --- vista de frente al eje --- */}
        {forma === "redondo" ? (
          <circle cx={fx} cy={fy} r={R} fill={MADERA} fillOpacity="0.85" stroke={GRIS} />
        ) : (
          <rect x={fx - (forma === "cuadrado" ? 24 : 28)} y={fy - (forma === "cuadrado" ? 24 : 18)} width={forma === "cuadrado" ? 48 : 56} height={forma === "cuadrado" ? 48 : 36} fill={MADERA} fillOpacity="0.85" stroke={GRIS} />
        )}
        <circle cx={fx} cy={fy} r="2.5" fill={GRIS} />
        {/* flecha de +A por arriba, hacia donde se va la parte superior */}
        <path d={haciaDerecha ? `M${fx - 26} ${fy - 30}A40 40 0 0 1 ${fx + 26} ${fy - 30}` : `M${fx + 26} ${fy - 30}A40 40 0 0 0 ${fx - 26} ${fy - 30}`} fill="none" stroke={NARANJA} strokeWidth="2.5" markerEnd="url(#dg-flecha)" />
        <text x={fx} y={fy - 46} textAnchor="middle" fontSize="12" fontWeight="700" fill={NARANJA}>A+</text>
        <text data-testid="dg-izquierda" x={fx - R - 8} y={fy + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={GRIS}>{s.vista.izquierda}</text>
        <text data-testid="dg-derecha" x={fx + R + 8} y={fy + 4} textAnchor="start" fontSize="11" fontWeight="700" fill={GRIS}>{s.vista.derecha}</text>
        <text x={fx} y="118" textAnchor="middle" fontSize="10" fill={GRIS}>{t("visto desde el contrapunto")}</text>
        <text x={fx} y="131" textAnchor="middle" fontSize="10" fill={GRIS}>{t("hacia el mandril")}</text>
      </svg>
      <figcaption data-testid="dg-texto" className="mt-1 text-[12px] leading-snug text-white">
        <b className="text-[#F28A3C]">A+</b>: <T>la parte de arriba de la pieza se mueve hacia</T> <b>{s.arribaHacia}</b>
        <span className="block text-[11.5px] text-white/50"><T>Es el sentido que espera el CAM de 3 y 4 ejes. Compruébalo en tu máquina con su «Prueba de sentido de giro» antes de montar una pieza.</T></span>
      </figcaption>
    </figure>
  )
}

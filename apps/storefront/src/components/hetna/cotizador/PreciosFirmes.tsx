"use client"

// Precio firme HETNA en el cotizador del cliente (5 dic 2026). Con el archivo
// ya leído, pide al backend el precio de los talleres inscritos (cada uno con
// sus tarifas) y deja elegir y pagar en ese momento. Si ningún taller puede
// calcularlo, no se muestra nada: queda el rango y la licitación de siempre.
import { AceptaTerminos } from "@/components/hetna/AceptaTerminos"
import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
const Tr = T
import { elegirPropuesta } from "@/lib/cotizar/solicitud-taller"
import { pedirPrecioFirme, preciosFirmes, type MedidasPF, type PrecioFirme, type ServicioPF } from "@/lib/cotizar/precio-firme"
import { subirArchivo } from "@/lib/subir-archivo"

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 2 })
const ESTADOS = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua", "Ciudad de México", "Coahuila",
  "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit",
  "Nuevo León", "Oaxaca", "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas",
  "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
]

export function PreciosFirmes({
  servicio,
  medidas,
  cantidad,
  archivo,
  subido,
  alSubir,
  email: emailInicial,
  nombre: nombreInicial,
  silencioso = false,
}: {
  servicio: ServicioPF
  medidas: MedidasPF
  cantidad: number
  archivo: File | null
  subido: { clave: string; nombre: string; tamano: number } | null
  alSubir: (s: { clave: string; nombre: string; tamano: number }) => void
  email?: string
  nombre?: string
  /** sin la línea «Buscando…» (donde puede no haber ningún taller con precio firme) */
  silencioso?: boolean
}) {
  const [estado, setEstado] = useState("")
  const [ofertas, setOfertas] = useState<PrecioFirme[] | null>(null)
  const [horas, setHoras] = useState(12)
  const [elegida, setElegida] = useState<PrecioFirme | null>(null)
  const [nombre, setNombre] = useState(nombreInicial || "")
  const [email, setEmail] = useState(emailInicial || "")
  const [whatsapp, setWhatsapp] = useState("")
  const [paso, setPaso] = useState<"" | "subiendo" | "pidiendo">("")
  const [error, setError] = useState("")
  const clave = `${servicio}|${Math.round(medidas.largo)}|${Math.round(medidas.ancho)}|${Math.round(medidas.corte_mm || 0)}|${Math.round(medidas.volumen_cm3 || 0)}|${cantidad}|${estado}`

  useEffect(() => {
    let vivo = true
    setOfertas(null)
    setElegida(null)
    const t = setTimeout(async () => {
      const r = await preciosFirmes({ servicio, medidas, cantidad, estado_mx: estado || undefined })
      if (!vivo) return
      setOfertas(r.ofertas)
      setHoras(r.horas)
    }, 500)
    return () => {
      vivo = false
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])

  if (ofertas === null) return silencioso ? null : <p className="mt-4 text-sm text-[#6B675C]"><T>Buscando precios firmes de talleres…</T></p>
  if (!ofertas.length) return null

  const pagar = async () => {
    if (!elegida) return
    setError("")
    if (!email.includes("@")) return setError("Escribe tu correo.")
    if (whatsapp.replace(/\D/g, "").length < 10) return setError("Escribe tu WhatsApp a 10 dígitos.")
    let archivos = subido ? [subido] : []
    if (archivo && !subido) {
      setPaso("subiendo")
      try {
        const s = await subirArchivo(archivo, () => {})
        alSubir(s)
        archivos = [s]
      } catch (e) {
        setPaso("")
        return setError((e as Error).message || "No se pudo subir el archivo.")
      }
    }
    setPaso("pidiendo")
    const r = await pedirPrecioFirme({ oferta: elegida.oferta, nombre, email, whatsapp, archivos })
    if (!r.ok) {
      setPaso("")
      return setError(r.mensaje)
    }
    const e = await elegirPropuesta(r.token, r.propuesta_id)
    const pedido = `/mx/cotizar/propuestas/${r.token}`
    window.location.href = e.ok && e.pago_url ? e.pago_url : pedido
  }

  return (
    <div className="mt-5 rounded-2xl border-2 border-[#C2560A] bg-white p-5" data-testid="precios-firmes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-extrabold uppercase tracking-wide text-[#C2560A]">⚡ <T>Precio firme · paga ahora</T></p>
        <label className="flex items-center gap-2 text-xs text-[#40403A]">
          <T>Tu estado:</T>
          <select value={estado} onChange={(e) => setEstado(e.target.value)} className="h-8 rounded-lg border border-[#D9D5C9] bg-white px-2 text-xs">
            <option value="">Todo México</option>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-1 text-xs text-[#6B675C]">
        <T>Precio real de cada taller, calculado con sus tarifas para tu archivo. IVA incluido, sin envío. El taller confirma en</T> <Tr>{`${horas} horas`}</Tr>
        <T>; si no, te ofrecemos otro taller o te devolvemos tu dinero.</T>
      </p>
      <ul className="mt-3 grid gap-2">
        {ofertas.map((o) => (
          <li key={o.oferta}>
            <button
              type="button"
              onClick={() => setElegida(o)}
              className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition ${elegida?.oferta === o.oferta ? "border-[#C2560A] bg-[#FDEEE1] ring-1 ring-[#C2560A]" : "border-[#E7E4DC] hover:border-[#C2560A]"}`}
            >
              <span>
                <span className="block font-bold text-[#142033]"><Tr>{o.taller.nombre}</Tr>{o.mismo_estado && <span className="ml-2 rounded-full bg-[#EEF6EE] px-2 py-0.5 text-[11px] font-bold text-[#1F5A2B]"><T>Tu estado</T></span>}</span>
                <span className="block text-xs text-[#6B675C]"><Tr>{o.tipo}</Tr>{o.taller.estado_mx ? ` · ${o.taller.estado_mx}` : ""} · <Tr>{`${o.dias} ${o.dias === 1 ? "día" : "días"} de entrega`}</Tr></span>
              </span>
              <span className="text-right">
                <span className="block text-[22px] font-extrabold leading-none text-[#142033]">{pesos(o.total)}</span>
                <span className="block text-[11px] text-[#6B675C]"><T>IVA incluido</T></span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {elegida && (
        <div className="mt-4 grid gap-2 rounded-xl bg-[#F8F7F2] p-4">
          <p className="text-sm font-bold text-[#142033]"><T>Tus datos para el pedido</T></p>
          <div className="grid gap-2 sm:grid-cols-3">
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre" className="h-11 rounded-lg border border-[#D9D5C9] bg-white px-3 text-[15px]" />
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Correo" className="h-11 rounded-lg border border-[#D9D5C9] bg-white px-3 text-[15px]" />
            <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" placeholder="WhatsApp (10 dígitos)" className="h-11 rounded-lg border border-[#D9D5C9] bg-white px-3 text-[15px]" />
          </div>
          {error && <p className="text-sm font-semibold text-[#B3261E]"><Tr>{error}</Tr></p>}
          <button type="button" onClick={pagar} disabled={paso !== ""} className="mt-1 rounded-xl bg-[#C2560A] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#A84A08] disabled:opacity-60">
            <Tr>{paso === "subiendo" ? "Subiendo tu archivo…" : paso === "pidiendo" ? "Preparando tu pago…" : `Pagar ${pesos(elegida.total)} a ${elegida.taller.nombre}`}</Tr>
          </button>
          <p className="text-xs text-[#6B675C]"><T>Pagas dentro de HETNA (Mercado Pago, PayPal o tarjeta). Tu archivo sólo lo ve el taller que elegiste.</T></p>
          <AceptaTerminos />
        </div>
      )}
    </div>
  )
}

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

// Fase 21: en impresión 3D el cliente elige material, color y relleno, y el
// precio de cada taller se recalcula al momento.
const MATERIALES: { id: NonNullable<MedidasPF["material"]>; nombre: string; uso: string }[] = [
  { id: "pla", nombre: "PLA", uso: "Prototipos y piezas decorativas" },
  { id: "petg", nombre: "PETG", uso: "Piezas funcionales, resiste agua y golpes" },
  { id: "abs", nombre: "ABS", uso: "Resiste calor; carcasas y piezas técnicas" },
  { id: "tpu", nombre: "TPU flexible", uso: "Topes, sellos y fundas flexibles" },
]
const COLORES = ["Negro", "Blanco", "Gris", "Rojo", "Azul", "Naranja", "Verde", "Amarillo"]
const RELLENOS = [
  { pct: 15, nombre: "Ligero", uso: "Decorativo, menos material" },
  { pct: 30, nombre: "Normal", uso: "Uso general" },
  { pct: 50, nombre: "Resistente", uso: "Piezas funcionales" },
  { pct: 100, nombre: "Sólido", uso: "Máxima resistencia" },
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
  // Fase 21: mientras se recalcula, los precios anteriores quedan a la vista pero bloqueados
  const [calculando, setCalculando] = useState(false)
  const es3d = servicio === "impresion3d"
  const [material, setMaterial] = useState<NonNullable<MedidasPF["material"]>>("pla")
  const [color, setColor] = useState("Negro")
  const [relleno, setRelleno] = useState(30)
  const medidasPedidas: MedidasPF = es3d ? { ...medidas, material, relleno_pct: relleno, color } : medidas
  const clave = `${servicio}|${Math.round(medidas.largo)}|${Math.round(medidas.ancho)}|${Math.round(medidas.corte_mm || 0)}|${Math.round(medidas.volumen_cm3 || 0)}|${cantidad}|${estado}|${es3d ? `${material}|${relleno}|${color}` : ""}`

  useEffect(() => {
    let vivo = true
    // En 3D, al cambiar material, relleno o color no se borra la lista: así no brinca
    if (es3d && ofertas?.length) setCalculando(true)
    else setOfertas(null)
    setElegida(null)
    const t = setTimeout(async () => {
      const r = await preciosFirmes({ servicio, medidas: medidasPedidas, cantidad, estado_mx: estado || undefined })
      if (!vivo) return
      setOfertas(r.ofertas)
      setHoras(r.horas)
      setCalculando(false)
    }, 500)
    return () => {
      vivo = false
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])

  // Con 3D las opciones quedan a la vista mientras se recalcula, para no brincar
  const opciones3d = es3d ? (
    <div className="mt-3 grid gap-3" data-testid="opciones-3d">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-[#6B675C]"><T>Material</T></p>
        <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MATERIALES.map((m) => (
            <button key={m.id} type="button" onClick={() => setMaterial(m.id)} aria-pressed={material === m.id}
              className={`min-h-[44px] rounded-lg border px-2 py-1.5 text-left ${material === m.id ? "border-[#C2560A] bg-[#FDEEE1]" : "border-[#E7E4DC]"}`}>
              <span className="block text-sm font-bold text-[#142033]">{m.nombre}</span>
              <span className="block text-[11px] leading-tight text-[#6B675C]"><T>{m.uso}</T></span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-[#6B675C]"><T>Relleno</T></p>
        <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RELLENOS.map((r) => (
            <button key={r.pct} type="button" onClick={() => setRelleno(r.pct)} aria-pressed={relleno === r.pct}
              className={`min-h-[44px] rounded-lg border px-2 py-1.5 text-left ${relleno === r.pct ? "border-[#C2560A] bg-[#FDEEE1]" : "border-[#E7E4DC]"}`}>
              <span className="block text-sm font-bold text-[#142033]"><T>{r.nombre}</T> · {r.pct} %</span>
              <span className="block text-[11px] leading-tight text-[#6B675C]"><T>{r.uso}</T></span>
            </button>
          ))}
        </div>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-sm text-[#40403A]">
        <span className="text-xs font-bold uppercase tracking-wide text-[#6B675C]"><T>Color</T></span>
        <select value={color} onChange={(e) => setColor(e.target.value)} className="h-10 rounded-lg border border-[#D9D5C9] bg-white px-2 text-sm">
          {COLORES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </label>
    </div>
  ) : null

  if (ofertas === null) {
    if (es3d && !silencioso) return <div className="mt-5 rounded-2xl border border-[#E7E4DC] bg-white p-5">{opciones3d}<p className="mt-3 text-sm text-[#6B675C]"><T>Calculando precios…</T></p></div>
    return silencioso ? null : <p className="mt-4 text-sm text-[#6B675C]"><T>Buscando precios firmes de talleres…</T></p>
  }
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
      {opciones3d}
      {calculando && <p className="mt-2 text-xs font-semibold text-[#C2560A]"><T>Recalculando precios…</T></p>}
      <ul className={`mt-3 grid gap-2 ${calculando ? "opacity-50" : ""}`}>
        {ofertas.map((o) => (
          <li key={o.oferta}>
            <button
              type="button"
              onClick={() => setElegida(o)}
              disabled={calculando}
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
          <p className="text-xs text-[#6B675C]"><T>Pagas dentro de HETNA (Mercado Pago o tarjeta). Tu archivo sólo lo ve el taller que elegiste.</T></p>
          <AceptaTerminos />
        </div>
      )}
    </div>
  )
}

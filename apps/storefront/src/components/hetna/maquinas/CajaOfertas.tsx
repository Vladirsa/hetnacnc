"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"

import { T } from "@/components/hetna/i18n/Idioma"
import { useCartContext } from "@/components/providers"
import { trackAddToCart } from "@/lib/analytics/events"
import { toast } from "@/lib/helpers/toast"
import { cotizarMaquina } from "@/lib/maquinas/acciones"
import { mostrarValor, pesos, type Campo, type OfertaMaquina } from "@/lib/maquinas/datos"

// Caja de ofertas del modelo: cada vendedor con su precio, entrega, ciudad, garantía,
// instalación y financiamiento. "Comprar" lo agrega al carrito (pago protegido dentro de
// HETNA); "Cotizar con este vendedor" le manda tus datos para precio final, envío,
// instalación o financiamiento.
export function CajaOfertas({ ofertas, campos, productoId, titulo }: { ofertas: OfertaMaquina[]; campos: Campo[]; productoId: string; titulo: string }) {
  const { addToCart } = useCartContext()
  const router = useRouter()
  const params = useParams()
  const locale = String(params?.locale || "mx")
  const [comprando, setComprando] = useState<string | null>(null)
  const [cotizando, setCotizando] = useState<OfertaMaquina | null>(null)
  const campo = (k: string) => campos.find((c) => c.clave === k)

  const comprar = async (o: OfertaMaquina) => {
    setComprando(o.id)
    try {
      await addToCart({ offerId: o.id, quantity: 1, countryCode: locale })
      trackAddToCart({ item_id: productoId, item_name: titulo, price: o.precio || 0, quantity: 1 }, "MXN")
      router.push(`/${locale}/cart`)
    } catch (e) {
      toast.error({ title: "No se pudo agregar", description: e instanceof Error ? e.message : "Vuelve a intentarlo." })
      setComprando(null)
    }
  }

  return (
    <div className="rounded-2xl border border-[#E7E4DC] bg-white">
      <div className="border-b border-[#E7E4DC] px-4 py-3">
        <p className="m-0 text-[15px] font-bold text-[#142033]">
          <T>{ofertas.length === 1 ? "1 vendedor la ofrece" : `${ofertas.length} vendedores la ofrecen`}</T>
        </p>
      </div>
      <ul className="m-0 list-none divide-y divide-[#EFECE4] p-0">
        {ofertas.map((o, i) => {
          const d = o.datos
          const detalles = [
            d.disponibilidad ? String(d.disponibilidad) : null,
            o.dias_entrega != null ? `Entrega en ${o.dias_entrega} días` : null,
            d.ciudad_envio ? `Envía desde ${d.ciudad_envio}` : null,
            d.garantia_meses != null ? `Garantía ${mostrarValor(campo("garantia_meses") || { clave: "", nombre: "", tipo: "numero", unidad: "meses" }, d.garantia_meses)}` : null,
            d.instalacion ? `Instalación: ${String(d.instalacion).toLowerCase()}` : null,
            d.financiamiento === true ? "Con financiamiento" : null,
            d.envio ? `Envío: ${String(d.envio).toLowerCase()}` : null,
          ].filter(Boolean) as string[]
          return (
            <li key={o.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="m-0 text-[14.5px] font-bold text-[#142033]">
                  {o.vendedor.nombre}
                  {i === 0 && ofertas.length > 1 && o.precio != null && <span className="ml-2 rounded-full bg-[#E9F6EF] px-2 py-0.5 text-[11px] font-bold text-[#1E7A52]"><T>Mejor precio</T></span>}
                </p>
                <p className="m-0 mt-0.5 text-[12.5px] leading-relaxed text-[#6B675C]">{detalles.map((x, k) => <span key={k}>{k > 0 && " · "}<T>{x}</T></span>)}</p>
              </div>
              <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                <p className="m-0 text-[19px] font-extrabold text-[#142033]">
                  {pesos(o.precio)} <span className="text-[11.5px] font-normal text-[#6B675C]">MXN{d.iva_incluido === false ? " + IVA" : ""}</span>
                </p>
                <div className="flex gap-2">
                  {o.precio != null && d.envio !== "Flete por cotizar con el vendedor" && (
                    <button type="button" onClick={() => comprar(o)} disabled={comprando !== null}
                      className="rounded-lg bg-[#C2560A] px-3.5 py-2 text-[13px] font-bold text-white hover:bg-[#A44708] disabled:opacity-60">
                      <T>{comprando === o.id ? "Agregando…" : "Comprar"}</T>
                    </button>
                  )}
                  <button type="button" onClick={() => setCotizando(o)}
                    className="rounded-lg border border-[#142033] px-3.5 py-2 text-[13px] font-bold text-[#142033] hover:bg-[#142033] hover:text-white">
                    <T>Cotizar con este vendedor</T>
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="m-0 border-t border-[#E7E4DC] px-4 py-2.5 text-[12px] text-[#6B675C]">
        <T>Si compras dentro de HETNA, tu pago queda protegido hasta que recibas la máquina.</T>
      </p>
      {cotizando && <FormCotizar oferta={cotizando} titulo={titulo} cerrar={() => setCotizando(null)} />}
    </div>
  )
}

function FormCotizar({ oferta, titulo, cerrar }: { oferta: OfertaMaquina; titulo: string; cerrar: () => void }) {
  const [enviando, setEnviando] = useState(false)
  const [listo, setListo] = useState(false)
  const [error, setError] = useState("")
  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setEnviando(true); setError("")
    const r = await cotizarMaquina({
      offer_id: oferta.id, nombre: String(f.get("nombre") || ""), email: String(f.get("email") || ""),
      telefono: String(f.get("telefono") || ""), ciudad: String(f.get("ciudad") || ""), mensaje: String(f.get("mensaje") || ""),
    })
    setEnviando(false)
    if (r.ok) setListo(true)
    else setError(r.error)
  }
  const campo = "w-full rounded-lg border border-[#D9D5CB] px-3 py-2 text-[14px] focus:border-[#C2560A] focus:outline-none"
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={cerrar}>
      <div className="w-full max-w-[460px] rounded-t-2xl bg-white p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        {listo ? (
          <div className="text-center">
            <p className="text-[34px]">✅</p>
            <p className="m-0 text-[17px] font-bold text-[#142033]"><T>Listo, ya se lo mandamos a</T> {oferta.vendedor.nombre}</p>
            <p className="mt-2 text-[14px] text-[#40403A]"><T>Te va a responder a tu correo. También te mandamos una copia.</T></p>
            <button type="button" onClick={cerrar} className="mt-4 rounded-lg bg-[#142033] px-5 py-2 text-[14px] font-bold text-white"><T>Cerrar</T></button>
          </div>
        ) : (
          <form onSubmit={enviar} className="flex flex-col gap-2.5">
            <p className="m-0 text-[17px] font-bold text-[#142033]"><T>Cotizar con</T> {oferta.vendedor.nombre}</p>
            <p className="m-0 text-[13px] text-[#6B675C]">{titulo}</p>
            <input name="nombre" required minLength={2} placeholder="Tu nombre" className={campo} autoComplete="name" />
            <input name="email" type="email" required placeholder="Tu correo" className={campo} autoComplete="email" />
            <div className="flex gap-2">
              <input name="telefono" placeholder="Teléfono (opcional)" className={campo} autoComplete="tel" inputMode="tel" />
              <input name="ciudad" placeholder="Ciudad" className={campo} autoComplete="address-level2" />
            </div>
            <textarea name="mensaje" rows={3} placeholder="¿Qué quieres saber? Envío, instalación, financiamiento, para qué la vas a usar…" className={campo} />
            <p className="m-0 text-[11.5px] text-[#6B675C]"><T>Tus datos sólo se le mandan a este vendedor para que te responda.</T></p>
            {error && <p className="m-0 text-[13px] text-[#B42318]">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={cerrar} className="rounded-lg px-4 py-2 text-[14px] text-[#6B675C]"><T>Cancelar</T></button>
              <button type="submit" disabled={enviando} className="rounded-lg bg-[#C2560A] px-5 py-2 text-[14px] font-bold text-white disabled:opacity-60"><T>{enviando ? "Mandando…" : "Mandar"}</T></button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

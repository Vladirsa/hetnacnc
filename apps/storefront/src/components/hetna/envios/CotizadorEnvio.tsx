"use client"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState, useTransition } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { buscarCP, cotizarEnvio, type InfoCP, type OpcionEnvio } from "@/lib/envios/cotizar"
import { EMPRESA, ligaWhatsApp } from "@/lib/hetna/empresa"
import { usePais } from "@/lib/hetna/con-pais"

const CAMPO =
  "h-11 w-full rounded-xl border border-[#E7E4DC] bg-white px-3 text-sm text-[#142033] outline-none focus:border-[#C2560A] disabled:bg-[#F3F1EA]"
const ETIQUETA = "mb-1 block text-[13px] font-semibold text-[#142033]"
const pesos = (n: number) => `$${n.toLocaleString("es-MX")}`

const EMPAQUES = ["Caja de cartón", "Sobre", "Tubo", "Bolsa o paquete blando", "Tarima o bulto"]
const MEDIDAS: { nombre: string; tipo: string; largo: string; ancho: string; alto: string; peso: string }[] = [
  { nombre: "Sobre", tipo: "Sobre", largo: "35", ancho: "25", alto: "2", peso: "0.5" },
  { nombre: "Caja chica", tipo: "Caja de cartón", largo: "25", ancho: "20", alto: "15", peso: "1" },
  { nombre: "Caja mediana", tipo: "Caja de cartón", largo: "40", ancho: "30", alto: "30", peso: "5" },
  { nombre: "Caja grande", tipo: "Caja de cartón", largo: "60", ancho: "40", alto: "40", peso: "10" },
]

// Código postal + colonia (las colonias salen del catálogo de Correos de México)
function CampoCP({ id, titulo, cp, setCp, colonia, setColonia, setInfo }: {
  id: string
  titulo: string
  cp: string
  setCp: (v: string) => void
  colonia: string
  setColonia: (v: string) => void
  setInfo: (v: InfoCP | null) => void
}) {
  const [info, setLocal] = useState<InfoCP | null>(null)
  const tr = useT()
  const [error, setError] = useState("")
  const [buscando, setBuscando] = useState(false)

  useEffect(() => {
    setLocal(null)
    setInfo(null)
    setColonia("")
    setError("")
    if (!/^\d{5}$/.test(cp)) return
    let vigente = true
    setBuscando(true)
    buscarCP(cp).then((r) => {
      if (!vigente) return
      setBuscando(false)
      if (!r.ok) return setError(r.mensaje)
      setLocal(r.info)
      setInfo(r.info)
      if (r.info.colonias.length === 1) setColonia(r.info.colonias[0].nombre)
    })
    return () => {
      vigente = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cp])

  return (
    <fieldset className="grid gap-3 rounded-2xl border border-[#E7E4DC] p-4">
      <legend className="px-1 text-sm font-extrabold text-[#142033]"><T>{titulo}</T></legend>
      <div>
        <label className={ETIQUETA} htmlFor={`cp_${id}`}><T>Código postal</T></label>
        <input
          id={`cp_${id}`}
          value={cp}
          onChange={(e) => setCp(e.target.value.replace(/\D/g, "").slice(0, 5))}
          inputMode="numeric"
          required
          className={CAMPO}
          placeholder={tr("Ej. 64000")}
        />
        {buscando && <p className="mt-1 text-xs text-[#6B675C]"><T>Buscando colonias…</T></p>}
        {error && <p className="mt-1 text-xs text-[#B3261E]"><T>{error}</T></p>}
        {info && (
          <p className="mt-1 text-xs text-[#6B675C]">
            <T>{[info.municipio, info.estado].filter(Boolean).join(", ")}</T>
          </p>
        )}
      </div>
      {info && info.colonias.length > 0 && (
        <div>
          <label className={ETIQUETA} htmlFor={`col_${id}`}><T>Colonia</T></label>
          <select id={`col_${id}`} value={colonia} onChange={(e) => setColonia(e.target.value)} required className={CAMPO}>
            <option value="">{tr("Elige la colonia…")}</option>
            {info.colonias.map((c) => (
              <option key={c.nombre} value={c.nombre}>
                {c.nombre}
                {c.tipo && c.tipo !== "Colonia" ? ` (${c.tipo})` : ""}
              </option>
            ))}
          </select>
        </div>
      )}
    </fieldset>
  )
}

const Dato = ({ ok, texto }: { ok: boolean; texto: string }) => (
  <span className={`inline-flex items-center gap-1.5 ${ok ? "text-[#142033]" : "text-[#9A968B] line-through"}`}>
    <span className={`h-2 w-2 rounded-full ${ok ? "bg-[#1E7B3A]" : "bg-[#C9C5BA]"}`} />
    <T>{texto}</T>
  </span>
)

export default function CotizadorEnvio() {
  const [cpO, setCpO] = useState("")
  const [colO, setColO] = useState("")
  const [infoO, setInfoO] = useState<InfoCP | null>(null)
  const [cpD, setCpD] = useState("")
  const [colD, setColD] = useState("")
  const [infoD, setInfoD] = useState<InfoCP | null>(null)
  const [tipo, setTipo] = useState(EMPAQUES[0])
  const [m, setM] = useState({ largo: "", ancho: "", alto: "", peso: "" })

  const [cotizacion, setCotizacion] = useState("")
  const [opciones, setOpciones] = useState<OpcionEnvio[] | null>(null)
  const [info, setInfo] = useState("")
  const [error, setError] = useState("")
  const [pendiente, iniciar] = useTransition()

  const faltaColonia = (i: InfoCP | null, c: string) => Boolean(i && i.colonias.length > 0 && !c)

  // Ronda 7 (Diego, /us): el ZIP 78205 salía "No encontramos el código postal" en
  // español. Este cotizador sólo conoce códigos postales de México, así que en /us
  // se elige el país de destino y, para EUA, se cotiza con nosotros (sin inventar tarifa).
  const pais = usePais()
  const [destinoEua, setDestinoEua] = useState(pais !== "mx")
  const [zip, setZip] = useState("")

  const enviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (destinoEua) return
    if (!infoO || !infoD) return setError("Revisa los códigos postales de origen y destino.")
    if (faltaColonia(infoO, colO) || faltaColonia(infoD, colD)) return setError("Elige la colonia de origen y de destino.")
    iniciar(async () => {
      setError("")
      setOpciones(null)
      const r = await cotizarEnvio({ cp_origen: cpO, colonia_origen: colO, cp_destino: cpD, colonia_destino: colD, tipo, ...m })
      if (!r.ok) return setError(r.mensaje)
      setCotizacion(r.cotizacion_id || "")
      setOpciones(r.opciones)
      setInfo(
        r.aviso ||
          (r.peso_cobrado && r.peso_cobrado > Number(m.peso)
            ? `Por el tamaño del paquete, las paqueterías cobran ${r.peso_cobrado} kg (peso volumétrico).`
            : "")
      )
    })
  }

  return (
    <section id="cotizar-envio" className="mt-8 scroll-mt-28 rounded-3xl border border-[#E7E4DC] bg-white p-5 sm:p-8">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-[#C2560A]"><T>Cotiza al momento</T></p>
      <h2 className="mt-1 text-2xl font-extrabold text-[#142033]"><T>¿Cuánto cuesta tu envío?</T></h2>
      <p className="mt-1 text-sm text-[#6B675C]"><T>Compara paqueterías con precio final, días de entrega y forma de recolección.</T></p>

      <form onSubmit={enviar} className="mt-5 grid gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <CampoCP id="o" titulo="Origen" cp={cpO} setCp={setCpO} colonia={colO} setColonia={setColO} setInfo={setInfoO} />
          {destinoEua ? (
            <fieldset className="grid gap-3 rounded-2xl border border-[#E7E4DC] p-4" data-testid="destino-eua">
              <legend className="px-1 text-sm font-extrabold text-[#142033]"><T>Destino</T></legend>
              <div>
                <label className={ETIQUETA} htmlFor="zip_d"><T>ZIP code (Estados Unidos)</T></label>
                <input id="zip_d" value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" className={CAMPO} placeholder="78205" />
              </div>
              <button type="button" onClick={() => setDestinoEua(false)} className="justify-self-start text-[13px] font-semibold text-[#C2560A] underline min-h-[24px]">
                <T>El destino es en México</T>
              </button>
            </fieldset>
          ) : (
            <div className="grid gap-2">
              <CampoCP id="d" titulo="Destino" cp={cpD} setCp={setCpD} colonia={colD} setColonia={setColD} setInfo={setInfoD} />
              {pais !== "mx" && (
                <button type="button" onClick={() => setDestinoEua(true)} className="justify-self-start text-[13px] font-semibold text-[#C2560A] underline min-h-[24px]">
                  <T>El destino es en Estados Unidos</T>
                </button>
              )}
            </div>
          )}
        </div>
        {destinoEua && (
          <div className="rounded-2xl border border-[#F2C9A5] bg-[#FFF8F1] p-4 text-sm text-[#5A3A1E]" role="status" data-testid="aviso-eua">
            <p className="m-0 font-semibold"><T>Sí enviamos a Estados Unidos, pero esta calculadora sólo da precio al instante dentro de México.</T></p>
            <p className="m-0 mt-1"><T>Para EUA la paquetería pone el costo y el plazo: mándanos tu ZIP y el paquete y te lo cotizamos.</T></p>
            <div className="mt-3 flex flex-wrap gap-3">
              <a
                href={ligaWhatsApp(`Hola, quiero cotizar un envío a Estados Unidos (ZIP ${zip || "—"}) desde ${cpO || "—"}: ${tipo}, ${m.largo || "?"}×${m.ancho || "?"}×${m.alto || "?"} cm, ${m.peso || "?"} kg.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#19B374] px-4 font-semibold text-white"
              >
                <T>Cotizar por WhatsApp</T>
              </a>
              {EMPRESA.correo && (
                <a
                  href={`mailto:${EMPRESA.correo}?subject=${encodeURIComponent("Envío a Estados Unidos")}&body=${encodeURIComponent(`ZIP: ${zip}\nOrigen (CP): ${cpO}\nPaquete: ${tipo}, ${m.largo}×${m.ancho}×${m.alto} cm, ${m.peso} kg`)}`}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-[#C2560A] px-4 font-semibold text-[#C2560A]"
                >
                  <T>Cotizar por correo</T>
                </a>
              )}
            </div>
          </div>
        )}

        <fieldset className="grid gap-3 rounded-2xl border border-[#E7E4DC] p-4">
          <legend className="px-1 text-sm font-extrabold text-[#142033]"><T>Paquete</T></legend>
          <div className="flex flex-wrap gap-2">
            {MEDIDAS.map((x) => (
              <button
                key={x.nombre}
                type="button"
                onClick={() => {
                  setTipo(x.tipo)
                  setM({ largo: x.largo, ancho: x.ancho, alto: x.alto, peso: x.peso })
                }}
                className="rounded-full border border-[#E7E4DC] px-3 py-1.5 text-xs font-semibold text-[#142033] hover:border-[#C2560A] hover:text-[#C2560A]"
              >
                <T>{x.nombre}</T> · <T>{x.largo}</T>×<T>{x.ancho}</T>×<T>{x.alto}</T>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-5">
            <div className="sm:col-span-5 md:col-span-1">
              <label className={ETIQUETA} htmlFor="tipo"><T>Tipo</T></label>
              <select id="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={CAMPO}>
                {EMPAQUES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            {(
              [
                ["largo", "Largo (cm)", "30"],
                ["ancho", "Ancho (cm)", "30"],
                ["alto", "Alto (cm)", "20"],
                ["peso", "Peso (kg)", "2"],
              ] as const
            ).map(([k, label, ph]) => (
              <div key={k}>
                <label className={ETIQUETA} htmlFor={k}><T>{label}</T></label>
                <input
                  id={k}
                  value={m[k]}
                  onChange={(e) => setM({ ...m, [k]: e.target.value.replace(/[^\d.,]/g, "") })}
                  inputMode="decimal"
                  required
                  className={CAMPO}
                  placeholder={ph}
                />
              </div>
            ))}
          </div>
          <p className="text-xs text-[#6B675C]"><T>Mide y pesa el paquete ya embalado para evitar cargos extra por sobrepeso.</T></p>
        </fieldset>

        <button
          type="submit"
          disabled={pendiente || destinoEua}
          className="h-12 w-full rounded-xl bg-[#C2560A] px-4 font-semibold text-white hover:brightness-110 disabled:opacity-60 sm:w-auto sm:justify-self-end sm:px-10"
        >
          <T>{pendiente ? "Cotizando…" : "Cotizar envío"}</T>
        </button>
      </form>

      {pendiente && <p className="mt-4 text-sm text-[#6B675C]"><T>Consultando paqueterías, tarda unos segundos…</T></p>}
      {error && <p className="mt-4 rounded-xl bg-[#FDECEA] p-3 text-sm text-[#B3261E]"><T>{error}</T></p>}

      {opciones && (
        <div className="mt-6">
          {info && <p className="mb-3 rounded-xl bg-[#F3F1EA] p-3 text-sm text-[#40403A]"><T>{info}</T></p>}
          {opciones.length === 0 ? (
            <p className="rounded-xl bg-[#F3F1EA] p-4 text-sm text-[#40403A]">
              <T>No encontramos paqueterías para esa ruta.</T><T>{" "}</T>
              <a
                href={ligaWhatsApp(`Hola, quiero cotizar un envío de ${cpO} a ${cpD}: ${tipo}, ${m.largo}×${m.ancho}×${m.alto} cm, ${m.peso} kg.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#C2560A] underline"
              >
                <T>Escríbenos por WhatsApp</T>
              </a><T>{" "}</T>
              <T>y lo cotizamos contigo.</T>
            </p>
          ) : (
            <ul className="grid gap-3">
              {opciones.map((o, i) => (
                <li
                  key={o.tarifa_id}
                  className={`grid gap-4 rounded-2xl border p-4 sm:grid-cols-[1.4fr_1fr_auto] sm:items-center ${i === 0 ? "border-[#1E7B3A] bg-[#F3FAF5]" : "border-[#E7E4DC]"}`}
                >
                  <div>
                    <p className="text-lg font-extrabold text-[#142033]">
                      <T>{o.paqueteria}</T> <span className="text-sm font-normal text-[#6B675C]">· <T>{o.servicio}</T></span>
                      {i === 0 && <span className="ml-2 rounded-full bg-[#1E7B3A] px-2 py-0.5 align-middle text-[11px] font-bold text-white"><T>Más barato</T></span>}
                    </p>
                    <div className="mt-2 grid gap-1 text-[13px] sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-[#6B675C]"><T>Recepción</T></p>
                        <div className="flex flex-wrap gap-x-3">
                          <Dato ok={o.recoleccion} texto="Con recolección" />
                          {o.llevar_sucursal && <Dato ok texto="Llevar a sucursal" />}
                        </div>
                      </div>
                      <div>
                        <p className="font-semibold text-[#6B675C]"><T>Entrega</T></p>
                        <div className="flex flex-wrap gap-x-3">
                          <Dato ok={o.entrega_domicilio} texto="Domicilio" />
                          {o.entrega_sucursal && <Dato ok texto="Sucursal (Ocurre)" />}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="text-sm text-[#40403A]">
                    <p className="font-semibold text-[#6B675C]"><T>Tiempo estimado</T></p>
                    <p className="font-bold text-[#142033]"><T>{o.dias ? `${o.dias} ${o.dias === 1 ? "día hábil" : "días hábiles"}` : "Según la paquetería"}</T></p>
                  </div>
                  <div className="grid gap-2 sm:text-right">
                    <p className="text-2xl font-extrabold text-[#142033]">
                      {pesos(o.precio)} <span className="text-xs font-semibold text-[#6B675C]"><T>MXN</T></span>
                    </p>
                    <p className="-mt-2 text-[11px] text-[#6B675C]"><T>IVA incluido</T></p>
                    {cotizacion && (
                      <LocalizedClientLink
                        href={`/servicios/envios-hetna/solicitar?c=${encodeURIComponent(cotizacion)}&t=${encodeURIComponent(o.tarifa_id)}`}
                        className="rounded-xl bg-[#142033] px-4 py-2.5 text-center text-sm font-semibold text-white hover:brightness-125"
                      >
                        <T>Solicitar este servicio</T>
                      </LocalizedClientLink>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-[#6B675C]">
            <T>Precios con IVA incluido. Si el paquete real pesa o mide distinto, la paquetería puede cobrar la diferencia. Para solicitar necesitas iniciar sesión.</T>
          </p>
        </div>
      )}
    </section>
  )
}

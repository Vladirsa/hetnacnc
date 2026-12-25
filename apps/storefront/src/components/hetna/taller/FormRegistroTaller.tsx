"use client"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "next/navigation"
import { useFormularioDomGuardado, useFormularioGuardado } from "@/lib/hetna/useFormularioGuardado"

import { ligaWhatsApp } from "@/lib/hetna/empresa"
import { subirArchivo, type ArchivoGuardado } from "@/lib/subir-archivo"
import { registrarTaller } from "@/lib/talleres/registro"
import { nuevoEventoRegistro, trackRegistroTaller } from "@/lib/analytics/events"
import { permiteRastreo } from "@/lib/hetna/consentimiento"
import { leerOrigen } from "@/lib/hetna/origen-visita"
import { folioValido, panelConTrabajo } from "@/lib/trabajos/folio"
import { SERVICIOS_SOLICITUD } from "@/lib/trabajos/servicios"

// Registro para unirse a la red de talleres. No es la cuenta del panel (ésa se
// crea en /seller): son los datos con los que HETNA conoce al taller y le
// manda solicitudes de su proceso. Los servicios usan los mismos nombres que
// las solicitudes de los clientes, porque así se comparan.
const SERVICIOS = SERVICIOS_SOLICITUD.filter((s) => s !== "Otro")
// En el celular la lista completa es muy larga: primero los 6 más comunes y
// «Ver más» para el resto (dic 2026).
const SERVICIOS_PRINCIPALES = ["Corte CNC", "Corte láser", "Corte plasma", "Grabado", "Impresión 3D", "Maquinado"].filter((s) => SERVICIOS.includes(s))
const MATERIALES = [
  "MDF", "Madera", "Triplay", "Acrílico", "Acero", "Acero inoxidable", "Aluminio", "Latón",
  "Nylon / Delrin", "PVC", "Foam", "Cuero", "Filamentos 3D", "Resina",
]
const CAPACIDAD = [
  "Piezas sueltas y prototipos",
  "Lotes de decenas de piezas",
  "Cientos de piezas por semana",
  "Miles de piezas al mes / producción continua",
]
const ESTADOS = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua",
  "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero",
  "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla",
  "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas",
  "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
]
// ¿Qué eres? Es el mismo "Tipo de cuenta" del perfil en el panel de talleres
const TIPOS = [
  { v: "taller", icono: "🏭", t: "Taller", d: "Fabrico piezas" },
  { v: "proveedor", icono: "📦", t: "Proveedor", d: "Vendo material o productos" },
  { v: "ambos", icono: "🏭📦", t: "Ambos", d: "Fabrico y vendo" },
] as const
type Tipo = (typeof TIPOS)[number]["v"]
const VENDE = ["Materiales (lámina, MDF, acrílico…)", "Herramientas y fresas", "Máquinas", "Refacciones", "Insumos y consumibles", "Software", "Productos terminados"]
const FOTOS_MAX = 8
const EXT_FOTO = [".jpg", ".jpeg", ".png", ".webp", ".heic"]

const CAMPO =
  "h-11 w-full rounded-xl border border-[#E7E4DC] bg-white px-3 text-sm text-[#142033] outline-none focus:border-[#C2560A]"
const ETIQUETA = "mb-1 block text-[13px] font-semibold text-[#142033]"

type Foto = { id: string; nombre: string; avance: number; subida?: ArchivoGuardado; error?: string }

function Chips({ opciones, elegidas, alCambiar, principales }: { opciones: string[]; elegidas: string[]; alCambiar: (v: string[]) => void; principales?: string[] }) {
  const [todas, setTodas] = useState(false)
  // Con «principales», se ven ésas más las que ya eligió; el resto, con «Ver más»
  const visibles = !principales || todas ? opciones : opciones.filter((o) => principales.includes(o) || elegidas.includes(o))
  const ocultas = opciones.length - visibles.length
  return (
    <div className="flex flex-wrap gap-2">
      {visibles.map((o) => {
        const activa = elegidas.includes(o)
        return (
          <button
            key={o}
            type="button"
            aria-pressed={activa}
            onClick={() => alCambiar(activa ? elegidas.filter((x) => x !== o) : [...elegidas, o])}
            className={`rounded-full border px-3 py-1.5 text-sm transition ${
              activa ? "border-[#C2560A] bg-[#FDEEE1] font-semibold text-[#B34D07]" : "border-[#E7E4DC] bg-white text-[#2B2A26] hover:border-[#C2560A]"
            }`}
          >
            <T>{activa ? "✓ " : ""}</T>
            <T>{o}</T>
          </button>
        )
      })}
      {principales && (ocultas > 0 || todas) && (
        <button
          type="button"
          onClick={() => setTodas(!todas)}
          className="rounded-full px-3 py-1.5 text-sm font-semibold text-[#C2560A] underline underline-offset-2"
        >
          <T>{todas ? "Ver menos" : `Ver más (${ocultas})`}</T>
        </button>
      )}
    </div>
  )
}

export default function FormRegistroTaller() {
  const locale = String((useParams() as { locale?: string })?.locale || "mx")
  const tr = useT()
  const [servicios, setServicios] = useState<string[]>([])
  const [materiales, setMateriales] = useState<string[]>([])
  const [tipo, setTipo] = useState<Tipo>("taller")
  const [vende, setVende] = useState<string[]>([])
  const [fotos, setFotos] = useState<Foto[]>([])
  const [estado, setEstado] = useState<"listo" | "enviando" | "ok" | "error">("listo")
  const [mensaje, setMensaje] = useState("")
  const [panel, setPanel] = useState("/seller")
  const [cuenta, setCuenta] = useState<"creada" | "existente" | "pendiente">("pendiente")
  const [correo, setCorreo] = useState("")
  const entrada = useRef<HTMLInputElement>(null)
  const subiendo = fotos.some((f) => !f.subida && !f.error)
  // Lo escrito no se pierde al ir a otra parte de la página o a otra página y
  // volver con «Atrás» (ronda 3, Jorge). Las fotos no se guardan.
  const formRef = useRef<HTMLFormElement>(null)
  const elegidos = useMemo(() => ({ servicios, materiales, tipo, vende }), [servicios, materiales, tipo, vende])
  const guardadoElegidos = useFormularioGuardado("registro-taller", elegidos, (g) => {
    setServicios(g.servicios)
    setMateriales(g.materiales)
    if (TIPOS.some((x) => x.v === g.tipo)) setTipo(g.tipo)
    if (Array.isArray(g.vende)) setVende(g.vende)
  })
  const fabrica = tipo !== "proveedor"
  const vendeProductos = tipo !== "taller"
  const guardadoDom = useFormularioDomGuardado("registro-taller", formRef)
  // Viene de «Reclamar mi perfil» del directorio (?perfil=&nombre=&ciudad=&estado=):
  // se llena lo que ya sabemos de la empresa, sin pisar lo que la persona escribió.
  // Va después de useFormularioDomGuardado para correr cuando ya restauró lo guardado.
  const [reclamo, setReclamo] = useState("")
  // Viene de la ficha de un trabajo abierto (?trabajo=HET-000NN): al terminar se le lleva a cotizarlo
  const [folioTrabajo, setFolioTrabajo] = useState("")
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    setFolioTrabajo(folioValido(q.get("trabajo")))
    if (!q.get("perfil")) return
    const f = formRef.current
    const poner = (campo: string, valor: string | null) => {
      const el = f?.elements.namedItem(campo) as HTMLInputElement | HTMLSelectElement | null
      if (!el || !valor || el.value) return
      if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === valor)) return
      el.value = valor.slice(0, 120)
    }
    poner("nombre_taller", q.get("nombre"))
    poner("ciudad", q.get("ciudad"))
    poner("estado_mx", q.get("estado"))
    if (q.get("tipo") === "proveedor") setTipo("proveedor")
    setReclamo((q.get("nombre") || "").slice(0, 120))
  }, [])

  const elegirFotos = (lista: FileList | null) => {
    if (!lista) return
    const libres = FOTOS_MAX - fotos.filter((f) => !f.error).length
    for (const archivo of Array.from(lista).slice(0, Math.max(0, libres))) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const ext = "." + (archivo.name.split(".").pop() || "").toLowerCase()
      if (!EXT_FOTO.includes(ext) || archivo.size > 15 * 1024 * 1024) {
        setFotos((xs) => [...xs, { id, nombre: archivo.name, avance: 0, error: "Sube fotos JPG, PNG o WEBP de hasta 15 MB." }])
        continue
      }
      setFotos((xs) => [...xs, { id, nombre: archivo.name, avance: 0 }])
      const poner = (c: Partial<Foto>) => setFotos((xs) => xs.map((f) => (f.id === id ? { ...f, ...c } : f)))
      subirArchivo(archivo, (n) => poner({ avance: n }), "taller")
        .then((subida) => poner({ subida, avance: 100 }))
        .catch((e: Error) => poner({ error: e.message }))
    }
    if (entrada.current) entrada.current.value = ""
  }

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (subiendo) {
      setEstado("error")
      setMensaje("Espera a que terminen de subir tus fotos.")
      return
    }
    if (fabrica && !servicios.length) {
      setEstado("error")
      setMensaje("Toca al menos un servicio en «¿Qué fabricas?»: así te llegan las solicitudes de tu proceso.")
      return
    }
    if (vendeProductos && !vende.length) {
      setEstado("error")
      setMensaje("Toca al menos una opción en «¿Qué vendes?».")
      return
    }
    const fd = new FormData(e.currentTarget)
    const v = (k: string) => String(fd.get(k) || "").trim()
    // «required» deja pasar una ciudad de puros espacios
    if (!v("ciudad") || !v("estado_mx")) {
      setEstado("error")
      setMensaje("Escribe tu ciudad y elige tu estado.")
      return
    }
    const password = String(fd.get("password") || "")
    if (password.length < 8) {
      setEstado("error")
      setMensaje("Tu contraseña debe tener al menos 8 caracteres.")
      return
    }
    setEstado("enviando")
    const rastreo = permiteRastreo()
    const eventoId = nuevoEventoRegistro()
    const r = await registrarTaller({
      rastreo,
      evento_id: eventoId,
      origen: leerOrigen(),
      nombre_taller: v("nombre_taller"),
      contacto: v("contacto"),
      email: v("email"),
      password,
      whatsapp: v("whatsapp"),
      ciudad: v("ciudad"),
      estado_mx: v("estado_mx"),
      tipo_cuenta: tipo,
      servicios: fabrica ? servicios : [],
      vende: vendeProductos ? vende : [],
      materiales,
      maquinas: v("maquinas"),
      capacidad: v("capacidad"),
      portafolio: v("portafolio"),
      comentarios: v("comentarios"),
      fotos: fotos.flatMap((f) => (f.subida ? [{ clave: f.subida.clave, nombre: f.subida.nombre }] : [])),
      sitio_web: v("sitio_web"),
      // Reclamar un perfil del directorio da 14 días del plan Pro (lib/prueba-reclamo.ts del backend)
      perfil: new URLSearchParams(window.location.search).get("perfil") || undefined,
      trabajo: folioTrabajo || undefined,
      acepta_terminos: fd.get("acepta_terminos") === "on",
    })
    if (r.ok) {
      guardadoElegidos.borrar()
      guardadoDom.borrar()
      if (rastreo) trackRegistroTaller(eventoId, fabrica ? servicios : vende)
      if (r.terminos) {
        // La entrada del panel (mismo dominio) trae la casilla ya marcada: es la misma aceptación
        try { localStorage.setItem("hetna_terminos_aceptados", r.terminos) } catch { /* sin almacenamiento: la marca allá */ }
      }
      setPanel(r.panel)
      setCuenta(r.cuenta)
      setCorreo(v("email").toLowerCase())
      setEstado("ok")
    } else {
      setEstado("error")
      setMensaje(r.mensaje)
    }
  }

  if (estado === "ok") {
    const lista = cuenta !== "pendiente"
    return (
      <div className="rounded-2xl border border-[#E7E4DC] bg-white p-8 text-center">
        <p className="text-2xl">✓</p>
        <h3 className="mt-2 text-xl font-extrabold text-[#142033]">
          <T>{cuenta === "creada" ? (tipo === "proveedor" ? "¡Listo, tu negocio ya tiene cuenta!" : "¡Listo, tu taller ya tiene cuenta!") : cuenta === "existente" ? "¡Recibimos tus datos!" : "¡Recibimos tu registro!"}</T>
        </h3>
        {cuenta === "creada" && (
          <div className="mx-auto mt-3 max-w-md text-left text-[#40403A]">
            <p className="flex gap-2"><span>1.</span><span><T>Abre el correo que te mandamos a</T> <strong className="text-[#142033]">{correo}</strong> <T>y toca «Confirmar mi correo». Si no lo ves, revisa Spam o Promociones.</T></span></p>
            <p className="mt-2 flex gap-2"><span>2.</span><span><T>Entra a tu panel con tu correo y la contraseña que acabas de crear.</T></span></p>
          </div>
        )}
        {cuenta === "existente" && (
          <p className="mx-auto mt-2 max-w-md text-[#6B675C]">
            <T>Ese correo ya tiene un taller en HETNA. Entra a tu panel con tu correo y tu contraseña. Si no la recuerdas, toca «¿Olvidaste tu contraseña?» al entrar.</T>
          </p>
        )}
        {!lista && (
          <p className="mx-auto mt-2 max-w-md text-[#6B675C]">
            <T>Te mandamos un correo de bienvenida.</T> <strong className="text-[#142033]"><T>Tu siguiente paso:</T></strong> <T>crea tu cuenta en el
            panel de talleres con el mismo correo y completa tu perfil. Con eso empiezas a recibir solicitudes.</T>
          </p>
        )}
        {folioTrabajo && fabrica && (
          <p className="mx-auto mt-4 max-w-md rounded-xl border border-[#C2560A] bg-[#FDEEE1] px-4 py-3 text-sm text-[#40403A]">
            <T>El trabajo que viste te espera en «Solicitudes» de tu panel:</T> <b className="text-[#142033]">{folioTrabajo}</b>
          </p>
        )}
        <a href={folioTrabajo && fabrica ? panelConTrabajo(panel, folioTrabajo) : panel} className="mt-5 inline-flex rounded-xl bg-[#C2560A] px-6 py-3 font-semibold text-white hover:brightness-110">
          <T>{lista ? "Entrar a mi panel" : "Crear mi cuenta de taller"}</T>
        </a>
        <p className="mt-3 text-xs text-[#6B675C]">
          <T>¿Dudas?</T><T>{" "}</T>
          <a href={ligaWhatsApp("Hola HETNA, acabo de registrar mi taller y tengo una duda")} target="_blank" rel="noreferrer" className="font-semibold text-[#1FA855]">
            <T>Escríbenos por WhatsApp</T>
          </a>
        </p>
      </div>
    )
  }

  // Registro rápido (dic 2026): a la vista sólo lo indispensable (nombre del
  // taller, servicios, WhatsApp, correo, ciudad y estado). Lo demás va en «Más datos» y es
  // opcional: también se puede completar después en el panel del taller.
  return (
    <form ref={formRef} onSubmit={enviar} className="grid gap-5 rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-7">
      {reclamo && (
        <p className="rounded-xl border border-[#C2560A] bg-[#FDEEE1] px-4 py-3 text-sm text-[#40403A]">
          <T>Estás reclamando el perfil de</T> <b className="text-[#142033]">{reclamo}</b>
          <T>. Ya llenamos lo que sabemos; revisa, elige qué fabricas y crea tu contraseña. Cuando se aprueba tu cuenta tienes 14 días del plan Pro gratis.</T>
        </p>
      )}
      <div>
        <p className={ETIQUETA}><T>¿Qué eres? *</T></p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup">
          {TIPOS.map((x) => {
            const activo = tipo === x.v
            return (
              <button
                key={x.v}
                type="button"
                role="radio"
                aria-checked={activo}
                onClick={() => setTipo(x.v)}
                className={`flex min-h-[76px] flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition ${
                  activo ? "border-[#C2560A] bg-[#FDEEE1]" : "border-[#E7E4DC] bg-white hover:border-[#C2560A]"
                }`}
              >
                <span className="text-lg leading-none">{x.icono}</span>
                <span className={`mt-1 text-sm font-bold ${activo ? "text-[#B34D07]" : "text-[#142033]"}`}><T>{x.t}</T></span>
                <span className="text-[11px] leading-tight text-[#6B675C]"><T>{x.d}</T></span>
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label className={ETIQUETA} htmlFor="nombre_taller"><T>{tipo === "proveedor" ? "Nombre de tu negocio *" : "Nombre del taller *"}</T></label>
        <input id="nombre_taller" name="nombre_taller" required maxLength={120} className={CAMPO} placeholder={tipo === "proveedor" ? "Ej. Aceros y Maderas del Norte" : "Ej. Cortes Láser del Bajío"} />
      </div>

      {fabrica && (
        <div>
          <p className={ETIQUETA}><T>¿Qué fabricas? *</T> <span className="font-normal text-[#6B675C]"><T>(toca uno o varios)</T></span></p>
          <Chips opciones={SERVICIOS} elegidas={servicios} alCambiar={setServicios} principales={SERVICIOS_PRINCIPALES} />
        </div>
      )}

      {vendeProductos && (
        <div>
          <p className={ETIQUETA}><T>¿Qué vendes? *</T> <span className="font-normal text-[#6B675C]"><T>(toca uno o varios)</T></span></p>
          <Chips opciones={VENDE} elegidas={vende} alCambiar={setVende} />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={ETIQUETA} htmlFor="whatsapp"><T>WhatsApp *</T></label>
          <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" required className={CAMPO} autoComplete="tel" placeholder="10 dígitos" />
        </div>
        <div>
          <label className={ETIQUETA} htmlFor="email"><T>Correo *</T></label>
          <input id="email" name="email" type="email" inputMode="email" required className={CAMPO} autoComplete="email" autoCapitalize="none" placeholder="tucorreo@ejemplo.com" />
        </div>
        {/* Obligatorios (24 dic 2026): sin ellos el taller no sale en el mapa ni al buscar por estado */}
        <div>
          <label className={ETIQUETA} htmlFor="ciudad"><T>Ciudad *</T></label>
          <input id="ciudad" name="ciudad" required maxLength={120} className={CAMPO} autoComplete="address-level2" />
        </div>
        <div>
          <label className={ETIQUETA} htmlFor="estado_mx"><T>Estado *</T></label>
          <select id="estado_mx" name="estado_mx" required className={CAMPO} defaultValue="">
            <option value="">{tr("Selecciona")}</option>
            {ESTADOS.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
            {/* Mismo valor que FUERA_DE_MEXICO en packages/api/src/lib/estado-mx.ts */}
            <option value="Fuera de México">{tr("Fuera de México")}</option>
          </select>
        </div>
        <p className="-mt-2 text-xs text-[#6B675C] sm:col-span-2"><T>Con tu ciudad y estado sales en el mapa y cuando un cliente busca por estado. Tu dirección y teléfono no se publican. Si estás en otro país, escribe ciudad y país.</T></p>
      </div>

      <div>
        <label className={ETIQUETA} htmlFor="password"><T>Crea una contraseña *</T></label>
        <input id="password" name="password" type="password" required minLength={8} maxLength={128} className={CAMPO} autoComplete="new-password" placeholder={tr("Mínimo 8 caracteres")} />
        <p className="mt-1 text-xs text-[#6B675C]"><T>Con tu correo y esta contraseña entras a tu panel de taller. No tienes que registrarte otra vez.</T></p>
      </div>

      <details className="group rounded-xl border border-[#E7E4DC] bg-[#FAF9F6] open:bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-bold text-[#142033]">
          <span>
            <T>Agregar más datos (opcional)</T>
            <span className="block text-xs font-normal text-[#6B675C]"><T>Materiales, máquinas y fotos: con esto te llegan más trabajos. También puedes llenarlo después.</T></span>
          </span>
          <span className="text-lg text-[#C2560A] transition group-open:rotate-45">+</span>
        </summary>
        <div className="grid gap-5 border-t border-[#E7E4DC] px-4 pb-4 pt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={ETIQUETA} htmlFor="contacto"><T>Tu nombre</T></label>
              <input id="contacto" name="contacto" maxLength={120} className={CAMPO} autoComplete="name" />
            </div>
            <div>
              <label className={ETIQUETA} htmlFor="capacidad"><T>¿Cuánto puedes producir?</T></label>
              <select id="capacidad" name="capacidad" className={CAMPO} defaultValue="">
                <option value="">{tr("Selecciona")}</option>
                {CAPACIDAD.map((c) => (
                  <option key={c} value={c}>{tr(c)}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <p className={ETIQUETA}><T>Materiales que trabajas</T></p>
            <Chips opciones={MATERIALES} elegidas={materiales} alCambiar={setMateriales} />
            <p className="mt-1 text-xs text-[#6B675C]"><T>Te avisamos primero de las solicitudes de los materiales que marques.</T></p>
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="maquinas"><T>Máquinas</T></label>
            <textarea
              id="maquinas"
              name="maquinas"
              rows={2}
              maxLength={1500}
              placeholder="Ej. Router 122 × 244 cm, láser CO2 100 W 130 × 90"
              className="w-full rounded-xl border border-[#E7E4DC] bg-white p-3 text-sm text-[#142033] outline-none focus:border-[#C2560A]"
            />
          </div>
          <div className="grid gap-2">
            <label
              htmlFor="fotos"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                elegirFotos(e.dataTransfer.files)
              }}
              className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#D9D5CA] bg-white px-4 py-4 text-center hover:border-[#C2560A]"
            >
              <span className="text-sm font-bold text-[#142033]"><T>Fotos de trabajos que has hecho</T></span>
              <span className="text-xs text-[#6B675C]"><T>Hasta</T> {FOTOS_MAX} <T>fotos · las piezas reales convencen más que cualquier texto</T></span>
              <span className="mt-2 rounded-lg bg-[#142033] px-4 py-2 text-xs font-semibold text-white"><T>Elegir fotos</T></span>
            </label>
            <input
              ref={entrada}
              id="fotos"
              type="file"
              multiple
              accept={EXT_FOTO.join(",")}
              className="sr-only"
              onChange={(e) => elegirFotos(e.target.files)}
            />
            {fotos.length > 0 && (
              <ul className="grid gap-2 sm:grid-cols-2">
                {fotos.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 rounded-xl border border-[#E7E4DC] px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-[#142033]"><T>{f.nombre}</T></span>
                      {f.error ? (
                        <span className="block text-xs text-[#B3261E]"><T>{f.error}</T></span>
                      ) : f.subida ? (
                        <span className="block text-xs text-[#2E7D32]"><T>Lista</T></span>
                      ) : (
                        <span className="mt-1 block h-1.5 overflow-hidden rounded bg-[#FFFFFF]">
                          <span className="block h-full bg-[#C2560A] transition-all" style={{ width: `${f.avance}%` }} />
                        </span>
                      )}
                    </span>
                    <button type="button" onClick={() => setFotos((xs) => xs.filter((x) => x.id !== f.id))} className="text-xs font-semibold text-[#6B675C] hover:text-[#B3261E]">
                      <T>Quitar</T>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="portafolio"><T>Facebook, Instagram o página</T></label>
            <input id="portafolio" name="portafolio" className={CAMPO} placeholder="facebook.com/mitaller" />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="comentarios"><T>Algo más que debamos saber</T></label>
            <textarea
              id="comentarios"
              name="comentarios"
              rows={2}
              maxLength={1500}
              placeholder="Ej. Hacemos entregas en Guadalajara y zona metropolitana"
              className="w-full rounded-xl border border-[#E7E4DC] bg-white p-3 text-sm text-[#142033] outline-none focus:border-[#C2560A]"
            />
          </div>
        </div>
      </details>
      <input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      {/* Ronda 17: el registro no pedía aceptar los términos para vendedores */}
      <label className="flex items-start gap-2 text-sm text-[#142033]">
        <input type="checkbox" name="acepta_terminos" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#C2560A]" />
        <span>
          <T>Acepto los</T>{" "}
          <a href={`/${locale}/terminos-vendedores`} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#C2560A] underline"><T>Términos para vendedores</T></a>{" "}
          <T>y el</T>{" "}
          <a href={`/${locale}/aviso-de-privacidad`} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#C2560A] underline"><T>Aviso de privacidad</T></a>.
        </span>
      </label>
      <div className="grid gap-2">
        <button
          type="submit"
          disabled={estado === "enviando" || subiendo}
          className="h-12 w-full rounded-xl bg-[#C2560A] px-6 font-bold text-white hover:brightness-110 disabled:opacity-60 sm:w-auto sm:justify-self-start"
        >
          <T>{estado === "enviando" ? "Enviando…" : subiendo ? "Subiendo fotos…" : "Registrar mi taller gratis"}</T>
        </button>
        <span className="text-xs text-[#6B675C]"><T>Es gratis. Tu WhatsApp y correo no se muestran a los clientes.</T></span>
      </div>
      {estado === "error" && <p className="text-sm font-semibold text-[#B3261E]"><T>{mensaje}</T></p>}
    </form>
  )
}

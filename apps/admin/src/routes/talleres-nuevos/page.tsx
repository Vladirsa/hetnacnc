// Pantalla "Talleres nuevos": los registros del formulario "quiere unirse a
// la red" (/talleres/unete → api/store/talleres-registro). Antes de esta
// pantalla esos registros sólo llegaban por correo y no había dónde verlos
// ni darles seguimiento desde el dashboard.
//
// Construida con los componentes de Medusa UI (los mismos que usan Pedidos,
// Productos, etc.) en vez de estilos propios, para que se vea y se sienta
// igual que el resto del panel — y hereda el tema de marca HETNA
// (hetna-theme.css) sin necesidad de repetir colores aquí.
import { useCallback, useEffect, useState } from "react"
import { Badge, Button, Container, Heading, StatusBadge, Tabs, Text, toast } from "@medusajs/ui"
import { Buildings } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

type Prospecto = {
  id: string
  email: string
  estado: "nuevo" | "contactado" | "registrado" | "descartado"
  creado: string
  ya_tiene_cuenta: boolean
  nombre_taller: string
  contacto?: string
  whatsapp?: string
  ciudad?: string
  estado_mx?: string
  servicios?: string[]
  materiales?: string[]
  maquinas?: string
  capacidad?: string
  portafolio?: string
  comentarios?: string
  origen?: string
  perfil?: string
  fotos: { nombre: string; url: string | null }[]
}

const MSG_SESION = "No se pudo verificar tu sesión de administrador. Cierra sesión en el dashboard, vuelve a entrar y recarga esta página."
const tokenLocal = (): string | null => {
  try {
    return localStorage.getItem("medusa_auth_token")
  } catch {
    return null
  }
}
const cabeceras = (): Record<string, string> => {
  const t = tokenLocal()
  return t ? { authorization: `Bearer ${t}` } : {}
}
async function api<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/admin/hetna-talleres-prospectos${ruta}`, {
      credentials: "include",
      ...(cuerpo === undefined
        ? { headers: cabeceras() }
        : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }),
    })
  } catch {
    throw new Error("No se pudo conectar con el servidor.")
  }
  const d = await r.json().catch(() => null)
  if (r.status === 401) throw new Error(MSG_SESION)
  if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
  return d
}

const fecha = (s: string) => new Date(s).toLocaleString("es-MX")
const soloDigitos = (t?: string) => (t || "").replace(/\D/g, "")
// Registros viejos (de antes de validar bien el formulario) a veces guardaron
// "servicios"/"materiales" como texto en vez de lista — eso es lo que tronaba
// la pantalla en blanco al abrir "Ver servicios, máquinas y fotos" (.join no
// existe en un string). Aquí se normaliza para que nunca truene, venga como
// venga el dato.
const comoLista = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : typeof v === "string" && v.trim() ? [v.trim()] : []

const ESTADOS: { v: Prospecto["estado"] | "todos"; t: string; color: "blue" | "orange" | "green" | "grey" }[] = [
  { v: "nuevo", t: "Nuevos", color: "blue" },
  { v: "contactado", t: "Contactados", color: "orange" },
  { v: "registrado", t: "Ya se registraron", color: "green" },
  { v: "descartado", t: "Descartados", color: "grey" },
  { v: "todos", t: "Todos", color: "grey" },
]
const colorDe = (estado: string) => ESTADOS.find((e) => e.v === estado)?.color || "grey"
const nombreDe = (estado: string) => ESTADOS.find((e) => e.v === estado)?.t.replace(/^Ya se |s$/g, "") || estado

// "Marcado como registrado" es algo que tú mismo le pones al prospecto a mano
// (no una verificación real). Esto detecta cuando ese marcado NO coincide con
// lo que de verdad hay en la base de vendedores, para que no se te pierda un
// taller que crees que ya terminó su alta pero en realidad nunca creó su cuenta.
const marcadoSinCuenta = (p: Prospecto) => p.estado === "registrado" && !p.ya_tiene_cuenta

// Mensaje de WhatsApp para pedirle al taller que termine de darse de alta.
// Sigue las reglas de prospección de HETNA: se presenta como "Vladímir, de
// HetNa CnC" (nunca "Vlado"), sin mencionar Tlaxcala ni "tengo un taller en…",
// y en vez de ofrecer una llamada, manda la liga para darse de alta solo.
const mensajeRecordatorio = (p: Prospecto) =>
  `Hola${p.contacto ? ` ${p.contacto}` : ""}, soy Vladímir, de HetNa CnC. ` +
  `Vi que ${p.nombre_taller} ya está en nuestra lista de talleres interesados, pero todavía no creas tu cuenta en el panel para empezar a recibir cotizaciones. ` +
  `Puedes darte de alta aquí, es rápido: https://hetnacnc.com/seller (usa el mismo correo: ${p.email}). Cualquier duda, con gusto te ayudo por aquí.`

function Tarjeta({ p, alCambiar }: { p: Prospecto; alCambiar: () => void }) {
  const [ocupado, setOcupado] = useState(false)
  const [detalle, setDetalle] = useState(false)
  const wa = soloDigitos(p.whatsapp)
  const servicios = comoLista(p.servicios)
  const materiales = comoLista(p.materiales)
  const hayDetalle = !!(servicios.length || materiales.length || p.maquinas || p.capacidad || p.portafolio || p.comentarios || p.fotos.length)
  const sinCuenta = marcadoSinCuenta(p)
  const waRecordatorio = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(mensajeRecordatorio(p))}` : null

  const cambiarEstado = async (estado: string) => {
    setOcupado(true)
    try {
      await api(`/${p.id}`, { estado })
      alCambiar()
    } catch (e) {
      toast.error("No se pudo actualizar", { description: (e as Error).message })
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Heading level="h2">{p.nombre_taller}</Heading>
          <StatusBadge color={colorDe(p.estado)}>{nombreDe(p.estado)}</StatusBadge>
          {p.ya_tiene_cuenta && <Badge color="green" size="2xsmall">Ya creó su cuenta</Badge>}
          {sinCuenta && <Badge color="red" size="2xsmall">⚠ Marcado registrado pero sin cuenta real</Badge>}
          {p.perfil && <Badge color="orange" size="2xsmall">Reclama directorio: {p.perfil}</Badge>}
        </div>
        <Text size="small" className="text-ui-fg-subtle">Registrado {fecha(p.creado)}</Text>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          Contacto: <span className="text-ui-fg-base font-medium">{p.contacto || "—"}</span>
        </Text>
        <a href={`mailto:${p.email}`} className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover txt-compact-small">{p.email}</a>
        {wa && (
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover txt-compact-small">
            WhatsApp {p.whatsapp}
          </a>
        )}
        {(p.ciudad || p.estado_mx) && (
          <Text size="small" className="text-ui-fg-subtle">{[p.ciudad, p.estado_mx].filter(Boolean).join(", ")}</Text>
        )}
      </div>

      {sinCuenta && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-ui-tag-red-bg px-6 py-3">
          <Text size="small" className="text-ui-tag-red-text">
            Lo marcaste como "ya se registró", pero todavía no tiene cuenta real de vendedor: no le llegan cotizaciones ni aparece en el mapa.
          </Text>
          {waRecordatorio ? (
            <Button asChild variant="secondary" size="small">
              <a href={waRecordatorio} target="_blank" rel="noreferrer">Pedir por WhatsApp que termine su alta</a>
            </Button>
          ) : (
            <Button asChild variant="secondary" size="small">
              <a href={`mailto:${p.email}?subject=${encodeURIComponent("Termina tu registro en HETNA CnC")}&body=${encodeURIComponent(mensajeRecordatorio(p))}`}>
                Pedir por correo que termine su alta
              </a>
            </Button>
          )}
        </div>
      )}

      {hayDetalle && (
        <>
          <div className="px-6 py-4">
            <Button variant="transparent" size="small" onClick={() => setDetalle((v) => !v)} className="text-ui-fg-interactive">
              {detalle ? "Ocultar detalles ↑" : "Ver servicios, máquinas y fotos ↓"}
            </Button>
          </div>
          {detalle && (
            <div className="flex flex-col gap-2 px-6 py-4">
              {!!servicios.length && <Text size="small"><span className="text-ui-fg-subtle">Servicios:</span> {servicios.join(", ")}</Text>}
              {!!materiales.length && <Text size="small"><span className="text-ui-fg-subtle">Materiales:</span> {materiales.join(", ")}</Text>}
              {p.maquinas && <Text size="small"><span className="text-ui-fg-subtle">Máquinas:</span> {p.maquinas}</Text>}
              {p.capacidad && <Text size="small"><span className="text-ui-fg-subtle">Capacidad:</span> {p.capacidad}</Text>}
              {p.portafolio && (
                <Text size="small">
                  <span className="text-ui-fg-subtle">Portafolio:</span>{" "}
                  <a href={p.portafolio} target="_blank" rel="noreferrer" className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover">{p.portafolio}</a>
                </Text>
              )}
              {p.comentarios && <Text size="small" className="whitespace-pre-line"><span className="text-ui-fg-subtle">Comentarios:</span> {p.comentarios}</Text>}
              {p.origen && <Text size="small" className="text-ui-fg-subtle">Origen: {p.origen}</Text>}
              {p.fotos.length > 0 && (
                <Text size="small">
                  <span className="text-ui-fg-subtle">Fotos (liga de 1 hora):</span>{" "}
                  {p.fotos.map((f, i) => (
                    <span key={i}>
                      {f.url ? <a href={f.url} target="_blank" rel="noreferrer" className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover">⬇ {f.nombre}</a> : `${f.nombre} (no disponible)`}
                      {i < p.fotos.length - 1 ? " · " : ""}
                    </span>
                  ))}
                </Text>
              )}
            </div>
          )}
        </>
      )}

      <div className="flex flex-wrap gap-2 px-6 py-4">
        {p.estado !== "contactado" && (
          <Button variant="secondary" size="small" disabled={ocupado} onClick={() => cambiarEstado("contactado")}>Marcar contactado</Button>
        )}
        {p.estado !== "registrado" && (
          <Button variant="primary" size="small" disabled={ocupado} onClick={() => cambiarEstado("registrado")}>Marcar registrado</Button>
        )}
        {p.estado !== "descartado" && (
          <Button variant="danger" size="small" disabled={ocupado} onClick={() => cambiarEstado("descartado")}>Descartar</Button>
        )}
        {p.estado !== "nuevo" && (
          <Button variant="secondary" size="small" disabled={ocupado} onClick={() => cambiarEstado("nuevo")}>Regresar a nuevo</Button>
        )}
      </div>
    </Container>
  )
}

export default function TalleresNuevosPage() {
  const [estado, setEstado] = useState<string>("nuevo")
  const [lista, setLista] = useState<Prospecto[] | null>(null)
  const [totales, setTotales] = useState<Record<string, number>>({})
  const [error, setError] = useState("")

  const cargar = useCallback(async () => {
    setError("")
    try {
      const filtro = estado === "todos" ? "" : estado
      const d = await api<{ prospectos: Prospecto[]; totales: Record<string, number> }>(filtro ? `?estado=${filtro}` : "")
      setLista(d.prospectos)
      setTotales(d.totales || {})
    } catch (e) {
      setError((e as Error).message)
    }
  }, [estado])

  useEffect(() => {
    setLista(null)
    void cargar()
  }, [cargar])

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-y-1 px-6 py-4">
        <Heading level="h1">Talleres nuevos</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Talleres que llenaron el formulario "Únete a la red" en el sitio. Todavía no tienen cuenta en el panel de taller — contáctalos
          para que la creen, o márcalos como ya registrados en cuanto veas que lo hicieron.
        </Text>
      </div>

      <div className="px-6 py-4">
        <Tabs value={estado} onValueChange={setEstado}>
          <Tabs.List>
            {ESTADOS.map((e) => (
              <Tabs.Trigger key={e.v} value={e.v}>
                {e.t}{e.v !== "todos" && totales[e.v] ? ` (${totales[e.v]})` : ""}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs>
      </div>

      <div className="flex flex-col gap-y-3 bg-ui-bg-subtle px-6 py-4">
        {error ? (
          <Text className="text-ui-fg-error">{error}</Text>
        ) : !lista ? (
          <Text size="small" className="text-ui-fg-subtle">Cargando…</Text>
        ) : lista.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">No hay registros en esta lista.</Text>
        ) : (
          lista.map((p) => <Tarjeta key={p.id} p={p} alCambiar={() => void cargar()} />)
        )}
      </div>
    </Container>
  )
}

export const config: RouteConfig = {
  label: "Talleres nuevos",
  nested: "/verificaciones",
  icon: Buildings,
}

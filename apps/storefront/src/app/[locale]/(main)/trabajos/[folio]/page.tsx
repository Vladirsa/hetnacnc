import { VolverTrabajos } from "@/components/hetna/trabajos/VolverTrabajos"
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { cookies } from "next/headers"
import { noExiste } from "@/lib/helpers/no-existe"

import { retrieveCustomer } from "@/lib/data/customer"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { cobraSiempreHetna, textosCobro } from "@/lib/hetna/cobro-fabricacion"
import { diasRestantes, lugarTrabajo, tituloTrabajo, trabajoPorFolio, type TrabajoPublico } from "@/lib/trabajos/datos"
import { FICHA_RESERVADA, conDatosParaCotizar, ideaPublica, partirDescripcion, type FichaFila } from "@/lib/trabajos/descripcion"

// Con sesión (5 dic 2026): el detalle depende de quién lo ve, ya no se guarda en caché
// Ronda 20 (gaby): el marcador interno no se muestra tal cual
const sinMarcas = (x: string) => x.replace(/\[(dato de )?contacto oculto\]/g, "(dato de contacto oculto por privacidad)")

export const dynamic = "force-dynamic"

const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

/**
 * ¿Quién lo ve? (Vlado, 5 dic 2026: sin sesión no se ven los detalles; 24 dic: las
 * medidas y la cantidad sí). Al taller con sesión, además, el botón lo lleva a su panel.
 */
async function sesion(): Promise<{ cliente: boolean; taller: boolean }> {
  const [cliente, taller] = await Promise.all([retrieveCustomer().then(Boolean, () => false), sesionTaller()])
  return { cliente, taller }
}

// La sesión del panel vive en la cookie del mismo dominio; se pregunta al backend
async function sesionTaller(): Promise<boolean> {
  try {
    const galletas = (await cookies()).getAll().map((c) => `${c.name}=${c.value}`).join("; ")
    if (!galletas) return false
    const r = await fetch(`${BACKEND}/vendor/sellers/me?fields=id`, { headers: { cookie: galletas }, cache: "no-store" })
    return r.ok
  } catch {
    return false
  }
}

async function generateMetadataEs({
  params,
}: {
  params: Promise<{ folio: string }>
}): Promise<Metadata> {
  const { folio } = await params
  const t = await trabajoPorFolio(folio)
  if (!t) return { title: "Trabajo no encontrado", robots: { index: false } }
  const lugar = lugarTrabajo(t)
  return {
    alternates: { canonical: `https://hetnacnc.com/mx/trabajos/${t.folio}` },
    title: `${tituloTrabajo(t)}${lugar ? ` en ${lugar}` : ""} · ${t.folio}`,
    description: (ideaPublica(partirDescripcion(sinMarcas(t.descripcion || "")).idea) || [t.servicio, t.material, t.ciudad || t.estado_mx].filter(Boolean).join(" · ")).replace(/\s+/g, " ").slice(0, 155),
    // Un trabajo cerrado ya no le sirve a nadie que llegue de Google: se
    // sigue viendo (para no romper ligas compartidas) pero sale del índice.
    robots: t.estado === "abierta" ? { index: true, follow: true } : { index: false, follow: true },
  }
}

// Datos del trabajo que no vienen en la descripción del asistente
const EXTRA: [keyof TrabajoPublico, string][] = [
  ["fecha", "Lo necesita para"],
  ["frecuencia", "Frecuencia"],
  ["acepta_envio", "Envío por paquetería"],
]

const fechaCorta = (x: string) => new Date(x).toLocaleDateString("es-MX", { day: "numeric", month: "short" })

export default async function TrabajoPage({ params }: { params: Promise<{ folio: string; locale?: string }> }) {
  const { folio, locale } = await params
  const t = await trabajoPorFolio(folio)
  if (!t) noExiste()

  const [{ cliente, taller }, cobraHetna] = await Promise.all([sesion(), cobraSiempreHetna()])
  const conSesion = cliente || taller
  const dias = diasRestantes(t)
  const lugar = lugarTrabajo(t)
  const abierta = t.estado === "abierta"
  const d = partirDescripcion(sinMarcas(t.descripcion || ""))
  const idea = conSesion ? d.idea : ideaPublica(d.idea)

  // Ficha: lo que contestó el cliente en el asistente o, si escribió a mano, los campos del formulario
  const base: FichaFila[] = d.ficha.length
    ? [...d.ficha]
    : ([
        ["Servicio", t.servicio],
        ["Material", t.material],
      ] as [string, string][])
        .filter(([, v]) => v)
        .map(([etiqueta, valor]) => ({ etiqueta, valor }))
  const ficha: (FichaFila & { falta?: boolean })[] = conDatosParaCotizar(base, t, d.idea)
  for (const [k, etiqueta] of EXTRA) if (t[k]) ficha.push({ etiqueta, valor: String(t[k]) })
  const maquina = d.ficha.find((f) => f.etiqueta === "Máquina")?.valor
  // Si el cliente reservó su descripción (o pidió confidencialidad), sus medidas y cantidad tampoco se enseñan sin cuenta
  const reservado = (etiqueta: string) =>
    !conSesion && (FICHA_RESERVADA.has(etiqueta) || (!!t.descripcion_restringida && (etiqueta === "Medidas" || etiqueta === "Cantidad")))
  // Quien ya tiene cuenta entra directo al formulario de este trabajo; los demás se registran y llegan ahí al terminar
  const ligaPanel = abierta ? `/seller/solicitudes?cotizar=${encodeURIComponent(t.folio)}` : "/seller/solicitudes"
  const ligaRegistro = abierta ? `/talleres/unete?trabajo=${encodeURIComponent(t.folio)}` : "/talleres/unete"
  // El servicio ya va en el título; aquí la máquina y si acepta envío
  const etiquetas = [maquina, t.acepta_envio && /s[ií]/i.test(t.acepta_envio) ? "Acepta envío" : ""]
    .filter((x): x is string => !!x)
    .filter((x, i, a) => a.indexOf(x) === i)

  return (
    <main className="mx-auto w-full max-w-[1100px] px-4 py-8">
      <VolverTrabajos pais={locale || "mx"} />

      {/* Encabezado con la marca: folio, estado, título y lo esencial de un vistazo */}
      <header className="relative mt-3 overflow-hidden rounded-3xl bg-[#142033] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "28px 28px" }}
          aria-hidden
        />
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#C2560A] opacity-30 blur-3xl" aria-hidden />
        <div className="relative p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold sm:text-sm">
            <span className="rounded-full bg-white/10 px-3 py-1 tracking-wide"><TS>Solicitud</TS> <TS>{t.folio}</TS></span>
            {abierta ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1E7B3A] px-3 py-1">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" aria-hidden />
                <TS>Recibiendo propuestas</TS>
              </span>
            ) : (
              <span className="rounded-full bg-white/15 px-3 py-1 text-white/80">
                <TS>{t.estado === "asignada" ? "El cliente ya eligió taller" : "Ya no recibe propuestas"}</TS>
              </span>
            )}
            {t.modalidad === "restringida" && <span className="rounded-full bg-white/10 px-3 py-1"><TS>🔐 Licitación restringida</TS></span>}
          </div>

          <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">{tituloTrabajo(t)}</h1>
          {lugar && <p className="mt-2 text-white/80"><TS>📍 Entrega en</TS> <span className="font-semibold text-white"><TS>{lugar}</TS></span></p>}

          {etiquetas.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {etiquetas.map((e) => (
                <li key={e} className="rounded-lg border border-white/20 bg-white/5 px-3 py-1 text-sm font-semibold"><TS>{e}</TS></li>
              ))}
            </ul>
          )}

          {/* En celular la columna del taller queda hasta abajo: el botón va aquí, a la vista */}
          {abierta && (
            <div className="mt-5 lg:hidden" data-testid="cotizar-arriba">
              {taller ? (
                <a href={ligaPanel} className="block rounded-xl bg-[#C2560A] px-5 py-3.5 text-center text-lg font-bold text-white" data-evento="clic_cotizar_trabajo">
                  <TS>Cotizar este trabajo</TS>
                </a>
              ) : (
                <>
                  <LocalizedClientLink href={ligaRegistro} className="block rounded-xl bg-[#C2560A] px-5 py-3.5 text-center text-lg font-bold text-white" data-evento="clic_cotizar_trabajo">
                    <TS>Cotizar este trabajo</TS>
                  </LocalizedClientLink>
                  <p className="mt-2 text-center text-sm text-white/80">
                    <TS>Registro gratis. Tu primera propuesta no pide tarjeta.</TS>
                  </p>
                  <a href={ligaPanel} className="block py-2 text-center text-sm font-semibold text-white underline">
                    <TS>Ya tengo cuenta de taller</TS>
                  </a>
                </>
              )}
            </div>
          )}
        </div>

        <dl className="relative grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/15 text-center">
          <div className="px-2 py-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-white/60"><TS>Cierra</TS></dt>
            <dd className="mt-0.5 text-lg font-extrabold sm:text-xl">
              <TS>{!abierta ? "Cerrada" : dias === null ? "Abierta" : dias === 0 ? "Hoy" : dias === 1 ? "En 1 día" : `En ${dias} días`}</TS>
            </dd>
          </div>
          <div className="px-2 py-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-white/60"><TS>Propuestas</TS></dt>
            <dd className="mt-0.5 text-lg font-extrabold sm:text-xl">{t.propuestas || 0}</dd>
          </div>
          <div className="px-2 py-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-white/60"><TS>Publicada</TS></dt>
            <dd className="mt-0.5 text-lg font-extrabold sm:text-xl">{t.creada ? fechaCorta(t.creada) : "—"}</dd>
          </div>
        </dl>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid content-start gap-6">
          {/* Lo que pidió el cliente, con sus palabras */}
          <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6 sm:p-7">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2560A]"><TS>Lo que necesita el cliente</TS></h2>
            {idea ? (
              <blockquote className="mt-3 border-l-4 border-[#C2560A] pl-4 text-lg leading-relaxed text-[#142033] whitespace-pre-line">
                <TS>{idea}</TS>
              </blockquote>
            ) : (
              <p className="mt-3 text-[#44433D]">
                <TS>{t.descripcion_restringida
                  ? "🔒 El cliente reservó la descripción completa para los talleres que autorice. Pide acceso desde tu panel."
                  : "El cliente llenó la ficha del trabajo; abajo están los datos."}</TS>
              </p>
            )}
            {conSesion && d.clienteNoTecnico && (
              <p className="mt-4 rounded-xl bg-[#FFF6EE] px-4 py-3 text-sm text-[#5A2E0A]">
                <TS>💬 El cliente no es técnico: confirma con él material y medidas antes de mandar tu precio.</TS>
              </p>
            )}
            {conSesion && t.presupuesto && (
              <p className="mt-4 text-sm text-[#40403A]"><b><TS>Presupuesto del cliente:</TS></b> <TS>{t.presupuesto}</TS></p>
            )}
          </section>

          {/* Ficha del trabajo en tarjetas */}
          {ficha.length > 0 && (
            <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6 sm:p-7">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2560A]"><TS>Ficha del trabajo</TS></h2>
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {ficha.map((f) => {
                  const oculto = reservado(f.etiqueta)
                  return (
                    <div key={f.etiqueta} className="rounded-2xl border border-[#EFEDE6] bg-[#FBFAF6] p-4">
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#6B675C]"><TS>{f.etiqueta}</TS></dt>
                      <dd className={`mt-1 font-bold leading-snug ${oculto || f.falta ? "text-[#6B675C]" : "text-[#142033]"}`}>
                        <TS>{oculto ? "🔒 Con cuenta gratis" : f.valor}</TS>
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </section>
          )}

          {/* Notas técnicas del asistente: sólo para quien tiene cuenta */}
          {conSesion && (d.hojas || d.parametros || d.archivos.length > 0) && (
            <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6 sm:p-7">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2560A]"><TS>Notas técnicas para el taller</TS></h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {d.archivos.map((a) => (
                  <div key={a.etiqueta} className="rounded-2xl bg-[#F3F6FA] p-4">
                    <p className="break-all text-sm font-extrabold text-[#142033]">📄 {a.etiqueta}</p>
                    <p className="mt-1 text-sm text-[#40403A]">{a.valor}</p>
                  </div>
                ))}
                {d.hojas && (
                  <div className="rounded-2xl bg-[#F3F6FA] p-4">
                    <p className="text-sm font-extrabold text-[#142033]"><TS>📐 Material en hoja</TS></p>
                    <p className="mt-1 text-sm text-[#40403A]"><TS>{d.hojas}</TS></p>
                  </div>
                )}
                {d.parametros && (
                  <div className="rounded-2xl bg-[#F3F6FA] p-4">
                    <p className="text-sm font-extrabold text-[#142033]"><TS>⚙️ Parámetros de arranque</TS></p>
                    <p className="mt-1 text-xs text-[#6B675C]"><TS>{d.parametros.maquina}</TS></p>
                    <p className="mt-1 text-sm text-[#40403A]"><TS>{d.parametros.valores}</TS></p>
                    <LocalizedClientLink href="/calculadora-cnc" className="mt-2 inline-block text-sm font-semibold text-[#C2560A] underline">
                      <TS>Ajustarlos en la Calculadora CNC →</TS>
                    </LocalizedClientLink>
                  </div>
                )}
              </div>
            </section>
          )}

          {conSesion && (t.preguntas || []).length > 0 && (
            <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6 sm:p-7">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2560A]"><TS>Preguntas de talleres y respuestas del cliente</TS></h2>
              <ul className="mt-4 grid gap-3">
                {(t.preguntas || []).map((q, i) => (
                  <li key={i} className="rounded-2xl bg-[#FAF9F5] p-4 text-sm">
                    <p className="text-[#142033]">
                      <span className="font-bold"><TS>Pregunta:</TS></span> <TS>{q.pregunta}</TS>
                    </p>
                    <p className="mt-1 text-[#40403A]">
                      <span className="font-bold text-[#1E7B3A]"><TS>Cliente:</TS></span> <TS>{q.respuesta}</TS>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!conSesion && (
            <section className="rounded-3xl border-2 border-dashed border-[#E7E4DC] bg-[#FBFAF6] p-6">
              <p className="font-extrabold text-[#142033]"><TS>🔒 Archivos, preguntas y fechas: con cuenta de taller</TS></p>
              <p className="mt-1 text-sm text-[#44433D]">
                <TS>Los planos, las preguntas y para cuándo lo necesita los ves desde tu panel. Registrar tu taller es gratis.</TS>
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <LocalizedClientLink href={ligaRegistro} className="rounded-xl bg-[#142033] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110">
                  <TS>Registrar mi taller</TS>
                </LocalizedClientLink>
                {/* El panel del taller no vive bajo /mx */}
                <a href={ligaPanel} className="rounded-xl border-2 border-[#C2560A] px-5 py-2 text-sm font-semibold text-[#C2560A] hover:bg-[#FFF3EC]">
                  <TS>Ya tengo cuenta de taller</TS>
                </a>
              </div>
            </section>
          )}
        </div>

        {/* Columna para el taller: siempre a la vista en computadora */}
        <aside className="grid content-start gap-4 lg:sticky lg:top-24 lg:self-start">
          <section className="overflow-hidden rounded-3xl border border-[#E7E4DC] bg-white shadow-[0_12px_32px_-18px_rgba(20,32,51,0.45)]">
            <div className="bg-[#C2560A] px-6 py-4 text-white">
              <p className="text-xs font-bold uppercase tracking-wider text-white/80"><TS>¿Eres taller?</TS></p>
              <p className="mt-0.5 text-xl font-extrabold leading-tight">
                <TS>{abierta ? "Manda tu propuesta" : "Recibe trabajos como este"}</TS>
              </p>
            </div>
            <div className="p-6">
              <ul className="grid gap-2 text-sm text-[#2B2A26]">
                <li><TS>✓ Pones tu precio y tu tiempo de entrega</TS></li>
                <li><TS>{textosCobro(cobraHetna).tallerSiTeElige}</TS></li>
                <li><TS>✓ Registro gratis; tu primera propuesta no pide tarjeta</TS></li>
              </ul>
              {taller ? (
                <a href={ligaPanel} className="mt-5 block rounded-xl bg-[#C2560A] px-5 py-3 text-center font-semibold text-white hover:brightness-110" data-evento="clic_cotizar_trabajo">
                  <TS>{abierta ? "Cotizar este trabajo" : "Ver trabajos en mi panel"}</TS>
                </a>
              ) : (
              <>
              <LocalizedClientLink
                href={ligaRegistro}
                className="mt-5 block rounded-xl bg-[#C2560A] px-5 py-3 text-center font-semibold text-white hover:brightness-110"
                data-evento="clic_cotizar_trabajo"
              >
                <TS>{abierta ? "Regístrate gratis y cotiza" : "Regístrate gratis"}</TS>
              </LocalizedClientLink>
              <a href={ligaPanel} className="mt-3 block text-center text-sm font-semibold text-[#142033] underline">
                <TS>{abierta ? "¿Ya tienes cuenta? Cotizar este trabajo" : "¿Ya tienes cuenta? Ver trabajos en mi panel"}</TS>
              </a>
              </>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-[#E7E4DC] bg-[#FBFAF6] p-6">
            <h2 className="text-lg font-extrabold text-[#142033]"><TS>¿Necesitas algo parecido?</TS></h2>
            <p className="mt-1 text-sm text-[#44433D]">
              <TS>Publica tu trabajo gratis. Los talleres te mandan propuestas, comparas y pagas protegido en HETNA.</TS>
            </p>
            <LocalizedClientLink
              href={`/cotizar${t.servicio ? `?servicio=${encodeURIComponent(t.servicio)}` : ""}`}
              className="mt-4 inline-block rounded-xl border-2 border-[#142033] px-5 py-2.5 font-semibold text-[#142033] hover:bg-white"
            >
              <TS>Publicar mi trabajo</TS>
            </LocalizedClientLink>
          </section>

          <p className="px-2 text-xs text-[#6B675C]">
            <TS>Los datos del cliente y sus archivos sólo los ven los talleres registrados, desde su panel.</TS>
          </p>
        </aside>
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}

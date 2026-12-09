import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { FormLatam } from "@/components/hetna/latam/FormLatam"
import { PAISES_LATAM, paisPorClave, rutaPais } from "@/components/hetna/latam/paises"
import { QuitarPerfil } from "@/components/hetna/taller/SolicitudDirectorio"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { NOMBRE_TIPO, directorioPais } from "@/lib/hetna/directorio"
import { conteoLatam } from "@/lib/hetna/latam"
import { EMPRESA, ligaWhatsApp } from "@/lib/hetna/empresa"

// Página de pre-registro de un país (fase 5): /latinoamerica/<país>, /espana y
// /estados-unidos. A ella llevan las publicaciones de cada mercado
// (lib/latam-campana en la API) y las búsquedas "talleres CNC en <país>".

export function metaPais(pais: string): Metadata {
  const p = paisPorClave(pais)
  if (!p) return {}
  return {
    alternates: { canonical: `https://hetnacnc.com${rutaPais(p.clave)}` },
    title: { absolute: `HETNA CNC en ${p.nombre}: talleres de corte láser, router y plasma` },
    description: `HETNA CNC se prepara para abrir en ${p.nombre}. Talleres de router, láser y plasma: apúntate como fundador. Clientes: te avisamos al abrir.`,
  }
}

export async function PaginaPais({ pais }: { pais: string }) {
  const p = paisPorClave(pais)
  if (!p) notFound()
  // Empresas CNC del país que encontró el buscador (hoja de prospectos, en vivo):
  // cada noche que encuentra más, aparecen aquí solas. Sólo datos públicos.
  const [conteos, empresas] = await Promise.all([conteoLatam(), directorioPais(p.nombre, ...(p.en_hoja || []))])
  const conteo = conteos[p.clave]
  const total = conteo ? conteo.talleres + conteo.clientes : 0
  return (
    <main className="w-full bg-[#FAF9F6]">
      <section className="bg-[#142033] text-white">
        <div className="mx-auto max-w-[1000px] px-4 py-14 lg:px-6">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#F2A25F]"><TS>{p.bandera}</TS> <TS>Muy pronto en</TS> <TS>{p.nombre}</TS></p>
          <h1 className="mt-2 max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl"><TS>HETNA CNC llega a</TS> <TS>{p.nombre}</TS></h1>
          <p className="mt-4 max-w-2xl text-lg text-white/75">
            <TS>La red de talleres de router, láser y plasma de México se prepara para abrir en</TS> <TS>{p.nombre}</TS>
            <TS>{p.ciudades.length ? ` (${p.ciudades.slice(0, 3).join(", ")} y más)` : ""}</TS><TS>. Abrimos primero donde más talleres y clientes se registren.</TS>
          </p>
          {/* Ronda 14: un taller de Querétaro no sabía si esto era para él */}
          <p className="mt-4 max-w-2xl rounded-xl bg-white/10 px-4 py-3 text-sm text-white/90">
            <TS>¿Tu taller está en México? Esta página es para talleres y clientes de otros países. Por ahora cada taller recibe las solicitudes de clientes de su propio país; si quieres atender a un cliente del extranjero, escríbenos y lo revisamos contigo.</TS>{" "}
            <a href="/mx/talleres/unete" className="inline-flex min-h-[40px] items-center font-semibold text-[#F2A25F] underline"><TS>Regístrate en la red de México</TS></a>
          </p>
          {p.nota && <p className="mt-3 max-w-2xl text-base font-semibold text-[#F2C9A5]"><TS>{p.nota}</TS></p>}
          {empresas.length > 0 && (
            <p className="mt-3 text-sm text-white/80">
              <TS>Ya ubicamos</TS> <TS>{empresas.length}</TS> <TS>{empresas.length === 1 ? "empresa CNC" : "empresas CNC"}</TS> <TS>en</TS> <TS>{p.nombre}</TS>.<TS>{" "}</TS>
              <a href="#directorio" className="font-semibold text-[#F2A25F] underline"><TS>Ver la lista</TS></a>
            </p>
          )}
          {total > 0 && (
            <p className="mt-3 text-sm text-[#F2C9A5]">
              <TS>Ya</TS> <TS>{total === 1 ? "hay 1 registro" : `hay ${total} registros`}</TS> <TS>en</TS> <TS>{p.nombre}</TS>
              <TS>{conteo?.talleres ? ` (${conteo.talleres} ${conteo.talleres === 1 ? "taller" : "talleres"})` : ""}</TS>.
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1000px] gap-6 px-4 py-12 lg:grid-cols-[1fr_minmax(0,460px)] lg:px-6">
        <div className="grid content-start gap-4">
          {p.cotizador && (
            <div className="rounded-2xl border border-[#BFE3CC] bg-[#E6F4EA] p-5">
              <p className="font-bold text-[#0F5C2A]"><TS>📱 El Cotizador para talleres ya funciona en</TS> <TS>{p.nombre}</TS></p>
              <p className="mt-1 text-sm text-[#1E4D2B]">
                <TS>Con</TS> <TS>{p.cotizador}</TS><TS>: cotiza desde DXF, STL o STEP con tus costos, manda PDF por WhatsApp y controla tu taller.</TS>
              </p>
              <LocalizedClientLink href="/servicios/cotizador-cnc" className="mt-2 inline-block text-sm font-semibold text-[#0F5C2A] underline">
                <TS>Conocer el Cotizador →</TS>
              </LocalizedClientLink>
            </div>
          )}
          <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
            <p className="font-bold text-[#142033]"><TS>Si tienes un taller CNC</TS></p>
            <p className="mt-1 text-sm text-[#6B675C]">
              <TS>Apúntate como taller fundador: cuando abramos</TS> <TS>{p.nombre}</TS><TS>, recibes antes que nadie las solicitudes de fabricación de tu país, con el archivo revisado y precio estimado.</TS>
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
            <p className="font-bold text-[#142033]"><TS>Si necesitas piezas</TS></p>
            <p className="mt-1 text-sm text-[#6B675C]"><TS>Corte láser, router, plasma, lámina con doblez e impresión 3D: subes tu archivo y varios talleres te mandan su propuesta.</TS></p>
          </div>
          <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
            <p className="font-bold text-[#142033]"><TS>Gratis desde hoy</TS></p>
            <ul className="mt-1 grid gap-1 text-sm">
              <li><LocalizedClientLink href="/calculadora-cnc" className="text-[#C2560A] underline"><TS>Calculadora CNC</TS></LocalizedClientLink> <TS>(velocidades y avances)</TS></li>
              <li><LocalizedClientLink href="/disenar" className="text-[#C2560A] underline"><TS>Diseños para láser y router</TS></LocalizedClientLink> <TS>(cajas, letreros, llaveros)</TS></li>
              <li><LocalizedClientLink href="/herramientas-cnc" className="text-[#C2560A] underline"><TS>CAM 2D y 3D</TS></LocalizedClientLink></li>
            </ul>
          </div>
        </div>
        <div id="apuntate" className="scroll-mt-20 rounded-3xl border border-[#E7E4DC] bg-white p-6">
          <h2 className="text-xl font-extrabold text-[#142033]"><TS>Apúntate en</TS> <TS>{p.nombre}</TS></h2>
          <p className="mb-4 mt-1 text-sm text-[#6B675C]"><TS>Sin costo. Te avisamos primero cuando abramos.</TS></p>
          <FormLatam paisInicial={p.clave} />
        </div>
      </section>

      {empresas.length > 0 && (
        <section id="directorio" className="mx-auto max-w-[1000px] scroll-mt-20 px-4 pb-12 lg:px-6">
          <h2 className="text-2xl font-extrabold text-[#142033]"><TS>Empresas CNC en</TS> <TS>{p.nombre}</TS></h2>
          <p className="mt-1 max-w-3xl text-sm text-[#6B675C]">
            <TS>Talleres, proveedores e instructores de</TS> <TS>{p.nombre}</TS> <TS>que todavía no forman parte de HETNA. Son perfiles no reclamados:
            los datos son públicos y vienen del sitio web de cada empresa. ¿Es la tuya?</TS><TS>{" "}</TS>
            <a href="#apuntate" className="font-semibold text-[#C2560A] underline"><TS>Apúntate como fundador</TS></a>.
          </p>
          {/* Ronda 14: 71 perfiles en fila hacían la página de 13,000 px: 6 y el resto plegado */}
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {empresas.slice(0, 6).map((e) => (
              <li key={e.slug} className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
                <p className="font-bold text-[#142033]"><TS>{e.empresa}</TS></p>
                <p className="mt-0.5 text-xs text-[#6B675C]">
                  <TS>{NOMBRE_TIPO[e.tipo]}</TS>
                  <TS>{e.ciudad ? ` · ${e.ciudad}` : ""}</TS> · <span className="rounded-full bg-[#F1F0EC] px-2 py-0.5"><span className="whitespace-nowrap"><TS>Perfil no reclamado</TS></span></span>
                </p>
                {e.servicios && <p className="mt-2 line-clamp-3 text-sm text-[#40403A]"><TS>{e.servicios}</TS></p>}
                <div className="mt-2 text-xs">
                  <QuitarPerfil slug={e.slug} />
                </div>
              </li>
            ))}
          </ul>
          {empresas.length > 6 && (
            <details className="mt-3">
              <summary className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-[#142033] px-4 font-semibold text-[#142033]">
                <TS>{`Ver todas (${empresas.length})`}</TS>
              </summary>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {empresas.slice(6).map((e) => (
              <li key={e.slug} className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
                <p className="font-bold text-[#142033]"><TS>{e.empresa}</TS></p>
                <p className="mt-0.5 text-xs text-[#6B675C]">
                  <TS>{NOMBRE_TIPO[e.tipo]}</TS>
                  <TS>{e.ciudad ? ` · ${e.ciudad}` : ""}</TS> · <span className="rounded-full bg-[#F1F0EC] px-2 py-0.5"><span className="whitespace-nowrap"><TS>Perfil no reclamado</TS></span></span>
                </p>
                {e.servicios && <p className="mt-2 line-clamp-3 text-sm text-[#40403A]"><TS>{e.servicios}</TS></p>}
                <div className="mt-2 text-xs">
                  <QuitarPerfil slug={e.slug} />
                </div>
              </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {/* Ronda 15: sólo lo que dice el código (pre-registro, aún sin abrir aquí); lo demás, que escriban */}
      <section className="mx-auto max-w-[1000px] px-4 pb-8 lg:px-6">
        <details className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
          <summary className="cursor-pointer font-semibold text-[#142033]"><TS>¿Puedo atender clientes fuera de México desde mi taller?</TS></summary>
          <p className="mt-2 text-sm text-[#40403A]">
            <TS>{`HETNA CNC todavía no abre en ${p.nombre}: por ahora es un pre-registro y te avisamos al abrir. Si tienes un caso concreto (envíos, facturación o un cliente en otro país), escríbenos y lo vemos contigo:`}</TS>{" "}
            <a href={ligaWhatsApp("Hola, tengo una duda sobre atender clientes fuera de México")} className="text-[#B34D07] underline">WhatsApp {EMPRESA.whatsappVisible}</a>
            {" · "}
            <a href={`mailto:${EMPRESA.correo}`} className="text-[#B34D07] underline">{EMPRESA.correo}</a>
          </p>
        </details>
      </section>

      <section className="mx-auto max-w-[1000px] px-4 pb-12 lg:px-6">
        <p className="text-sm text-[#6B675C]">
          <TS>Otros países:</TS><TS>{" "}</TS>
          {PAISES_LATAM.filter((x) => x.clave !== p.clave).map((x, i) => (
            <span key={x.clave}>
              <TS>{i ? " · " : ""}</TS>
              <a href={rutaPais(x.clave)} className="underline"><TS>{x.bandera}</TS> <TS>{x.nombre}</TS></a>
            </span>
          ))}
        </p>
      </section>
    </main>
  )
}

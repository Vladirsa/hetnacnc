import type { ReactNode } from "react"

import { TS } from "@/i18n/TS"
import { idiomaServidor } from "@/i18n/servidor"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import type { TipoContrato } from "@/lib/hetna/legal/contratos/datos"
import { CONTRATOS, huellaVigente, trozos } from "@/lib/hetna/legal/contratos/texto"

const LIGA = "block min-h-[44px] py-2.5 text-[#B34D07] hover:underline"

function Texto({ t }: { t: string }) {
  return trozos(t).map((z, i) => {
    const x = z.href ? <LocalizedClientLink href={z.href}>{z.t}</LocalizedClientLink> : z.t
    return z.negrita ? <strong key={i}>{x}</strong> : <span key={i}>{x}</span>
  })
}

/** Fecha «2026-12-24» en el idioma de la página */
export async function fechaContrato(iso: string) {
  return new Intl.DateTimeFormat((await idiomaServidor()) === "en" ? "en-US" : "es-MX", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`))
}

/**
 * Texto completo de un contrato, el mismo que se firma (lib/hetna/legal/contratos).
 * `anexos` van al final y entran al índice.
 */
export async function ContratoPublico({ tipo, aviso, anexos = [] }: { tipo: TipoContrato; aviso?: ReactNode; anexos?: { id: string; titulo: string; contenido: ReactNode }[] }) {
  const en = (await idiomaServidor()) === "en"
  const { version, publicado } = CONTRATOS[tipo]
  const texto = CONTRATOS[tipo][en ? "en" : "es"]
  return (
    <>
      <p className="text-sm text-[#6B6A63]">
        <TS>Versión</TS> {version} · <TS>publicada el</TS> {await fechaContrato(publicado)}
      </p>
      <p className="text-base font-bold text-[#142033]">{texto.titulo}</p>
      <p>{texto.resumen}</p>
      {aviso}
      {en && <p className="text-sm italic text-[#6B6A63]">This translation is for your convenience. The Spanish text is the one you accept and the one that prevails.</p>}
      <p>
        <a href={`/api/contrato/pdf?tipo=${tipo}`} className="inline-flex min-h-[44px] items-center" download><TS>Descargar el contrato en PDF</TS></a>
      </p>

      <nav id="contenido" aria-label={en ? "Contents" : "Contenido"} className="not-prose my-6 scroll-mt-24 rounded-xl border border-[#E7E4DC] bg-white p-4">
        <p className="mb-2 text-sm font-bold text-[#142033]"><TS>Contenido</TS></p>
        <ol className="grid gap-x-4 text-sm sm:grid-cols-2">
          {texto.clausulas.map((c) => (
            <li key={c.id}><a href={`#${c.id}`} className={LIGA}>{c.titulo}</a></li>
          ))}
          {anexos.map((a) => (
            <li key={a.id}><a href={`#${a.id}`} className={LIGA}><TS>{a.titulo}</TS></a></li>
          ))}
        </ol>
      </nav>

      {texto.clausulas.map((c) => (
        <section key={c.id}>
          <h2 id={c.id} className="!mt-7 scroll-mt-24">{c.titulo}</h2>
          {c.bloques.map((b, i) =>
            typeof b === "string" ? (
              <p key={i}><Texto t={b} /></p>
            ) : (
              <ul key={i}>{b.lista.map((x) => <li key={x}><Texto t={x} /></li>)}</ul>
            )
          )}
          <VolverIndice />
        </section>
      ))}
      {anexos.map((a) => (
        <section key={a.id}>
          <h2 id={a.id} className="!mt-7 scroll-mt-24"><TS>{a.titulo}</TS></h2>
          {a.contenido}
          <VolverIndice />
        </section>
      ))}

      <p className="mt-6 break-words border-t border-[#E7E4DC] pt-4 text-xs text-[#6B6A63]">
        <TS>Huella del texto en español (SHA-256):</TS> <code className="break-all">{huellaVigente(tipo)}</code>.{" "}
        <TS>Es la misma que lleva tu constancia: sirve para comprobar que nadie cambió el texto.</TS>{" "}
        <a href={`/api/contrato/pdf?tipo=${tipo}&formato=txt`} download><TS>Descargar el texto exacto</TS></a>
      </p>
    </>
  )
}

// Ronda 19 (Elena): regresar al índice sin deslizar toda la página.
const VolverIndice = () => (
  <p className="not-prose mt-1 text-right">
    <a href="#contenido" className="inline-flex min-h-[44px] items-center text-sm font-semibold"><TS>↑ Volver al índice</TS></a>
  </p>
)

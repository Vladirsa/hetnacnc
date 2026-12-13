import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import { BotonPreferenciasCookies } from "@/components/hetna/AvisoCookies"
import { contactoPrivacidad, EMPRESA, responsableLegal, ubicacionEmpresa } from "@/lib/hetna/empresa"
import { avisoEn, avisoEs, HISTORIAL, type Bloque, type Datos } from "@/lib/hetna/legal/aviso-privacidad"
import { idiomaServidor } from "@/lib/helpers/idioma-servidor"

// El texto vive en src/lib/hetna/legal/aviso-privacidad.ts (español e inglés).
// Esta página solo elige el idioma y lo dibuja.

async function generateMetadataEs(): Promise<Metadata> {
  const en = (await idiomaServidor()) === "en"
  return en
    ? {
        alternates: { canonical: "https://hetnacnc.com/mx/aviso-de-privacidad" },
        title: "Privacy Notice",
        description:
          "HETNA CNC privacy notice: what personal data we collect, why, who we share it with, cookies, and how to exercise your rights in Mexico, the United States and Latin America.",
      }
    : {
        alternates: { canonical: "https://hetnacnc.com/mx/aviso-de-privacidad" },
        title: "Aviso de privacidad",
        description:
          "Aviso de privacidad de HETNA CNC: qué datos recabamos, para qué, con quién los compartimos, cookies y cómo ejercer tus derechos ARCO.",
      }
}

const datos = (en: boolean): Datos => ({
  responsable: responsableLegal(en ? "en" : "es"),
  domicilio: EMPRESA.domicilioCompleto || ubicacionEmpresa(),
  rfc: EMPRESA.rfc,
  correo: contactoPrivacidad(),
  whatsapp: EMPRESA.whatsappVisible,
  telefono: EMPRESA.telefonoVisible,
})

function Tabla({ cab, filas }: { cab: string[]; filas: string[][] }) {
  // Ronda 20 (elena): en el celular la tabla se cortaba a la derecha; ahí
  // se muestra como tarjetas apiladas.
  return (
    <>
    <div className="not-prose my-4 flex flex-col gap-3 md:hidden">
      {filas.map((f) => (
        <dl key={f[0]} className="m-0 rounded-xl border border-[#E7E4DC] p-3 text-sm">
          {f.map((c, i) => (
            <div key={i} className={i ? "mt-2" : ""}>
              <dt className="text-[12px] font-semibold uppercase text-[#6B675C]"><TS>{cab[i]}</TS></dt>
              <dd className={`m-0 ${i === 0 ? "font-medium text-[#142033]" : "text-[#40403A]"}`}><TS>{c}</TS></dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
    <div className="not-prose my-4 hidden overflow-x-auto rounded-xl border border-[#E7E4DC] md:block">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-[#FFFFFF] text-[#142033]">
          <tr>
            {cab.map((c) => (
              <th key={c} className="px-3 py-2 font-semibold"><TS>{c}</TS></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f[0]} className="border-t border-[#E7E4DC] align-top">
              {f.map((c, i) => (
                <td key={i} className={`px-3 py-2 ${i === 0 ? "font-medium text-[#142033]" : "text-[#40403A]"}`}><TS>{c}</TS></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  )
}

function Bloques({ bloques }: { bloques: Bloque[] }) {
  return (
    <>
      {bloques.map((b, i) => {
        if ("p" in b) return <p key={i}><TS>{b.p}</TS></p>
        if ("ul" in b)
          return (
            <ul key={i}>
              {b.ul.map((x) => (
                <li key={x}><TS>{x}</TS></li>
              ))}
            </ul>
          )
        if ("tabla" in b) return <Tabla key={i} cab={b.tabla.cab} filas={b.tabla.filas} />
        if ("nota" in b) return <p key={i} className="text-sm italic text-[#6B6A63]"><TS>{b.nota}</TS></p>
        return (
          <p key={i}>
            <BotonPreferenciasCookies className="rounded-lg border border-[#142033] px-4 py-2 text-sm font-semibold text-[#142033] hover:bg-[#142033] hover:text-white" />
          </p>
        )
      })}
    </>
  )
}

export default async function AvisoDePrivacidad() {
  const en = (await idiomaServidor()) === "en"
  const secciones = en ? avisoEn(datos(true)) : avisoEs(datos(false))

  return (
    <PaginaInfo
      etiqueta={en ? "Legal" : "Legal"}
      titulo={en ? "Privacy Notice" : "Aviso de privacidad"}
      resumen={
        en
          ? "How HETNA CNC collects, uses and protects your personal data in Mexico, the United States and Latin America."
          : "Cómo HETNA CNC recaba, usa y protege tus datos personales en México, Estados Unidos y Latinoamérica."
      }
    >
      <p className="text-sm text-[#6B6A63]">
        <TS>{en
          ? `Version ${EMPRESA.privacidadVersion} · Effective ${EMPRESA.privacidadVigencia.en}`
          : `Versión ${EMPRESA.privacidadVersion} · Vigente desde el ${EMPRESA.privacidadVigencia.es}`}</TS>
      </p>

      <nav id="contenido" aria-label={en ? "Contents" : "Contenido"} className="not-prose my-6 scroll-mt-24 rounded-xl border border-[#E7E4DC] bg-white p-4">
        <p className="mb-2 text-sm font-bold text-[#142033]"><TS>{en ? "Contents" : "Contenido"}</TS></p>
        <ol className="grid gap-1 text-sm sm:grid-cols-2">
          {secciones.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="text-[#B34D07] hover:underline"><TS>{s.titulo}</TS></a>
            </li>
          ))}
        </ol>
      </nav>

      {secciones.map((s) => (
        <section key={s.id} id={s.id} className="scroll-mt-24">
          <h2><TS>{s.titulo}</TS></h2>
          <Bloques bloques={s.bloques} />
          <VolverIndice en={en} />
        </section>
      ))}

      <h2><TS>{en ? "Version history" : "Historial de versiones"}</TS></h2>
      <ul>
        {HISTORIAL.map((h) => (
          <li key={h.version}>
            <TS>{h.version}</TS> · <TS>{h.fecha}</TS>
            <TS>{" · "}</TS>
            {en ? h.cambioEn : h.cambio}
          </li>
        ))}
      </ul>
    </PaginaInfo>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}

// Ronda 19 (Elena): el aviso mide unos 18,000 px en celular y no había forma
// de regresar al índice sin deslizar a mano.
function VolverIndice({ en }: { en: boolean }) {
  return (
    <p className="not-prose mt-3 text-right">
      <a href="#contenido" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#B34D07] hover:underline">
        {en ? "↑ Back to contents" : "↑ Volver al índice"}
      </a>
    </p>
  )
}

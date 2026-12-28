// Certificados del taller en la portada de su página. Antes el emisor y la fecha
// iban sólo en un «title», que en el celular no se puede ver.
import { TS } from "@/i18n/TS"
import { idiomaServidor } from "@/i18n/servidor"
import { type Certificado, datosCertificados, mesDeVigencia } from "@/lib/hetna/certificados"

export async function CertificadosTaller({ certificados, taller, handle }: { certificados: Certificado[]; taller: string; handle: string }) {
  if (!certificados.length) return null
  const en = (await idiomaServidor()) === "en"
  return (
    <section className="mt-3" aria-labelledby="certificados-taller">
      <h2 id="certificados-taller" className="text-xs font-bold uppercase tracking-wide text-[#1E7B3A]"><TS>Certificados que HETNA revisó</TS></h2>
      <ul className="mt-1.5 flex flex-wrap gap-2">
        {certificados.map((c) => (
          <li key={c.tipo + c.nombre} className="max-w-full rounded-xl border border-[#CFE3D6] bg-white px-3 py-1.5 text-sm">
            <span className="font-bold text-[#1E7B3A]">🎖 <TS>{c.nombre}</TS></span>
            <span className="block text-xs text-[#6B675C]">
              {c.emisor && <><TS>Emitido por</TS> {c.emisor} · </>}
              {c.vigencia ? <><TS>vigente hasta</TS> {mesDeVigencia(c.vigencia, en)}</> : <TS>sin fecha de vencimiento</TS>}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-[#6B675C]"><TS>HETNA revisó el documento y su fecha. La certificación la otorga el organismo que la emite.</TS></p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: taller,
            url: `https://hetnacnc.com/mx/talleres/${encodeURIComponent(handle)}`,
            hasCertification: datosCertificados(certificados),
          }).replace(/</g, "\\u003c"),
        }}
      />
    </section>
  )
}

// Certificados del taller que HETNA revisó (packages/api/src/lib/confianza.ts los
// copia al perfil). Se cuida aquí la fecha porque el perfil se guarda en caché y
// el servidor los quita una vez al día.

export type Certificado = { tipo: string; nombre: string; emisor: string | null; vigencia: string | null }

export const certificadosVigentes = (v: unknown, ahora = Date.now()): Certificado[] =>
  (Array.isArray(v) ? v : [])
    .filter((c) => c && typeof c.nombre === "string" && c.nombre && (!c.vigencia || new Date(c.vigencia).getTime() >= ahora - 86_400_000))
    .map((c) => ({ tipo: String(c.tipo || "otra"), nombre: c.nombre, emisor: c.emisor || null, vigencia: c.vigencia || null }))

/** «ISO 9001 (gestión de calidad)» -> «ISO 9001»: en tarjetas y tablas no cabe la explicación. */
export const certificadoCorto = (nombre: string) => nombre.replace(/\s*\([^)]*\)\s*$/, "") || nombre

/** «2027-03-05» -> «mar 2027» / «Mar 2027» */
export const mesDeVigencia = (vigencia: string, en = false) => {
  const d = new Date(`${vigencia.slice(0, 10)}T12:00:00Z`)
  return d.toLocaleDateString(en ? "en-US" : "es-MX", { month: "short", year: "numeric", timeZone: "UTC" })
}

/** Para los buscadores: https://schema.org/Certification dentro de la organización. */
export const datosCertificados = (certs: Certificado[]) =>
  certs.map((c) => ({
    "@type": "Certification",
    name: certificadoCorto(c.nombre),
    ...(c.emisor ? { issuedBy: { "@type": "Organization", name: c.emisor } } : {}),
    ...(c.vigencia ? { expires: c.vigencia } : {}),
  }))

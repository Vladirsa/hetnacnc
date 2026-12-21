// Datos oficiales de HETNA CNC. Se usan en Contacto, Quiénes somos y páginas legales.
// Cambia aquí y se actualiza en todo el sitio. Los campos vacíos no se muestran.
export const EMPRESA = {
  nombreComercial: "HETNA CNC",
  // Nombre o razón social del responsable (persona física o moral). PENDIENTE de Vlado.
  razonSocial: "Roberto Rivera Sánchez",
  // Tipo de persona del responsable. Cuando se constituya la persona moral, cambiar
  // a "moral", poner su razón social arriba y su RFC.
  tipoPersona: "física" as "física" | "moral",
  // RFC del responsable (publicado por decisión de Vlado, 29 nov 2026)
  rfc: "RISR830214R64",
  // Correo oficial único. PENDIENTE: mientras esté vacío se usa WhatsApp.
  correo: "contacto@hetnacnc.com",
  // Correo para solicitudes de datos personales (derechos ARCO, privacidad).
  // PENDIENTE de Vlado: crear p. ej. privacidad@hetnacnc.com. Vacío = usa `correo` o WhatsApp.
  correoPrivacidad: "contacto@hetnacnc.com",
  // Domicilio a mostrar. Mínimo ciudad y estado.
  ciudad: "Apizaco",
  estado: "Tlaxcala",
  // Domicilio del taller (publicado por decisión de Vlado, 29 nov 2026). Igual que en
  // el Perfil de Empresa de Google: nombre, dirección y teléfono deben coincidir.
  calle: "Francisco I. Madero 1000",
  colonia: "Col. Centro",
  codigoPostal: "90300",
  domicilioCompleto: "Francisco I. Madero 1000, Col. Centro, Apizaco, Tlax., C.P. 90300",
  // Perfil de Empresa en Google (reseñas). Calificación copiada a mano del perfil:
  // actualizarla cuando cambie (no inventar).
  googleMaps: "https://maps.app.goo.gl/2ohLhbSJsxPq7HBd8",
  googleCalificacion: "4.9",
  googleOpiniones: 16,
  // Fotos REALES del taller de Apizaco (en public/img/taller/). Vacío = no se muestra
  // la galería en Quiénes somos. No usar fotos generadas ni de internet.
  fotosTaller: [] as { src: string; alt: string }[],
  whatsapp: "522217076014",
  whatsappVisible: "+52 221 707 6014",
  // Teléfono de atención (llamadas)
  telefono: "522217076014",
  telefonoVisible: "+52 221 707 6014",
  horario: "Lunes a viernes de 9:00 a 18:00 h (hora del centro de México)",
  sitio: "https://hetnacnc.com",
  redes: [
    { nombre: "Facebook", url: "https://www.facebook.com/hetna.cnc" },
    { nombre: "Instagram", url: "https://www.instagram.com/hetna_cnc/" },
    { nombre: "TikTok", url: "https://www.tiktok.com/@hetna_cnc" },
    { nombre: "X", url: "https://x.com/CncHetna" },
    { nombre: "YouTube", url: "https://www.youtube.com/channel/UCw3eWFopDZAzKa4mRIM8YoQ" },
    { nombre: "LinkedIn", url: "https://www.linkedin.com/in/roberto-vladimir-rivera-sanchez-armas-9531a117b/" },
    { nombre: "Grupo Router CNC México", url: "https://www.facebook.com/groups/routercncmexico" },
  ],
  // Política de devoluciones. DEBE coincidir con Google Merchant Center
  // (Configuración › Envíos y devoluciones): si se cambia aquí, cambiarlo allá.
  diasDevolucion: 7, // días naturales desde la entrega, productos físicos sin uso
  diasLiberacion: 3, // días después de la entrega en que el pago al vendedor se libera solo (DIAS_LIBERACION de la API)
  diasReembolso: 10, // días naturales máximo para reembolsar, ya recibido y revisado el producto
  // Tiempo de entrega de compras en la tienda. Igual que en Merchant Center.
  entregaPreparacion: "3 a 5", // días hábiles para que el taller prepare el pedido
  entregaTransporte: "2 a 5", // días hábiles de paquetería
  entregaTotal: "5 a 10", // días hábiles en total
  // Envío estándar de la tienda: se cotiza en vivo con el código postal, sin tarifa
  // fija ni «gratis desde» (packages/api/src/lib/envio-hetna.ts). Igual en Merchant Center.
  actualizado: "7 de octubre de 2026",
  // Aviso de privacidad: versión y fecha en que entra en vigor (cambiar ambas al modificarlo)
  privacidadVersion: "2.9",
  privacidadVigencia: { es: "29 de noviembre de 2026", en: "November 29, 2026" },
}

// Línea del pie de página: nombre · razón social · RFC (si hay) · domicilio · teléfono · correo
export const lineaLegal = () =>
  [
    EMPRESA.nombreComercial,
    EMPRESA.razonSocial,
    EMPRESA.rfc ? `RFC ${EMPRESA.rfc}` : "",
    EMPRESA.domicilioCompleto,
    EMPRESA.telefonoVisible.replace(/^\+52\s*/, ""),
    EMPRESA.correo,
  ]
    .filter(Boolean)
    .join(" · ")

// Schema.org de la empresa (Organization + LocalBusiness), igual en todo el sitio
export const schemaEmpresa = () => ({
  "@context": "https://schema.org",
  "@type": ["Organization", "LocalBusiness"],
  "@id": `${EMPRESA.sitio}/#organization`,
  name: EMPRESA.nombreComercial,
  legalName: EMPRESA.razonSocial || undefined,
  ...(EMPRESA.rfc ? { taxID: EMPRESA.rfc } : {}),
  url: EMPRESA.sitio,
  logo: `${EMPRESA.sitio}/Logo.png`,
  image: `${EMPRESA.sitio}/og-hetna.png`,
  email: EMPRESA.correo,
  telephone: EMPRESA.telefonoVisible,
  address: {
    "@type": "PostalAddress",
    streetAddress: `${EMPRESA.calle}, ${EMPRESA.colonia}`,
    addressLocality: EMPRESA.ciudad,
    addressRegion: EMPRESA.estado,
    postalCode: EMPRESA.codigoPostal,
    addressCountry: "MX",
  },
  hasMap: EMPRESA.googleMaps,
  // Perfil de Google y redes de la marca (no la cuenta personal ni el grupo)
  sameAs: [
    EMPRESA.googleMaps,
    ...EMPRESA.redes.filter((r) => !["LinkedIn", "Grupo Router CNC México"].includes(r.nombre)).map((r) => r.url),
  ],
})

export const ubicacionEmpresa = () => `${EMPRESA.ciudad}, ${EMPRESA.estado}, México`

export const responsable = () =>
  EMPRESA.razonSocial ? `${EMPRESA.razonSocial} (${EMPRESA.nombreComercial})` : EMPRESA.nombreComercial

// "Roberto Rivera Sanchez, persona física, quien opera HETNA CNC"
export const responsableLegal = (idioma: "es" | "en" = "es") =>
  !EMPRESA.razonSocial
    ? EMPRESA.nombreComercial
    : EMPRESA.tipoPersona === "física"
      ? idioma === "en"
        ? `${EMPRESA.razonSocial}, an individual doing business as ${EMPRESA.nombreComercial}`
        : `${EMPRESA.razonSocial}, persona física que opera ${EMPRESA.nombreComercial}`
      : `${EMPRESA.razonSocial} (${EMPRESA.nombreComercial})`

export const medioContacto = () =>
  EMPRESA.correo
    ? `el correo ${EMPRESA.correo}, WhatsApp ${EMPRESA.whatsappVisible} o el teléfono ${EMPRESA.telefonoVisible}`
    : `WhatsApp ${EMPRESA.whatsappVisible}`

// Medio para ejercer derechos sobre datos personales
export const contactoPrivacidad = () => EMPRESA.correoPrivacidad || EMPRESA.correo || ""

export const ligaWhatsApp = (texto: string) =>
  `https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent(texto)}`

// Plan "primeros 100 talleres" (28 nov 2026): plan anual del Cotizador (12 meses al
// precio de 10) y la prueba de Pro por reclamar un perfil del directorio.
// Lo usan las tarjetas de planes y el aviso de reclamar (cliente) y "Lo que debes saber" (servidor).
export const EN_ANUAL: Record<string, string> = {
  "o $2,990 al año (2 meses gratis)": "or MXN $2,990 a year (2 months free)",
  "o $5,990 al año (2 meses gratis)": "or MXN $5,990 a year (2 months free)",
  "o $11,990 al año (2 meses gratis)": "or MXN $11,990 a year (2 months free)",
  "Al reclamarlo tienes 14 días del plan Pro gratis: propuestas sin límite.": "Claim it and get 14 days of the Pro plan free: unlimited proposals.",
  // Nota de la tabla de planes (lib/hetna/app-taller.ts NOTA_PLANES), con la comisión de licitaciones del 28 nov 2026
  "En el CAM Studio calcular y simular siempre es gratis: el plan cuenta los programas que descargas. Imagen a 3D con IA y el escaneo 3D se pagan con créditos. En las solicitudes de fabricación HETNA cobra 1% más la comisión de cobro de Mercado Pago, PayPal o Stripe.": "In CAM Studio, calculating and simulating are always free: your plan counts the programs you download. AI image-to-3D and 3D scanning are paid with credits. On manufacturing requests HETNA charges 1% plus the Mercado Pago, PayPal or Stripe processing fee.",
  "Si algo salió mal, repórtalo aquí con «Tengo un problema»: lo resolvemos en días y tu dinero sigue protegido, sin trámites con tu banco.": "If something went wrong, report it here with «I have a problem»: we resolve it in days and your money stays protected, with no paperwork with your bank.",
  "Pagar con tarjeta": "Pay by card",
}

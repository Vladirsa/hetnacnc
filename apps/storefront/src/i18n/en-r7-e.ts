// Ronda 7 (dic 2026), área E: calculadora CNC (confianza y máquina), costo de
// muebles, envíos a EUA desde /us, carrusel de herramientas y restos en español
// de /us (CAM Lab, carrito, checkout, cotizador de envíos y cotizador de cliente).
export const EN_R7_E: Record<string, string> = {
  // Calculadora CNC
  "Calculado para:": "Calculated for:",
  cambiar: "change",
  // Carrito y checkout
  "Seleccionar todo": "Select all",
  "Quitar seleccionados": "Remove selected",
  Resumen: "Summary",
  "Seguir viendo productos": "Keep browsing products",
  ". Descargas al confirmar el pago y también te mandamos los archivos por correo.": ". You download as soon as the payment is confirmed, and we also email you the files.",
  // CAM Lab
  "Entrar al laboratorio": "Enter the lab",
  // Cotizador de cliente
  ". Costos de referencia de talleres en México; cada taller cotiza con los suyos.": ". Reference costs from shops in Mexico; each shop quotes with its own.",
  // Cotizador de envíos
  "Largo (cm)": "Length (cm)",
  "Alto (cm)": "Height (cm)",
  "Peso (kg)": "Weight (kg)",
  "ZIP code (Estados Unidos)": "ZIP code (United States)",
  "El destino es en México": "The destination is in Mexico",
  "El destino es en Estados Unidos": "The destination is in the United States",
  "Sí enviamos a Estados Unidos, pero esta calculadora sólo da precio al instante dentro de México.": "Yes, we ship to the United States, but this calculator only gives instant prices within Mexico.",
  "Para EUA la paquetería pone el costo y el plazo: mándanos tu ZIP y el paquete y te lo cotizamos.": "For the US the carrier sets the cost and delivery time: send us your ZIP code and package details and we'll quote it for you.",
  "Cotizar por WhatsApp": "Get a quote on WhatsApp",
  "Cotizar por correo": "Get a quote by email",
}

export const REGLAS_R7_E: [RegExp, string][] = [
  [/^Velocidad de corte baja \(([\d.,]+) m\/min, fuera de rango\): bajé las RPM porque tu máquina sólo avanza ([\d.,]+) mm\/min\. Corta, pero más despacio de lo ideal; si quema, usa una fresa de menos filos o menor diámetro\.$/, "Low cutting speed ($1 m/min, out of range): I lowered the RPM because your machine only feeds $2 mm/min. It cuts, but slower than ideal; if it burns, use a bit with fewer flutes or a smaller diameter."],
  [/^Velocidad de corte baja \(([\d.,]+) m\/min, fuera de rango\): el spindle no sube de ([\d.,]+) RPM\. Baja el avance en proporción si vibra\.$/, "Low cutting speed ($1 m/min, out of range): the spindle doesn't go above $2 RPM. Lower the feed in proportion if it chatters."],
  [/^rango sano ([\d.,]+)–([\d.,]+) \(tope de tu máquina\)$/, "healthy range $1–$2 (your machine's limit)"],
  [/^rango sano ([\d.,]+)–([\d.,]+)$/, "healthy range $1–$2"],
  [/^Entra a tu cuenta para descargar\. Este programa es de 4 o 5 ejes: se descarga con el plan Industrial \((\$[\d,]+) MXN al mes, en la página de planes del Cotizador\)\. Con la cuenta gratis bajas 5 programas al mes de 2D y 3D \(3 ejes\)\.$/, "Log in to download. This is a 4- or 5-axis program: it downloads with the Industrial plan ($1 MXN a month, on the Cotizador plans page). With the free account you download 5 2D and 3D (3-axis) programs a month."],
  [/^No encontramos el código postal (\d+)\.$/, "We couldn't find postal code $1. This calculator only knows Mexican postal codes."],
]

// Ronda 10 (dic 2026), área C: insignias Beta, "HETNA puede fabricarlo" cuando
// no hay talleres en la zona, y chips del CAM Lab con Beta.
export const EN_R10_C: Record<string, string> = {
  "En prueba: puede tener fallas, cuéntanos.": "In testing: it may have bugs, let us know.",
  "Columna salomónica · 4 ejes (plan Industrial) · Beta": "Twisted column · 4-axis (Industrial plan) · Beta",
  "Álabe de turbina · 5 ejes (plan Industrial) · Beta": "Turbine blade · 5-axis (Industrial plan) · Beta",
  "Calcular, simular y ver la trayectoria es gratis y sin cuenta. Para descargar o copiar el G-code necesitas una cuenta: gratis en 3 ejes, con un límite de programas al mes; los de 4 y 5 ejes se descargan con el plan Industrial. 4 y 5 ejes están en Beta (en prueba: pueden tener fallas, cuéntanos). Abajo ves lo que incluye tu plan. Si prefieres que un técnico te prepare el programa, pide el servicio (de pago): el precio aparece en \"Precios del servicio\" y en el carrito antes de pagar.":
    "Calculating, simulating and viewing the toolpath is free, no account needed. To download or copy the G-code you need an account: free for 3-axis, with a monthly program limit; 4- and 5-axis programs download with the Industrial plan. 4- and 5-axis are in Beta (in testing: they may have bugs, let us know). Below you can see what your plan includes. If you'd rather have a technician prepare the program, request the service (paid): the price appears in \"Service pricing\" and in the cart before you pay.",
}

// TalleresCerca: textos con el estado del cliente
export const REGLAS_R10_C: [RegExp, string][] = [
  [
    /^No hay talleres en (.+) todavía; estos son los más cercanos y te lo mandan por paquetería\. Elige uno o deja que te contesten todos\. HETNA también puede fabricarlo y enviártelo; plazo y envío se confirman en tu propuesta\.$/,
    "There are no shops in $1 yet; these are the closest and they ship by courier. Pick one or let all of them reply. HETNA can also make it and ship it to you; lead time and shipping are confirmed in your proposal.",
  ],
  [
    /^Todavía no hay talleres de (.+) en (.+)\. Los de arriba te lo mandan por paquetería, o HETNA puede fabricarlo y enviártelo; plazo y envío se confirman en tu propuesta\.$/,
    "There are no $1 shops in $2 yet. The ones above ship by courier, or HETNA can make it and ship it to you; lead time and shipping are confirmed in your proposal.",
  ],
]

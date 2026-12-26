/** "Sofía Pérez" → "sofia-perez" (sin acentos ni símbolos, hasta 40 letras); vacío → `respaldo`. */
export const slugArchivo = (texto: string, respaldo = "archivo") =>
  (texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || respaldo).slice(0, 40)

// "het-00013" -> "HET-00013"; '' si no es un folio de trabajo
export const folioValido = (v: string | null | undefined) => {
  const f = String(v || "").trim().toUpperCase()
  return /^HET-\d{1,8}$/.test(f) ? f : ""
}

/** El panel del taller abierto en ese trabajo. Otra dirección (crear cuenta, etc.) se deja igual. */
export const panelConTrabajo = (panel: string, folio: string) =>
  folio && /\/seller\/?$/.test(panel) ? `${panel.replace(/\/$/, "")}/solicitudes?cotizar=${folio}` : panel

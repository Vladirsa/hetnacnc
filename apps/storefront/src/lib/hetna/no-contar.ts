// Visitas de casa: quien trabaja en HETNA marca sus aparatos en /no-contar y ahí
// ya no se cuentan ni las herramientas, ni el cotizador, ni Google Analytics, y
// sus carritos quedan fuera del embudo (dic 2026: Analytics veía ~15 personas al
// día y el conteo propio 195 herramientas abiertas en dos días).
//
// La cookie la pone el servidor: las que pone el navegador, Safari las borra a la semana.
export const COOKIE_NO_CONTAR = "hetna_no_contar"

/** En el navegador: ¿este aparato está marcado, o lo maneja un programa (pruebas automáticas)? */
export function noContarAqui(): boolean {
  if (typeof document === "undefined") return false
  if (typeof navigator !== "undefined" && navigator.webdriver) return true
  return new RegExp(`(?:^|;\\s*)${COOKIE_NO_CONTAR}=1(?:;|$)`).test(document.cookie)
}

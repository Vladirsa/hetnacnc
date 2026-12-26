/** «70.9 × 29.5 × 35.4 in»: la medida del mueble para quien lee en inglés (el plano sigue en mm). */
export const enPulgadas = (...mm: number[]) => `${mm.map((v) => (v / 25.4).toFixed(1)).join(" × ")} in`

// Next lo corre una vez, al arrancar la tienda y antes de la primera visita.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { fetchConLimite } = await import("@/lib/helpers/fetch-con-limite")
  globalThis.fetch = fetchConLimite(globalThis.fetch, process.env.MEDUSA_BACKEND_URL || "http://localhost:9000")
}

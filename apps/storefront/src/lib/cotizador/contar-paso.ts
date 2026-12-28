// Embudo del asistente de /cotizar: avisa al backend a qué paso llegó la
// persona (una vez por paso, página de entrada y sesión del navegador). Es un
// conteo sin nada personal, como el uso de las herramientas del Estudio.
import { noContarAqui } from "@/lib/hetna/no-contar"

export type PasoAsistente =
  | "visto" | "empezo" | "forma" | "lugar" | "material" | "grosor" | "tamano" | "cantidad" | "idea" | "datos"
  | "enviada" | "foto" | "foto_ia" | "foto_ia_usada" | "archivo" | "error_envio"

export function contarPaso(paso: PasoAsistente, origen?: string) {
  if (typeof window === "undefined" || noContarAqui()) return
  const o = origen || "general"
  try {
    const clave = `hetna-asistente:${o}:${paso}`
    if (sessionStorage.getItem(clave)) return
    sessionStorage.setItem(clave, "1")
  } catch {
    // sin sessionStorage: se cuenta igual
  }
  fetch("/api/asistente-paso", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ paso, origen: o }),
    keepalive: true,
  }).catch(() => {})
}

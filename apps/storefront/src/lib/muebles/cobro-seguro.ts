"use client"

import { mensajeAmable } from "@/lib/hetna/accion-vieja"
import { recargarSiEsVersionVieja } from "@/lib/hetna/recarga-version"

import type { Fallo } from "./acciones"

/**
 * Llama a una acción de cobro de créditos sin dejar el botón en "Cobrando…"
 * para siempre: si la llamada truena (p. ej. la página quedó vieja tras un
 * despliegue, ronda 4 con Héctor), devuelve un Fallo con mensaje en español y,
 * si es versión vieja, recarga la página una vez.
 */
export async function cobrarSinTrabarse<T extends { ok: boolean }>(llamada: () => Promise<T | Fallo>): Promise<T | Fallo> {
  try {
    return await llamada()
  } catch (e) {
    const recarga = recargarSiEsVersionVieja(e)
    return {
      ok: false,
      mensaje: recarga ? "Actualizamos el sitio. Recargando…" : mensajeAmable(e, "No se pudo completar el cobro. No se descontó nada; inténtalo de nuevo."),
    }
  }
}

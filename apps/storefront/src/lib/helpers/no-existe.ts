import { notFound } from "next/navigation"

import { apiFallando } from "./fetch-con-limite"

/**
 * notFound() para fichas que salen del API. Sus lecturas regresan null tanto si la
 * ficha no existe como si el API no contestó; en el segundo caso un 404 le diría a
 * Google que la página ya no existe. Con un error temporal, regresa después y nginx
 * o Next siguen enseñando la copia guardada.
 */
export function noExiste(): never {
  if (apiFallando()) throw new Error("El API no contestó: no se sabe si la página existe")
  notFound()
}

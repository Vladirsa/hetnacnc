// La dirección de un taller puede llevar acentos o ñ ("herrería-muñoz"). Next
// entrega el parámetro de la ruta tal como viene en la URL ("herrer%C3%ADa-mu%C3%B1oz"),
// así que al compararlo con el handle guardado no coincidía y la página del
// taller respondía 404 (27 dic 2026: cuatro talleres registrados).
export function handleDeRuta(handle: string): string {
  try {
    return decodeURIComponent(handle).normalize("NFC")
  } catch {
    return handle // %-codificación rota: se busca tal cual
  }
}

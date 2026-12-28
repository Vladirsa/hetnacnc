// Cabeceras para avisar a los webhooks de n8n: llevan la misma contraseña
// (N8N_REDES_TOKEN, header x-hetna-token) que ya usa el resto de la plataforma.
export function cabecerasN8n(): Record<string, string> {
  // Sin espacios ni comillas de sobra (en un .env es fácil que se cuelen)
  const token = String(process.env.N8N_REDES_TOKEN || "").trim().replace(/^["']|["']$/g, "")
  return { "Content-Type": "application/json", ...(token ? { "x-hetna-token": token } : {}) }
}

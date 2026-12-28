// Datos y plazos que citan los contratos (contrato-taller.ts y contrato-cliente.ts).
//
// Son los mismos que muestra la tienda (apps/storefront/src/lib/hetna/empresa.ts y
// promesas.ts): apps/storefront/src/lib/hetna/legal/contratos-datos.test.ts truena si
// uno cambia y el otro no. Si cambias un plazo aquí, el texto del contrato cambia:
// sube también la versión del contrato.

export type Bloque = string | { lista: string[] }
export type Clausula = { id: string; titulo: string; bloques: Bloque[] }
export type TextoContrato = { titulo: string; resumen: string; clausulas: Clausula[] }
export type TipoContrato = "taller" | "cliente"

// Quien opera la plataforma. Es la información pública de la tienda.
export const PRESTADOR = {
  nombre: "Roberto Rivera Sánchez",
  marca: "HETNA CNC",
  rfc: "RISR830214R64",
  domicilio: "Francisco I. Madero 1000, Col. Centro, Apizaco, Tlax., C.P. 90300",
  correo: "contacto@hetnacnc.com",
  whatsapp: "+52 221 707 6014",
  telefono: "+52 221 707 6014",
  sitio: "https://hetnacnc.com",
}

export const PLAZOS = {
  liberacionTienda: 3, // días naturales tras la entrega (EMPRESA.diasLiberacion)
  devolucion: 7, // días naturales (EMPRESA.diasDevolucion)
  reembolso: 10, // días naturales (EMPRESA.diasReembolso)
  cierreFabricacion: 10, // DIAS_CIERRE_AUTOMATICO
  retrasoFabricacion: 7, // DIAS_RETRASO_CANCELACION
  decisionDisputa: 5, // días hábiles, objetivo (DIAS_HABILES_DECISION_DISPUTA)
  conservacionArchivos: 180, // DIAS_CONSERVACION_ARCHIVOS
  respuestaReclamo: 3, // días hábiles del taller (reclamos-pedido.ts)
  aviso: 15, // días naturales para cambios de contrato o de precio
  exportar: 30, // días naturales para descargar tu información al terminar
  conservacionFirma: 10, // años (Código de Comercio, art. 49)
}

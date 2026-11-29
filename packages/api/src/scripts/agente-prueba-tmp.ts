// Prueba rápida del Agente de WhatsApp después de desplegar: manda a la IA una
// plática de ejemplo con el formato de respuesta nuevo (carrito, llamada,
// costos del taller…) y dice si la IA lo aceptó. No manda nada por WhatsApp.
//   cd /root/hetnacnc/packages/api && NODE_ENV=production bunx medusa exec ./src/scripts/agente-prueba-tmp.ts
// Si sale «FALLÓ», revierte el último PR del Agente y avísale a Claude con el error.
import type { ExecArgs } from "@medusajs/framework/types"

import { redactar } from "../lib/whatsapp-bot"

export default async function agentePrueba(_: ExecArgs) {
  const casos: { nombre: string; historia: { rol: string; texto: string }[]; productos: any[] }[] = [
    {
      nombre: "cliente que quiere comprar",
      historia: [{ rol: "cliente", texto: "Hola, quiero 2 insertos CCMT 060204, ¿me los mandan? Soy de Puebla" }],
      productos: [{ n: 1, id: "prod_prueba", nombre: "Inserto CCMT 060204 (caja de 10)", liga: "https://hetnacnc.com/mx/products/prueba", oferta_id: "offer_prueba", disponible: true, varias: false }],
    },
    {
      nombre: "taller interesado",
      historia: [
        { rol: "cliente", texto: "Tengo un router CNC de 1.30 x 2.50 y quiero probar el cotizador" },
        { rol: "agente", texto: "¡Qué bien! ¿Cuánto le costó su router?" },
        { rol: "cliente", texto: "como 180 mil pesos, trabaja unas 160 horas al mes. Mejor llámame" },
      ],
      productos: [],
    },
  ]
  let ok = 0
  for (const c of casos) {
    try {
      const r: any = await redactar(c.historia, c.productos, null, [], "")
      if (!r) throw new Error("la IA no devolvió nada")
      console.log(`✅ ${c.nombre}: tipo=${r.tipo} carrito=${JSON.stringify(r.carrito)} llamada=${JSON.stringify(r.llamada)} costos=${JSON.stringify(r.costos_taller)}`)
      console.log(`   respuesta: ${String(r.respuesta || "").slice(0, 200)}`)
      ok++
    } catch (e) {
      console.log(`❌ FALLÓ ${c.nombre}: ${(e as Error).message}`)
    }
  }
  console.log(ok === casos.length ? "\nTodo bien: el Agente responde con el formato nuevo." : "\nFALLÓ: revisa el error de arriba.")
}

# Informe y estrategia de mejora (23 dic 2026)

Reemplaza la revisión del 22 dic. Fuentes: panel de resultados (30 días al 23 dic), Analytics (24 nov a 21 dic) y Search Console (3 meses al 21 dic). Son cifras chicas y los periodos no coinciden.

## Conclusión

Ya llega gente y ya pide trabajos; falta quien les dé precio. De 11 solicitudes, 8 se quedaron sin propuesta, y sólo 3 de 17 talleres registrados pueden cotizar. Traer más visitas no trae más ventas mientras eso no cambie.

## Correcciones a la revisión anterior

- **«5 veces más cada mes» en Google ya no es cierto.** La semana del 14 dic tuvo 43% menos impresiones y 30% menos clics que la del 30 nov (4,362 a 2,501 y 92 a 64). La causa no está confirmada.
- **«El cotizador pierde al 99%» es sobre todo un error de conteo.** `AsistenteCotizar.tsx` cuenta «abrió» con cualquier desplazamiento en la página, y el asistente va dentro de guías y páginas de ciudad. En la página del cotizador, 4 de 37 llegaron a sus datos.
- **Las aperturas de herramientas están infladas.** `ContarUsoHerramienta.tsx` cuenta al cargar, sin interacción. «Caja con juntas» pasó de 56 a 236 en tres días y Analytics vio 8 usuarios en cuatro semanas. Las páginas `/disenar/modelos-3d/[modelo]` suman todas a «Modelos 3D».
- **Los 82 carritos con datos siguen en el embudo ya corregido**, y 49 eligieron forma de pago; Analytics vio a 5 personas en «Finalizar compra». No se sabe si son pruebas, repetidos o compradores.

## Datos

| Embudo | Pasos |
|---|---|
| Solicitudes (30 días) | 11 recibidas, 3 con propuesta, 1 eligió taller, 0 pagadas |
| Talleres (hoy) | 17 registrados, 9 con correo, 5 con términos, 3 con tarjeta, 1 con propuesta enviada |
| Tienda (30 días) | 134 carritos, 82 con datos, 71 con envío, 49 con forma de pago, 1 pedido pagado |
| Herramientas (30 días) | 1,073 aperturas, 79 diseñaron, 54 vieron precio, 43 descargaron o mandaron, 0 solicitudes |

- **Canales (primera fuente, 273 usuarios):** ChatGPT 95, directo 72, Google 58, Facebook 22, Bing 16.
- **Google por tipo de página (3 meses):** herramientas de diseño 95 clics con 8.1% de CTR; fichas del directorio 87 clics con 0.9%.

## Plan

1. **Que ninguna solicitud se quede sin precio (esta semana).** Llamar a HET-00009 (20 días sin pagar; los recordatorios se acaban a los 21). Conseguir precio para HET-00011, 12 y 13. Regla: a las 24 h sin propuesta cotiza HETNA. Llamar a los talleres atorados. Revisar por qué los avisos a la app del Cotizador salen en 0 (`te-traemos-clientes.ts`).
2. **Saber qué pasa en el pago (esta semana).** Contar personas distintas detrás de los carritos y hacer una compra real con cada método.
3. **Medir bien (semana del 28 dic).** Contar el cotizador al tocarlo y las herramientas al usarlas. Excluir `accounts.google.com` y las visitas propias en Analytics.
4. **Vender en planos y herramientas (28 dic a 10 ene).** En los planos, subir el precio del kit y mandar el plano con sus medidas al cotizador (hoy el botón abre `/cotizar` vacío). En herramientas, ofrecer el corte después de descargar.
5. **Temporada.** Reyes hasta el 5 ene; San Valentín del 7 ene al 13 feb.
6. **Automatizar (semana del 11 ene).** Informe semanal por Telegram y alerta a las 12 h sin precio. Los correos de carrito, alta, solicitudes sin respuesta y pago pendiente ya existen.

Todavía no: anuncios pagados, más herramientas gratis ni otra ronda de títulos.

## Metas al 22 de enero

| Qué | Hoy | Meta |
|---|---|---|
| Solicitudes con propuesta | 3 de 11 | 9 de cada 10 |
| Talleres que pueden cotizar | 3 | 8 |
| Solicitudes pagadas al mes | 0 | 2 |
| Solicitudes desde herramientas y planos | 0 en herramientas | 5 |
| Clics de Google en 28 días | 278 (al ritmo actual, 246) | 350 |

## Decisiones pendientes

1. ¿HETNA cotiza cuando nadie más lo hace? Recomendación: sí.
2. ¿Permitir la primera propuesta de un taller sin tarjeta y pedirla cuando el cliente lo elija? Recomendación: sí.

## Nota: revisión del pago (22 dic 2026)

Trabas reales que se encontraron y corrigieron en el código:

1. Las ligas de tarjeta y PayPal vencen, y el checkout las reutilizaba: quien volvía por el correo de carrito abandonado podía caer en una página vencida.
2. La tienda esperaba 5 s al API también para preparar el pago, elegir envío y crear el pedido. Si tardaba más, mostraba error aunque el pago estuviera hecho.
3. El teléfono del checkout casi nunca se guardaba, así que el aviso por WhatsApp no tenía a quién escribir.
4. Si no cargaban las formas de pago, la sección salía vacía sin explicación.
5. Si faltaba la dirección, el resumen no lo decía.
6. Un carrito ya comprado podía seguir apareciendo lleno.

No se sabe cuántas ventas costó cada una: no había registro de esos pasos. Desde ahora el panel separa datos, envío y forma de pago, y Analytics recibe `add_shipping_info`, `add_payment_info` e `ir_a_pagar`.

OXXO y SPEI con Mercado Pago: encendidos el 22 dic 2026. El pedido se crea al confirmarse el pago (revisión cada 10 minutos o cuando el cliente vuelve a su página de espera). Para apagarlos sin cambiar código: `MP_PAGO_DIFERIDO=off` en el servidor y reiniciar `hetna-api`.

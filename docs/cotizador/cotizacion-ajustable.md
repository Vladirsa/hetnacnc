# Cotización ajustable

El cliente abre la liga `hetnacnc.com/c/<token>` y, si el taller la hizo ajustable, puede hacer esto antes de mandarla aprobada:

- cambiar material, tamaño, grabado o tallado y la cantidad de cada partida;
- sumar productos del catálogo del taller;
- elegir cuánto deja de anticipo, desde el mínimo que puso el taller hasta el total;
- pedir factura con RFC, razón social, código postal, régimen y uso del CFDI.

El precio lo recalcula el servidor con las tarifas del taller. El cliente sólo manda qué opción eligió y cuántas piezas quiere.

## Qué pasa cuando la envía

1. Se guarda una versión nueva (2, 3, …). Si dos personas la envían al mismo tiempo, sólo gana una.
2. Se actualizan las partidas (cantidad, precio y descripción, por ejemplo "Acrílico 3 mm · 60 × 40 cm · Grabado"). Los productos extra entran como partidas con SKU `AJ-EXTRA-<id>`.
3. Se actualizan el subtotal, el IVA y el total. La cotización queda **Aprobada** con el nombre del cliente, y el anticipo cambia al que eligió.
4. El taller recibe el aviso en la app, por push y por correo, con la lista de cambios y los datos de la factura.
5. El cliente paga el anticipo en la misma liga, con Mercado Pago, PayPal o comprobante.

Se puede volver a ajustar mientras no haya pago, hasta 30 versiones. Con un pago, o si la cotización ya es pedido o está rechazada, ya no se puede.

## Puesta en marcha

1. En el Supabase del **Cotizador**, correr `docs/cotizador/cotizacion-ajustable.sql`.
2. Desplegar con el script normal: `bash scripts/desplegar.sh`.

## API para la app (fase 2)

Todas estas rutas usan la sesión de Supabase del taller (`Authorization: Bearer <jwt>`).

| Método | Ruta | Qué hace |
| --- | --- | --- |
| GET | `/api/cotizacion-ajustes/<id cotización>` | Devuelve las opciones, la versión actual y el historial de versiones. |
| PUT | `/api/cotizacion-ajustes/<id cotización>` | Hace ajustable la cotización. Recibe `{ "opciones": … }`. |
| DELETE | `/api/cotizacion-ajustes/<id cotización>` | Deja de ser ajustable. Las partidas se quedan como estén. |

Ejemplo de `opciones`:

```json
{
  "lineas": [
    {
      "item_id": "<id de cotizacion_items>",
      "nombre": "Letrero corte láser",
      "materiales": [{ "nombre": "MDF 6 mm", "precio": 120 }, { "nombre": "Acrílico 3 mm", "precio": 180 }],
      "tamanos": [{ "nombre": "40 × 30 cm", "factor": 0.6 }, { "nombre": "60 × 40 cm", "factor": 1 }],
      "trabajos": [{ "nombre": "Grabado", "precio": 30 }, { "nombre": "Tallado", "precio": 55 }],
      "cantidad": { "min": 1, "max": 500 },
      "escalones": [{ "desde": 50, "factor": 0.85 }, { "desde": 100, "factor": 0.75 }],
      "defecto": { "material": 0, "tamano": 1, "trabajos": [0], "cantidad": 20 }
    }
  ],
  "extras": [{ "id": "menu", "nombre": "Menú de mesa en acrílico", "precio": 210, "max": 50 }],
  "anticipo_min_pct": 50
}
```

Así se calcula el precio por pieza:

```
precio del material × factor del tamaño × factor del escalón de volumen
+ la suma de los trabajos elegidos
```

- El escalón de volumen sólo afecta al material; los trabajos siempre cuestan lo mismo por pieza.
- Las partidas que no van en `lineas` no cambian.
- El descuento, el envío y el porcentaje de IVA son los de la cotización.

Las opciones ya no se pueden cambiar después de que el cliente envió una versión. Para cambiarlas, haz una cotización nueva.

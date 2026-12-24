# Informe para el dueño: contratos de HETNA CNC

24 de diciembre de 2026. Contrato para talleres **versión 3.0** y contrato para clientes **versión 2.0** (PDF en `docs/legal/contratos/`).

**No soy abogado ni contador.** Los artículos citados se revisaron contra los textos publicados por la Cámara de Diputados, salvo los que se marcan al final como no revisados. Antes de confiar en este contrato en un juicio, que lo lea un abogado.

**Ningún contrato protege en todos los supuestos.** Éste pone por escrito quién responde de qué, deja prueba de que se aceptó y limita lo que puede cobrarle un taller a HETNA. No evita que alguien demande, no quita derechos a los consumidores y no cubre lo que HETNA haga mal.

---

## 1. Lo que hay que atender primero

1. **Facturar todo lo que HETNA cobra.** El contrato dice que HETNA emite CFDI de comisiones, suscripciones y demás servicios. Hoy el sistema sólo tiene programada la factura de las suscripciones, y sólo funciona si está puesta la llave de Facturapi. Las comisiones, los créditos y las guías se tienen que facturar a mano hasta que el contador defina cómo automatizarlas (`docs/cfdi-hetna-para-contador.md`). Si no se factura, el que incumple el contrato es HETNA.
2. **Avisar a los talleres de la versión 3.0.** El panel ya muestra el aviso. La versión anterior vale hasta el 17 de enero de 2027. Si la 3.0 se publica después del 3 de enero, hay que recorrer esa fecha para dar los 15 días completos (`EXIGIBLE_TALLER` en `packages/api/src/lib/contratos/contrato-taller.ts`).
3. **El cambio del 19 de diciembre.** Ese día se publicó que el cargo de Stripe o Mercado Pago lo paga el taller, sin 15 días de aviso y sin pedir que se aceptara de nuevo. Los términos vigentes prometían ese aviso. Un taller podría reclamar lo descontado entre el 19 de diciembre y el día en que acepte la 3.0. Lo más sencillo es devolver ese cargo a quien lo pida.
4. **Aviso antes de renovar una suscripción.** La Ley Federal de Protección al Consumidor (art. 76 Bis, fracción VIII) pide avisar al menos 5 días antes de una renovación automática. El sistema todavía no manda ese aviso. Si el taller compra para su negocio quizá no aplique, pero conviene mandarlo.

5. **Talleres a los que se les borró la aceptación.** Había una falla: al registrarse un taller, dos procesos escribían a la vez y a veces se perdía la constancia de que aceptó. En la prueba pasó en 13 de 24 registros. Ya quedó corregido. A quien le haya pasado, el panel le vuelve a pedir que acepte. Para saber cuántos son, en el servidor (sólo cuenta, no cambia nada): talleres con `terminos_vendedor_en` y sin `terminos_version`.

---

## 2. Escenarios de demanda

### Un cliente

| Qué alegaría | Qué protege | Qué falta o no cubre |
|---|---|---|
| «Pagué y no me entregaron» | Cláusulas 2 y 6: vende el taller, y HETNA retiene el dinero hasta que se entrega. El reembolso sale de ahí. | Si HETNA cobró, el cliente le va a reclamar a HETNA. Hay que decidir los reclamos a tiempo. |
| «La pieza salió mal» | Cláusulas 5, 6 y 7: responde el taller. Quedan guardados propuesta, plano aprobado, avances y mensajes. | Si vende HETNA, HETNA responde como vendedor. |
| «La pieza falló y me lastimé» | Cláusula 5: las piezas críticas las valida un profesional. Cláusula 12 del taller: el taller cubre a HETNA. | Un consumidor puede demandar a todos. Un seguro de responsabilidad civil es la protección real. |
| «Me cobraron algo que no autoricé» | Constancia con folio, fecha, IP y pedido. | El banco puede resolver el contracargo a favor del cliente aunque HETNA tenga razón. |
| Queja en PROFECO | Cláusula 23: se reconoce a PROFECO y el consumidor elige tribunal. | Con consumidores no se puede limitar la responsabilidad ni obligarlos a litigar en Apizaco. Una cláusula así se anula, por eso no se puso. |

### Un taller

| Qué alegaría | Qué protege | Qué falta o no cubre |
|---|---|---|
| «HETNA me retuvo dinero» | Cláusula 4: encargo de cobro, cuándo se libera y sólo por el monto en disputa. | El saldo legítimo es del taller. Retenerlo sin motivo no tiene defensa. |
| «No me dieron ventas» | Cláusula 2: no se garantizan ventas. | La publicidad no debe prometerlas. |
| «Se cayó la página y perdí dinero» | Cláusulas 16 y 17: no se deben ganancias esperadas; tope de 3 meses de lo pagado. | El tope no aplica si hubo dolo, mala fe o negligencia grave. |
| «El programa G-code rompió mi máquina» | Cláusula 17: es una ayuda; el taller revisa, simula y supervisa. | Un error conocido que no se corrige podría verse como negligencia grave. |
| «Me cerraron la cuenta sin razón» | Cláusulas 14 y 21: motivos, aviso y derecho a responder. | Hay que escribir el motivo siempre. |

### Otras personas

| Quién y qué alegaría | Qué protege | Qué falta o no cubre |
|---|---|---|
| Dueño de una marca o diseño: «venden mi diseño» | Cláusula 18: aviso, retiro, contra-aviso y cancelación de reincidentes (Ley Federal del Derecho de Autor, art. 114 Octies). | La protección depende de retirar rápido. Como HETNA gana comisión, el abogado debe confirmar que aplica. |
| Trabajador de un taller: «trabajo para HETNA» | Cláusula 11: el taller es el único patrón. Cláusula 12: el taller cubre los gastos. | Manda lo que pasa en la realidad: HETNA no debe dar horarios ni órdenes a ese personal. |
| Persona lastimada por una pieza | Cláusula 12 del taller y 15 del cliente. | Cobrarle al taller depende de que tenga con qué pagar. |

### Autoridades

| Quién | Qué protege | Qué falta o no cubre |
|---|---|---|
| SAT | Cláusula 5: cada quien cumple lo suyo y HETNA retiene cuando la ley la obligue. | Hoy el sistema no retiene ISR ni IVA. El contador debe decir si ya se tiene que hacer. |
| Secretaría Anticorrupción y Buen Gobierno (datos personales) | Aviso de privacidad 3.0, con la evidencia de los contratos. | Hay que contestar a tiempo las solicitudes de las personas. |
| Fiscalía o juez | Cláusula 15: cooperación y registros con fecha e IP. | Entregar sólo lo que pida un oficio y guardar copia. |

---

## 3. Facturas y altas ante el SAT

Todo lo siguiente lo confirma el contador.

| Cobro | A quién se factura | Hoy |
|---|---|---|
| Suscripción del Cotizador | Al taller, o factura global si no dio sus datos | Programada; falta confirmar que esté encendida |
| Comisión por venta o por solicitud | Al taller | A mano |
| Cargo de Stripe o Mercado Pago que se le pasa al taller | Al taller; definir si va aparte o dentro de la comisión | A mano |
| Créditos, guías de envío y sobrepesos | A quien los pagó | A mano |
| Productos que vende HETNA | Al cliente | A mano, cuando la pide |
| Productos y trabajos de un taller | La emite el taller, no HETNA | El cliente la pide desde su pedido |

Cada factura lleva RFC, nombre, régimen y código postal de quien la recibe, el concepto con su periodo o número de pedido, el IVA separado y la forma de pago.

**Altas por revisar:** que la actividad registrada incluya intermediación y servicios de tecnología, no sólo venta o maquinado; y si HETNA debe darse de alta como plataforma que retiene (Ley del ISR, arts. 113-A y 113-C; Ley del IVA, art. 18-J).

---

## 4. Cómo demostrar que alguien aceptó

En el panel de administración, **Contratos**. Se busca por correo, nombre, taller o folio.

- **PDF:** constancia con folio, nombre, correo, fecha, hora, IP, navegador, versión y huella, seguida del texto completo. En talleres lleva también la lista de precios de ese día.
- **Texto:** el texto exacto que cubre la huella. Un perito puede calcular su SHA-256 y comprobar que coincide.

Se guarda la aceptación de los talleres en el registro, el panel y la app; y la de los clientes al crear cuenta, al tocar «Pagar» y al enviar una solicitud desde la página.

**Límites:**

- Es una firma electrónica simple. Prueba quién tenía la cuenta y desde dónde entró, no su identidad. En contratos grandes conviene pedir identificación.
- Quien aceptó la versión 1.9 aparece como «aceptada antes de guardar la huella». Conserva su fecha y el texto que estaba publicado ese día. De versiones anteriores a la 1.9 no se reconstruyó el texto.
- Las solicitudes que llegan por WhatsApp o que captura HETNA no generan constancia, porque ahí la persona no ve el contrato.
- La huella y el texto viven en la misma base de datos. Una constancia NOM-151 de un tercero daría más fuerza.

---

## 5. Cómo demostrar que no se vendió ni se filtró información

| Prueba | Estado |
|---|---|
| Registro de quién descargó cada plano, con fecha e IP, visible para el cliente | Ya existe |
| Archivos privados, sin dirección pública | Ya existe |
| Borrado de archivos 180 días después de cerrar la solicitud | Ya existe |
| Respaldos cifrados | Ya existe |
| Constancia de eliminación para quien la pida | **Falta.** Mientras tanto, contestar por correo con la fecha y lo que se borró. |
| Registro visible de cuándo HETNA, como administrador, abrió datos de un cliente | **Falta** |
| Una sola cuenta de administrador, con verificación en dos pasos | **Por revisar.** No compartir la contraseña y activar la verificación en GitHub, el servidor, n8n, Stripe, Mercado Pago, PayPal y el correo. |
| Conflicto de interés | HETNA vende y opera un taller propio, y los contratos lo dicen (cláusula 19). No usar precios ni planos de otros talleres para cotizar con el propio. |

---

## 6. Lo que no se redactó como en el modelo

| Punto | Qué se puso y por qué |
|---|---|
| «No captamos datos de terceros» | HETNA sí recibe datos de clientes. Se escribió qué guarda y para qué. |
| «No PayPal» | El sistema sí cobra con PayPal. |
| Obligado solidario | Sólo en talleres que son empresa. A un consumidor no se le puede imponer. |
| Tope de responsabilidad, indemnización y tribunales de Apizaco | Para talleres y clientes de negocio. Con consumidores no valen. |
| «Sin devolución» al suspender | Se conserva la suscripción, pero el saldo de ventas legítimas siempre se paga. |
| HETNA «no participa en el negocio» | HETNA cobra, retiene y decide reclamos. Se escribió así, como encargo de cobro. |

---

## 7. Para el abogado y el contador

**Abogado**

1. ¿Recibir y retener el dinero de los talleres como comisionista mercantil basta, o hace falta alguna autorización de la Ley Fintech?
2. ¿Vale el obligado solidario aceptado con una casilla? ¿Conviene contrato de adhesión registrado en PROFECO y constancia NOM-151?
3. La marca está a nombre de «Roberto Vladimir Rivera Sánchez Armas» y el sitio publica «Roberto Rivera Sánchez». Hay que usar el mismo nombre legal en todo.

**Contador**

4. ¿HETNA, como persona física, debe retener ISR e IVA a los talleres? ¿Desde cuándo? ¿Conviene una persona moral?

---

## 8. Cómo cambiar el contrato

1. Editar sólo `packages/api/src/lib/contratos/` (`contrato-taller.ts` o `contrato-cliente.ts`, español e inglés).
2. Subir la versión y la fecha. En talleres, dar 15 días en `EXIGIBLE_TALLER` y ajustar `TERMINOS_ANTERIOR` en `packages/api/src/lib/requisitos-vendedor.ts`.
3. Correr `bash scripts/sincronizar-contratos.sh`.
4. Poner la huella nueva en `packages/api/src/lib/__tests__/contratos.unit.spec.ts`. La prueba falla si el texto cambia sin subir la versión.

No hay que guardar a mano la versión anterior: el texto de cada versión aceptada queda en la base de datos.

## 9. Artículos

**Revisados en el texto oficial:** Constitución 5o., 16, 17 y 28. Código de Comercio 2, 33, 38, 46, 49, 75, 78, 80, 89 a 97, 273, 274, 285, 298, 304, 305, 307, 1047, 1050, 1051, 1092 y 1093. Código Civil Federal 1794, 1796, 1802, 1803, 1812, 1815, 1832, 1859, 1910, 1949, 1987, 1988, 2106 a 2108, 2111, 2112 y 2117. Protección al Consumidor 1, 2, 7, 32, 42, 51, 53, 56, 57, 76 Bis, 77, 79, 82, 85 a 87, 90, 92, 99, 111 y 117. Derecho de Autor 101, 102, 106, 114 Septies y 114 Octies. Datos Personales 2, 3, 7, 14, 15, 19, 20, 35 y 36. Código Fiscal 29, 29-A y 30-B. ISR 113-A y 113-C. IVA 1o.-A Bis, 18-B y 18-J. Trabajo 20, 21 y 291-A a 291-G.

**No revisados uno por uno** (el contrato los cita dentro de un rango): Código de Comercio, los demás entre 273 y 308. Protección al Consumidor 78, 80, 81, 88 y 89. Derecho de Autor, los demás entre 101 y 114. ISR 113-B. De la Ley Federal de Protección a la Propiedad Industrial y de la legislación de Tlaxcala sólo se cita el nombre.

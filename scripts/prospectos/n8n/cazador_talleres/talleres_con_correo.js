// Nodo Code "Talleres con correo" del agente Cazador de talleres (Run Once for All Items).
// Los talleres que publicaron un correo de EMPRESA pasan a la hoja de prospectos
// como tipo "Taller", segmento "senal" (el webhook hetna-prospectos-importar quita
// duplicados por dominio). La campaña les manda los correos de talleres de servicio
// con liga de baja. Las plantas grandes (posibles clientes) con correo de empresa
// entran como tipo "Cliente comprador", segmento "planta", y reciben los correos de
// compradores. Sin correo de empresa no se agrega nada.
const body = $('Recibir talleres').first().json.body || {};
const hoy = $now.setZone('America/Mexico_City').toISODate();
const conTipo = (lista, tipo) => (Array.isArray(lista) ? lista : []).map((d) => Object.assign({}, d, { tipo }));
const todos = conTipo(body.talleres, 'taller').concat(conTipo(body.plantas, 'planta'));
const prospectos = todos.filter((d) => d.correo_de_empresa && d.email).map((d) => {
  const planta = d.tipo === 'planta';
  const dominio = String(d.email).split('@')[1].toLowerCase();
  return {
    id: dominio,
    empresa: d.taller || dominio,
    tipo: planta ? 'Cliente comprador' : 'Taller',
    segmento: planta ? 'planta' : 'senal',
    pais: 'México',
    region: d.estado || '',
    ciudad: d.ciudad || '',
    web: d.web || '',
    dominio,
    email: String(d.email).toLowerCase(),
    // A las plantas la campaña de compradores les ofrece refacciones y piezas maquinadas.
    productos_servicios: ((planta ? 'Planta: refacciones y mantenimiento. ' : '') + String(d.servicios || '')).slice(0, 300),
    idioma: 'es',
    fuente_url: d.url,
    notas: (planta ? 'Planta grande (posible cliente). ' : '') + 'Señal ' + (d.senal || '') + ' vista ' + hoy + ' (' + (d.calificacion || 0) + '/100): ' + String(d.prueba || d.por_que_ahora || '').slice(0, 200),
  };
});
return prospectos.length ? [{ json: { prospectos } }] : [];

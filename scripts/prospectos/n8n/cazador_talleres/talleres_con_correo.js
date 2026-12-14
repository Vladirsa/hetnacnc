// Nodo Code "Talleres con correo" del agente Cazador de talleres (Run Once for All Items).
// Los talleres que publicaron un correo de EMPRESA pasan a la hoja de prospectos
// como tipo "Taller", segmento "senal" (el webhook hetna-prospectos-importar quita
// duplicados por dominio). La campaña les manda los correos de talleres de servicio
// con liga de baja. Sin correo de empresa no se agrega nada.
const body = $('Recibir talleres').first().json.body || {};
const hoy = $now.setZone('America/Mexico_City').toISODate();
const prospectos = (body.talleres || []).filter((d) => d.correo_de_empresa && d.email).map((d) => {
  const dominio = String(d.email).split('@')[1].toLowerCase();
  return {
    id: dominio,
    empresa: d.taller || dominio,
    tipo: 'Taller',
    segmento: 'senal',
    pais: 'México',
    region: d.estado || '',
    ciudad: d.ciudad || '',
    web: d.web || '',
    dominio,
    email: String(d.email).toLowerCase(),
    productos_servicios: String(d.servicios || '').slice(0, 300),
    idioma: 'es',
    fuente_url: d.url,
    notas: 'Señal ' + (d.senal || '') + ' vista ' + hoy + ' (' + (d.calificacion || 0) + '/100): ' + String(d.prueba || d.por_que_ahora || '').slice(0, 200),
  };
});
return prospectos.length ? [{ json: { prospectos } }] : [];

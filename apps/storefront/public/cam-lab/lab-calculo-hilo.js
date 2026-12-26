'use strict';
/* HETNA CAM LAB — hilo de cálculo (Web Worker: un ayudante que trabaja aparte de la pantalla).
   Carga el mismo motor y las mismas estrategias que la página y corre armarTrabajo(). Aquí no hay pantalla: los avisos
   de avance se mandan a la página, que es quien los pinta. Si algo sale mal, la página sigue viva. */
self.window=self;
const buscaArchivo=(k)=>{const v=new URLSearchParams(self.location.search).get(k)||'';if(!/^lab-0\d-[a-z]+\.js(\?v=[\w.-]+)?$/.test(v))throw new Error('Falta un archivo del cálculo.');return v;};
importScripts(buscaArchivo('motor'),buscaArchivo('estrategias'));
let ultimo=0;
function setBusy(txt,f){const t=now();if(txt===null||t-ultimo<60)return;ultimo=t;self.postMessage({t:'avance',txt,f});}
function buildPartScene(){}
self.onmessage=async(e)=>{
  const d=e.data;
  try{
    if(d.pieza)Object.assign(S,d.pieza);
    Object.assign(S,d.datos);S.cancelar=false;S.cancelable=false; // cancelar es apagar este hilo
    const r=await armarTrabajo(),pasa=[];
    if(r.mapa)pasa.push(r.mapa.dev.buffer,r.mapa.alt.buffer);if(r.rejilla)pasa.push(r.rejilla.H.buffer);
    self.postMessage({t:'fin',id:d.id,r},pasa);
  }catch(err){self.postMessage({t:'error',id:d.id,nombre:(err&&err.name)||'Error',mensaje:String((err&&err.message)||err)});}
};
self.postMessage({t:'listo'});

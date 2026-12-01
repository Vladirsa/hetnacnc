// Lo que el layout (componente del servidor) necesita del tema de los estudios: la clave guardada
// y el guion en línea que pone el tema en su envoltura antes del primer pintado (sin parpadeo).
// El resto vive en ./tema-estudio.
export const CLAVE_TEMA = "hetna-tema-estudio"

export const GUION_TEMA = `try{if(localStorage.getItem("${CLAVE_TEMA}")==="claro"){var z=document.currentScript&&document.currentScript.parentElement;if(z)z.setAttribute("data-tema","claro")}}catch(e){}`

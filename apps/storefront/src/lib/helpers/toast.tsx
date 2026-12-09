import { toast as sonnerToast } from 'sonner';

import { DoneIcon, ErrorIcon, CloseIcon } from '@/icons';
import { CLAVE_AGREGADO } from '@/lib/hetna/ofertas-emergentes';

export const toast = {
  info: ({ description, title }: { description?: string; title: string }) => {
    sonnerToast.info(title, {
      className: 'bg-blue-100 text-blue-900',
      description
    });
  },
  success: ({ description, title }: { description?: string; title: string }) => {
    sonnerToast.success(title, {
      description,
      duration: 10000,
      icon: <DoneIcon color="rgb(20, 83, 45)" />,
      cancel: {
        label: <CloseIcon size={22} color='rgba(9, 9, 9, 1)' className='cursor-pointer ml-auto' />,
        onClick: () => {}
      },
      cancelButtonStyle: {
        backgroundColor: 'transparent',
        border: 'none'
      },
      classNames: {
        icon: 'self-start pt-2',
        toast: 'items-start gap-3',
        title: 'text-md text-primary'
      }
    });
  },
  error: ({ description, title }: { description?: string; title: string }) => {
    sonnerToast.error(title, {
      description,
      // Ronda 14: el error se iba en 4 s y nadie lo alcanzaba a leer
      duration: 8000,
      icon: <ErrorIcon color="rgb(155, 34, 25)" />,
      cancel: {
        label: <CloseIcon size={22} color='rgba(9, 9, 9, 1)' className='cursor-pointer ml-auto' />,
        onClick: () => {}
      },
      cancelButtonStyle: {
        backgroundColor: 'transparent',
        border: 'none'
      },
      classNames: {
        icon: 'self-start pt-2',
        toast: 'items-start gap-3',
        title: 'text-md text-primary',
      }
    });
  }
};

// «Agregado · Ver carrito»: el mismo aviso para la ficha, la barra fija, el
// «+» de las tarjetas y las ofertas (ronda 3: sólo cambiaba el contador).
export const avisoAgregado = ({
  titulo,
  irAlCarrito,
  textos = { agregado: 'Agregado al carrito', ver: 'Ver carrito' },
}: {
  titulo?: string | null
  irAlCarrito: () => void
  textos?: { agregado: string; ver: string }
}) => {
  // La ventana de ofertas espera 15 s después de esto (ronda 4: salía
  // encima del aviso). Ver lib/hetna/ofertas-emergentes CLAVE_AGREGADO.
  try {
    sessionStorage.setItem(CLAVE_AGREGADO, String(Date.now()))
    window.dispatchEvent(new Event('hetna:agregado'))
  } catch {}
  sonnerToast.success(textos.agregado, {
    description: titulo || undefined,
    // Ronda 4: se iba antes de alcanzar a tocar «Ver carrito»
    duration: 8000,
    action: { label: textos.ver, onClick: irAlCarrito },
  })
}

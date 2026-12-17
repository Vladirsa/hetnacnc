// Iconos de las herramientas del CAM: todos del mismo estilo (línea, 24×24, toman el color del texto).
const TRAZOS: Record<string, React.ReactNode> = {
  disenar: (<><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></>),
  muebles: (<><rect x="4" y="3" width="16" height="18" rx="1.5" /><path d="M12 3v18M9 11v2M15 11v2" /></>),
  relieve: (<path d="m8 3 4 8 5-5 5 15H2L8 3Z" />),
  accesorios: (<><rect x="3" y="3" width="7.5" height="7.5" rx="1.2" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.2" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.2" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.2" /></>),
  "2d": (<><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="12" cy="12" r="4" /></>),
  "3d": (<><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5M12 22V12" /></>),
  torno: (<><path d="M3 9h18v6H3Z" /><path d="M7 9v6M17 9v6M12 5v4" /></>),
  simulador: (<><circle cx="12" cy="12" r="10" /><path d="m10 8 6 4-6 4Z" /></>),
}

export function IconoCam({ id, className = "h-[22px] w-[22px]" }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {TRAZOS[id]}
    </svg>
  )
}

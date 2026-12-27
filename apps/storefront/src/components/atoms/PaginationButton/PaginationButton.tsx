import Link from 'next/link';

import { cn } from '@/lib/utils';

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  className?: string;
  isActive?: boolean;
  disabled?: boolean;
  /** Con dirección es un enlace de verdad (Google lo puede seguir); sin ella, un botón. */
  href?: string;
  rel?: string;
  "data-testid"?: string;
}

export const PaginationButton = ({
  children,
  className = '',
  isActive = false,
  disabled = false,
  href,
  rel,
  "data-testid": dataTestId,
  ...props
}: ButtonProps) => {
  const clases = cn(
    'border w-9 sm:w-10 h-10 rounded-sm label-md flex items-center justify-center hover:bg-component-hover cursor-pointer',
    isActive && 'border-primary',
    disabled &&
      'border text-disabled bg-primary hover:bg-primary cursor-default',
    className
  );

  if (href && !disabled) {
    return (
      <Link
        href={href}
        rel={rel}
        scroll={false}
        prefetch={false}
        className={clases}
        aria-label={props['aria-label']}
        data-testid={dataTestId ?? 'pagination-button'}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      className={clases}
      disabled={disabled}
      data-testid={dataTestId ?? 'pagination-button'}
      {...props}
    >
      {children}
    </button>
  );
};

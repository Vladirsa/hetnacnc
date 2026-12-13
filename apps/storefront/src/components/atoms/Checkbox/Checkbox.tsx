"use client"
import { T } from "@/components/hetna/i18n/Idioma"
import { cn } from "@/lib/utils"
import { MinusHeavyIcon, TickThinIcon } from "@/icons"

interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  indeterminate?: boolean
  error?: boolean
  label?: string
  "data-testid"?: string
}

export function Checkbox({
  label,
  indeterminate,
  error,
  className,
  checked,
  "data-testid": dataTestId,
  ...props
}: CheckboxProps) {
  // Ronda 21 (Marisol, Héctor): la casilla de 20 px era difícil de tocar; el área táctil mide 44 px.
  return (
    <label className="flex min-h-[44px] min-w-[44px] items-center gap-2 cursor-pointer">
      <span
        className={cn(
          "checkbox-wrapper",
          checked && "!bg-action",
          error && "!border-negative",
          indeterminate && "!bg-action",
          props.disabled && "!bg-disabled !border-disabled !cursor-default",
          className
        )}
      >
        {indeterminate && !checked && !props.disabled && (
          <MinusHeavyIcon size={20} />
        )}
        {checked && !props.disabled && <TickThinIcon size={20} />}

        <input
          type="checkbox"
          className={cn(
            "w-[20px] h-[20px] opacity-0 cursor-pointer",
            props.disabled && "cursor-default"
          )}
          data-testid={dataTestId ?? 'checkbox'}
          // Ronda 16 (Marisol): se veía marcada pero el lector la anunciaba
          // desmarcada; el estado no llegaba al input real.
          checked={!!checked}
          readOnly={!props.onChange}
          aria-checked={indeterminate && !checked ? "mixed" : !!checked}
          {...props}
        />
      </span>
      <T>{label}</T>
    </label>
  )
}

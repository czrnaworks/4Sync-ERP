import { SelectHTMLAttributes, useId } from "react"
import { ChevronDown } from "lucide-react"

interface SelectOption {
  value: string
  label: string
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  options: SelectOption[]
}

export default function Select({
  label,
  options,
  className = "",
  id,
  required,
  ...props
}: SelectProps) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {label && (
        <label
          htmlFor={controlId}
          className="text-xs font-semibold text-[var(--text-secondary)] tracking-wide"
        >
          {label}
          {required && <span className="text-[var(--danger)]"> *</span>}
        </label>
      )}
      <div className="group relative min-w-0">
        <select
          id={controlId}
          required={required}
          className={`peer min-h-10 w-full min-w-0 cursor-pointer appearance-none truncate rounded-[8px] border border-[var(--control-border)] bg-[var(--control-bg)] py-2 pl-3 pr-10 text-sm font-medium text-[var(--text)] outline-none transition-[border-color,box-shadow,background-color] duration-150
            hover:border-[var(--text-muted)] hover:bg-[var(--surface-hover)]
            focus:border-[var(--primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]
            disabled:cursor-not-allowed disabled:opacity-50
            ${className}`}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} title={o.label}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)] transition-[color,transform] duration-150 group-hover:text-[var(--text-secondary)] peer-focus:rotate-180 peer-focus:text-[var(--primary)]"
        />
      </div>
    </div>
  )
}

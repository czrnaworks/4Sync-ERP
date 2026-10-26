import { InputHTMLAttributes, useId } from "react"

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export default function Input({
  label,
  error,
  className = "",
  id,
  required,
  ...props
}: InputProps) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const descriptionId = error ? `${controlId}-description` : undefined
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
      <input
        id={controlId}
        required={required}
        aria-invalid={!!error}
        aria-describedby={descriptionId}
        className={`min-h-10 w-full px-3 py-2 text-sm bg-[var(--control-bg)] border rounded-[8px] text-[var(--text)] placeholder:text-[var(--text-muted)]
          border-[var(--control-border)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)] outline-none transition
          ${error ? "border-[var(--danger)]" : ""} ${className}`}
        {...props}
      />
      {error && (
        <span id={descriptionId} className="text-xs text-[var(--danger)]">
          {error}
        </span>
      )}
    </div>
  )
}

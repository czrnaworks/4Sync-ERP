import { TextareaHTMLAttributes, useId } from "react"

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
}

export default function Textarea({
  label,
  className = "",
  id,
  required,
  ...props
}: TextareaProps) {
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
      <textarea
        id={controlId}
        required={required}
        className={`w-full px-3 py-2 text-sm bg-[var(--control-bg)] border rounded-[8px] text-[var(--text)] placeholder:text-[var(--text-muted)]
          border-[var(--control-border)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]
          outline-none transition resize-y ${className}`}
        {...props}
      />
    </div>
  )
}

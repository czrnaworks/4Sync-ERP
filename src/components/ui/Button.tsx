import { ButtonHTMLAttributes, ReactNode } from "react"

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost" | "danger" | "outline" | "success" | "warning"
  /* sm / md: 32px toolbar and form buttons. inline: 24px row-action pills.
     lg: 40px full-width form submits (login). */
  size?: "sm" | "md" | "lg" | "inline"
  children: ReactNode
}

const VARIANTS = {
  primary: "btn-primary",
  outline: "btn-secondary",
  ghost:
    "bg-transparent text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text)]",
  /* Soft tints: rose for reject/delete, emerald for approve/convert,
     amber for actions inside warning banners. */
  danger: "btn-tint btn-tint-danger",
  success: "btn-tint btn-tint-success",
  warning: "btn-tint btn-tint-warning",
}

const SIZES = {
  sm: "h-8 px-3 text-[12px] rounded-[8px]",
  md: "h-8 px-3.5 text-[12px] rounded-[8px]",
  lg: "h-10 px-4 text-sm rounded-[8px]",
  inline: "btn-inline h-6 px-2 text-[11px] rounded-[6px]",
}

export default function Button({
  variant = "primary",
  size = "md",
  type = "button",
  children,
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`btn inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap text-center font-semibold leading-none transition-[background-color,border-color,color,box-shadow,transform] duration-150 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

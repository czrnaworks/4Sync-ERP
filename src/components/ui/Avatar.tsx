interface AvatarProps {
  initials: string
  avatarColor: string
  avatarUrl?: string
  className?: string
}

/* Decorative profile photo (the name is always shown nearby) with an
   initials fallback when no photo is set. */
export default function Avatar({
  initials,
  avatarColor,
  avatarUrl,
  className = "h-8 w-8 rounded-full text-xs",
}: AvatarProps) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt=""
        className={`flex-none object-cover ${className}`}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center font-bold text-[var(--text)] ${className}`}
      style={{ backgroundColor: avatarColor }}
    >
      {initials || "?"}
    </span>
  )
}

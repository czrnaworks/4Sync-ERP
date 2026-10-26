import { useEffect, useState } from "react"

/* Single source of truth for the mobile layout; mirrors the CSS breakpoint. */
export const MOBILE_QUERY = "(max-width: 768px)"

export function isMobileViewport() {
  return window.matchMedia(MOBILE_QUERY).matches
}

export default function useIsMobile() {
  const [isMobile, setIsMobile] = useState(isMobileViewport)

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY)
    const update = () => setIsMobile(query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])

  return isMobile
}

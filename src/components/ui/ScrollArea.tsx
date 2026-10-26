import { HTMLAttributes, useRef } from "react"
import useVisibleItemCap, {
  VisibleItemCapOptions,
} from "../../hooks/useVisibleItemCap"

type ScrollAreaProps = HTMLAttributes<HTMLDivElement> & VisibleItemCapOptions

/* Scroll container showing 5 items on desktop and 4 below 1024px. */
export default function ScrollArea({
  desktop,
  mobile,
  items,
  fill,
  className = "",
  children,
  ...rest
}: ScrollAreaProps) {
  const ref = useRef<HTMLDivElement>(null)
  useVisibleItemCap(ref, { desktop, mobile, items, fill })
  return (
    <div ref={ref} className={`scroll-cap scroll-slim ${className}`} {...rest}>
      {children}
    </div>
  )
}

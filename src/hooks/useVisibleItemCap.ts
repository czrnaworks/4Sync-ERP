import { RefObject, useLayoutEffect } from "react"

export const DESKTOP_QUERY = "(min-width: 1024px)"

export interface VisibleItemCapOptions {
  /* Items visible before scrolling at >= 1024px. */
  desktop?: number
  /* Items visible before scrolling below 1024px. */
  mobile?: number
  /* Selector for countable items, relative to the scroll container. */
  items?: string
  /* When the card is stretched taller than the cap (side-by-side cards),
     grow the rows so the visible ones fill it with no dead space. */
  fill?: boolean
}

/* Caps a scroll container at exactly N measured items (plus gaps). Rows
   vary in height, so this measures real layout instead of guessing a
   max-height in CSS. */
export default function useVisibleItemCap(
  ref: RefObject<HTMLElement | null>,
  {
    desktop = 5,
    mobile = 4,
    items = ":scope > *",
    fill = true,
  }: VisibleItemCapOptions = {},
) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const query = window.matchMedia(DESKTOP_QUERY)
    let frame = 0

    const sizeProp = (item: HTMLElement) =>
      item.tagName === "TR" ? "height" : "minHeight"

    const apply = () => {
      frame = 0
      // Hidden (display: none) containers measure as 0; keep last values.
      if (el.getClientRects().length === 0) return
      const list = Array.from(el.querySelectorAll<HTMLElement>(items))
      list.forEach((item) => {
        item.style[sizeProp(item)] = ""
      })
      if (list.length === 0) {
        el.style.height = ""
        return
      }

      const cap = query.matches ? desktop : mobile
      const visible = list.slice(0, cap)
      const naturals = list.map((item) => item.getBoundingClientRect().height)
      const box = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      const borderTop = parseFloat(style.borderTopWidth) || 0
      const borderBottom = parseFloat(style.borderBottomWidth) || 0
      const paddingBottom = parseFloat(style.paddingBottom) || 0
      const lastBottom = visible[visible.length - 1].getBoundingClientRect().bottom
      // When more items follow, end the window in the gap after the last
      // visible item so the next one never peeks in.
      const nextTop = list[cap]?.getBoundingClientRect().top
      const tail =
        nextTop === undefined
          ? paddingBottom
          : Math.min(paddingBottom, Math.max(0, nextTop - lastBottom))
      // Horizontal scrollbar (wide desktop tables) sits inside the box.
      const scrollbar = Math.max(
        0,
        el.offsetHeight - el.clientHeight - borderTop - borderBottom,
      )
      const capHeight = Math.ceil(
        lastBottom - box.top + el.scrollTop + tail + borderBottom + scrollbar,
      )
      el.style.height = `${capHeight}px`

      if (!fill) return
      const extra = el.getBoundingClientRect().height - capHeight
      if (extra <= 1) return
      const share = extra / visible.length
      list.forEach((item, index) => {
        item.style[sizeProp(item)] = `${naturals[index] + share}px`
      })
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply)
    }

    apply()
    const resize = new ResizeObserver(schedule)
    resize.observe(el)
    // Rows added/removed or text edited; "class" only, so our own inline
    // style writes do not retrigger.
    const mutation = new MutationObserver(schedule)
    mutation.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class"],
    })
    query.addEventListener("change", schedule)
    // Web-font swaps change row heights without resizing the container.
    document.fonts?.ready.then(schedule)

    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      mutation.disconnect()
      query.removeEventListener("change", schedule)
      el.style.height = ""
      el.querySelectorAll<HTMLElement>(items).forEach((item) => {
        item.style[sizeProp(item)] = ""
      })
    }
  }, [ref, desktop, mobile, items, fill])
}

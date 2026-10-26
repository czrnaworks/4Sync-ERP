import {
  createContext,
  CSSProperties,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { CheckCircle2, Info, RotateCcw, X, XCircle } from "lucide-react"

export interface ToastOptions {
  message: string
  detail?: string
  tone?: "success" | "danger" | "info"
  /** Record the toast is about; a newer toast with the same key replaces it,
      so an Undo never outlives the state it would revert. */
  key?: string
  /** Shows an Undo button. Return false when there was nothing to revert. */
  onUndo?: () => boolean | void
  /** Milliseconds before auto-dismiss (default 6000). */
  duration?: number
}

interface ToastRecord extends ToastOptions {
  id: number
}

const ToastContext = createContext<((toast: ToastOptions) => void) | null>(null)

const MAX_TOASTS = 3
const ICONS = { success: CheckCircle2, danger: XCircle, info: Info }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback((toast: ToastOptions) => {
    const id = nextId.current++
    setToasts((current) =>
      [
        ...current.filter((existing) => !toast.key || existing.key !== toast.key),
        { ...toast, id },
      ].slice(-MAX_TOASTS),
    )
  }, [])

  const undo = useCallback(
    (toast: ToastRecord) => {
      dismiss(toast.id)
      const undone = toast.onUndo?.() !== false
      show({
        key: toast.key,
        message: undone ? "Action undone" : "Already undone",
        detail: toast.message,
        tone: "info",
        duration: 3000,
      })
    },
    [dismiss, show],
  )

  const value = useMemo(() => show, [show])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="toast-region" role="region" aria-label="Status messages" aria-live="polite">
          {toasts.map((toast) => {
            const Icon = ICONS[toast.tone ?? "success"]
            return (
              <div
                key={toast.id}
                role="status"
                className="toast"
                data-tone={toast.tone ?? "success"}
              >
                <Icon aria-hidden="true" className="toast-icon" />
                <div className="toast-body">
                  <p className="toast-message">{toast.message}</p>
                  {toast.detail && <p className="toast-detail">{toast.detail}</p>}
                </div>
                {toast.onUndo && (
                  <button type="button" className="toast-undo" onClick={() => undo(toast)}>
                    <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  className="toast-close"
                  aria-label="Dismiss message"
                  onClick={() => dismiss(toast.id)}
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
                {/* The countdown bar drives auto-dismiss; hover/focus pause it. */}
                <span
                  aria-hidden="true"
                  className="toast-timer"
                  style={{ "--toast-ms": `${toast.duration ?? 6000}ms` } as CSSProperties}
                  onAnimationEnd={() => dismiss(toast.id)}
                />
              </div>
            )
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error("useToast must be used within ToastProvider")
  return show
}

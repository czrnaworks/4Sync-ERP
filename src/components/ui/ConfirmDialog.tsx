import { ReactNode } from "react"
import Modal from "./Modal"
import Button from "./Button"

export interface ConfirmDetail {
  label: string
  value: ReactNode
}

interface ConfirmDialogProps {
  open: boolean
  title: string
  description?: ReactNode
  details?: ConfirmDetail[]
  confirmLabel: string
  tone?: "success" | "danger" | "primary"
  onConfirm: () => void
  onCancel: () => void
}

/* Compact centered confirmation for consequential actions. Esc, the
   backdrop, the header close button, and Cancel all back out safely. */
export default function ConfirmDialog({
  open,
  title,
  description,
  details = [],
  confirmLabel,
  tone = "primary",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} width="max-w-sm">
      <div className="flex flex-col gap-4">
        {description && (
          <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        )}
        {details.length > 0 && (
          <dl className="confirm-summary">
            {details.map((detail) => (
              <div key={detail.label} className="confirm-summary-row">
                <dt>{detail.label}</dt>
                <dd>{detail.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="text-[12px] text-[var(--text-muted)]">
          You can undo this for a few seconds afterwards.
        </p>
        <div className="modal-actions">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={tone} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

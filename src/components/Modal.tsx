import { useEffect, useRef, type ReactNode } from 'react'

interface Props { label: string; wide?: boolean; onClose: () => void; children: ReactNode }

/** A dialog that also closes with Escape or a click outside it. */
export function Modal({ label, wide, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="modal"
      data-wide={wide || undefined}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-body">{children}</div>
    </dialog>
  )
}

import { useEffect, useRef } from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onCancel();
      }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-[#2A2A38] bg-[#16161C] p-0 text-[#F4F4F6] shadow-2xl backdrop:bg-black/70"
    >
      <div className="p-6">
        <h2 className="text-[16px] font-semibold text-[#F4F4F6]">{title}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#9A9AA8]">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="whitespace-nowrap rounded-md border border-[#2A2A38] bg-transparent px-4 py-2 text-[13px] font-medium text-[#F4F4F6] transition-colors hover:bg-[#24242F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9875FF]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`whitespace-nowrap rounded-md px-4 py-2 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
              destructive
                ? 'bg-[#DC2626] text-white hover:bg-[#EF4444] focus-visible:outline-[#EF4444]'
                : 'bg-[#9875FF] text-[#101014] hover:bg-[#A78AFF] focus-visible:outline-[#9875FF]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

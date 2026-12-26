import { AlertCircle, Check, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const icon =
    toast.type === 'success' ? (
      <Check className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
    ) : toast.type === 'error' ? (
      <AlertCircle className="h-4 w-4 shrink-0 text-[#F87171]" aria-hidden="true" />
    ) : (
      <Info className="h-4 w-4 shrink-0 text-[#5B8DEF]" aria-hidden="true" />
    );

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-2.5 rounded-md border border-[#2E2E3D] bg-[#1C1C25] px-3.5 py-2.5 text-[13px] text-[#F4F4F6] shadow-xl"
    >
      {icon}
      <span className="leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 shrink-0 rounded p-0.5 text-[#9A9AA8] hover:text-[#F4F4F6]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

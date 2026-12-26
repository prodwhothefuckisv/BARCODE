import { FormEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, template: 'classic' | 'blank') => void;
}

export function NewProjectModal({ open, onClose, onCreate }: NewProjectModalProps) {
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<'classic' | 'blank'>('classic');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      setName('');
      setTemplate('classic');
      setError('');
      el.showModal();
      setTimeout(() => inputRef.current?.focus(), 20);
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a project name to continue.');
      inputRef.current?.focus();
      return;
    }
    onCreate(trimmed, template);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-[#2A2A38] bg-[#16161C] p-0 text-[#F4F4F6] shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[16px] font-semibold text-[#F4F4F6]">New Project</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new project dialog"
            className="rounded-md p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5">
          <label
            htmlFor="new-project-name"
            className="block text-[13px] font-medium text-[#D2D2DC]"
          >
            Track title
          </label>
          <input
            ref={inputRef}
            id="new-project-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. Půlnoční Jízda"
            maxLength={80}
            className="mt-1.5 w-full rounded-md border border-[#2A2A38] bg-[#101014] px-3 py-2 text-[14px] text-[#F4F4F6] placeholder-[#6E6E7D] transition-colors focus:border-[#9875FF] focus:outline-none"
          />
          {error && <p className="mt-1.5 text-[12px] text-[#F87171]">{error}</p>}
        </div>

        <div className="mt-5">
          <span className="block text-[13px] font-medium text-[#D2D2DC]">
            Song structure
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTemplate('classic')}
              className={`rounded-md border px-3 py-2.5 text-left transition-colors ${
                template === 'classic'
                  ? 'border-[#9875FF] bg-[#9875FF]/12 text-[#F4F4F6]'
                  : 'border-[#262632] bg-[#101014] text-[#9A9AA8] hover:border-[#3A3A4A] hover:text-[#F4F4F6]'
              }`}
            >
              <div className="text-[13px] font-semibold">Full Structure</div>
              <div className="mt-0.5 text-[12px] text-[#9A9AA8]">
                Intro, Verse, Chorus, Bridge, Outro
              </div>
            </button>
            <button
              type="button"
              onClick={() => setTemplate('blank')}
              className={`rounded-md border px-3 py-2.5 text-left transition-colors ${
                template === 'blank'
                  ? 'border-[#9875FF] bg-[#9875FF]/12 text-[#F4F4F6]'
                  : 'border-[#262632] bg-[#101014] text-[#9A9AA8] hover:border-[#3A3A4A] hover:text-[#F4F4F6]'
              }`}
            >
              <div className="text-[13px] font-semibold">Blank Sheet</div>
              <div className="mt-0.5 text-[12px] text-[#9A9AA8]">
                Start with a single Verse 1
              </div>
            </button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap rounded-md border border-[#2A2A38] px-4 py-2 text-[13px] font-medium text-[#F4F4F6] transition-colors hover:bg-[#24242F]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="whitespace-nowrap rounded-md bg-[#9875FF] px-4 py-2 text-[13px] font-semibold text-[#101014] transition-colors hover:bg-[#A78AFF]"
          >
            Create Project
          </button>
        </div>
      </form>
    </dialog>
  );
}

import { useState } from 'react';
import { Monitor, Download, Check, X, Terminal, Copy } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface DesktopInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DesktopInstallModal({ isOpen, onClose }: DesktopInstallModalProps) {
  const { isInstallable, isInstalled, install, hasPrompt } = usePWAInstall();
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  if (!isOpen) return null;

  const copyToClipboard = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleInstallClick = async () => {
    if (hasPrompt) {
      const ok = await install();
      if (ok) {
        onClose();
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="desktop-install-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg rounded-xl border border-[#2E2E3C] bg-[#14141B] p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#242430]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#9875FF]/10 text-[#9875FF]">
              <Monitor className="h-5 w-5" />
            </div>
            <div>
              <h2 id="desktop-install-title" className="text-base font-semibold text-[#F4F4F6]">
                Instalace BARCODE do počítače (EXE / Desktop)
              </h2>
              <p className="text-xs text-[#9A9AA8]">
                Spouštějte BARCODE offline přímo z plochy Windows nebo panelu úloh
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#20202B] hover:text-[#F4F4F6]"
            aria-label="Zavřít"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-4 pt-4 text-xs text-[#C5C5D2]">
          {/* Method 1: Desktop PWA App (One-click) */}
          <div className="rounded-lg border border-[#2A2A38] bg-[#1A1A24] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#9875FF] text-[10px] font-bold text-[#101014]">
                  1
                </span>
                <span className="font-semibold text-[#F4F4F6] text-sm">
                  Přímá instalace do Windows (Doporučeno)
                </span>
              </div>
              {isInstalled && (
                <span className="inline-flex items-center gap-1 rounded bg-[#103020] px-2 py-0.5 text-[11px] font-medium text-[#4ADE80]">
                  <Check className="h-3 w-3" /> Nainstalováno
                </span>
              )}
            </div>
            <p className="mt-2 text-[#9A9AA8] leading-relaxed">
              Vytvoří zástupce na ploše, v nabídce Start a spouští se ve vlastním samostatném okně
              bez lišt prohlížeče se 100% offline podporou.
            </p>

            <div className="mt-3">
              {isInstalled ? (
                <div className="flex items-center gap-2 text-emerald-400 text-xs bg-[#102A1C] border border-[#164E2E] rounded-md px-3 py-2">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>Aplikace je již v počítači nainstalována jako samostatný program.</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#9875FF] px-4 py-2.5 text-xs font-semibold text-[#101014] transition-colors hover:bg-[#A78AFF]"
                >
                  <Download className="h-4 w-4" />
                  Nainstalovat nyní do Windows
                </button>
              ) : (
                <div className="text-xs text-[#9A9AA8] bg-[#20202D] rounded-md p-2.5 border border-[#2D2D3E]">
                  💡 <strong>Tip pro Chrome / Edge / Brave:</strong> Klikněte na ikonu instalace v adresním řádku prohlížeče (nebo v menu: <em>Další nástroje &gt; Vytvořit zástupce / Nainstalovat BARCODE</em>).
                </div>
              )}
            </div>
          </div>

          {/* Method 2: Standalone .EXE via Electron */}
          <div className="rounded-lg border border-[#2A2A38] bg-[#1A1A24] p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#5B8DEF] text-[10px] font-bold text-[#101014]">
                2
              </span>
              <span className="font-semibold text-[#F4F4F6] text-sm">
                Sestavení binárního BARCODE.exe (Electron)
              </span>
            </div>
            <p className="mt-2 text-[#9A9AA8] leading-relaxed">
              Projekt obsahuje kompletní konfiguraci pro <strong>Electron</strong> a sestavení přenosného <code className="bg-[#121218] px-1 py-0.5 rounded text-[#9875FF]">BARCODE.exe</code>:
            </p>

            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between rounded bg-[#101016] border border-[#222230] px-3 py-1.5 font-mono text-[11px] text-[#A5B4FC]">
                <span>npm run make:exe</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard('npm run make:exe', 1)}
                  className="p-1 hover:text-white transition-colors text-[#6E6E85]"
                  title="Kopírovat příkaz"
                >
                  {copiedIndex === 1 ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>

              <div className="flex items-center justify-between rounded bg-[#101016] border border-[#222230] px-3 py-1.5 font-mono text-[11px] text-[#A5B4FC]">
                <span>npm run electron:start</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard('npm run electron:start', 2)}
                  className="p-1 hover:text-white transition-colors text-[#6E6E85]"
                  title="Kopírovat příkaz"
                >
                  {copiedIndex === 2 ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <p className="mt-2 text-[11px] text-[#7A7A8E]">
              Příkaz vygeneruje složku <code className="text-[#B0B0C0]">dist-electron/BARCODE-win32-x64/BARCODE.exe</code>.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#20202B] px-4 py-2 text-xs font-medium text-[#F4F4F6] transition-colors hover:bg-[#2A2A38]"
          >
            Zavřít
          </button>
        </div>
      </div>
    </div>
  );
}

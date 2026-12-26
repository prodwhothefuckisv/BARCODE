import { useState } from 'react';
import { Monitor, Download, Check } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { DesktopInstallModal } from './DesktopInstallModal';

export function DesktopInstallButton() {
  const { isInstallable, isInstalled, install, hasPrompt } = usePWAInstall();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleClick = async () => {
    if (hasPrompt) {
      const ok = await install();
      if (!ok) {
        setIsModalOpen(true);
      }
    } else {
      setIsModalOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9875FF] ${
          isInstalled
            ? 'border border-[#263E2B] bg-[#122316] text-[#4ADE80] hover:bg-[#162D1C]'
            : 'border border-[#323244] bg-[#191924] text-[#D8D8E5] hover:border-[#9875FF]/60 hover:bg-[#20202F] hover:text-[#FFFFFF]'
        }`}
        title="Instalace aplikace BARCODE do počítače (PWA / Standalone EXE)"
      >
        {isInstalled ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
            <span className="hidden lg:inline">Desktop App</span>
          </>
        ) : (
          <>
            <Monitor className="h-3.5 w-3.5 text-[#9875FF]" />
            <span className="hidden sm:inline">Instalovat do PC</span>
            <span className="sm:hidden">PC / EXE</span>
          </>
        )}
      </button>

      <DesktopInstallModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}

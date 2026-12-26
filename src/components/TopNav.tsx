import { Plus } from 'lucide-react';
import { ActiveView } from '../types/barcode';
import { DesktopInstallButton } from './DesktopInstallButton';

interface TopNavProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onNewProject: () => void;
}

const NAV_ITEMS: { id: ActiveView; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'studio', label: 'Studio' },
  { id: 'projects', label: 'Projects' },
  { id: 'settings', label: 'Settings' },
];

export function TopNav({ activeView, onNavigate, onNewProject }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#262632] bg-[#101014]/95 backdrop-blur-sm">
      <div className="flex h-13 items-center justify-between gap-4 px-4 sm:h-14 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9875FF]"
          aria-label="BARCODE Dashboard"
        >
          <svg
            width="18"
            height="16"
            viewBox="0 0 18 16"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="0" y="2" width="2" height="12" rx="0.5" fill="#F4F4F6" />
            <rect x="4" y="0" width="1.5" height="16" rx="0.5" fill="#9875FF" />
            <rect x="7.5" y="3" width="3" height="10" rx="0.5" fill="#F4F4F6" />
            <rect x="12.5" y="1" width="1.5" height="14" rx="0.5" fill="#5B8DEF" />
            <rect x="16" y="3" width="2" height="10" rx="0.5" fill="#F4F4F6" />
          </svg>
          <span className="text-[15px] font-bold tracking-[0.14em] text-[#F4F4F6]">
            BARCODE
          </span>
        </button>

        {/* Zone 2: Desktop single-line primary navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative shrink-0 whitespace-nowrap py-1.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9875FF] ${
                  isActive
                    ? 'text-[#F4F4F6]'
                    : 'text-[#9A9AA8] hover:text-[#F4F4F6]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[14px] h-[2px] bg-[#9875FF]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary action & Desktop installer */}
        <div className="flex shrink-0 items-center gap-2">
          <DesktopInstallButton />
          <button
            type="button"
            onClick={onNewProject}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#9875FF] px-3 py-1.5 text-[13px] font-semibold text-[#101014] transition-colors duration-150 hover:bg-[#A78AFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9875FF] sm:px-3.5"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            <span className="hidden sm:inline">New Project</span>
            <span className="sm:hidden">New</span>
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row — fits all 4 views with zero clipping */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center justify-around border-t border-[#20202B] px-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex-1 whitespace-nowrap py-2 text-center text-[12px] font-medium transition-colors ${
                isActive ? 'text-[#F4F4F6]' : 'text-[#9A9AA8]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 bottom-0 h-[2px] bg-[#9875FF]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

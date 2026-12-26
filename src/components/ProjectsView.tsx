import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileJson,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SongProject } from '../types/barcode';
import {
  countProjectStats,
  exportProjectAsJson,
  exportProjectAsMarkdown,
  exportProjectAsTxt,
  formatRelativeTime,
} from '../utils/exportUtils';
import { ConfirmModal } from './ConfirmModal';

interface ProjectsViewProps {
  projects: SongProject[];
  activeProjectId: string | null;
  onOpenProject: (id: string) => void;
  onNewProject: () => void;
  onRenameProject: (id: string, newName: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportJson: (file: File) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ProjectsView({
  projects,
  activeProjectId,
  onOpenProject,
  onNewProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onImportJson,
  onNotify,
}: ProjectsViewProps) {
  const [search, setSearch] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [pendingDelete, setPendingDelete] = useState<SongProject | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.beat?.fileName.toLowerCase().includes(q) ?? false) ||
        p.notes.toLowerCase().includes(q)
    );
  }, [projects, search]);

  const startRename = (project: SongProject) => {
    setRenamingId(project.id);
    setRenameDraft(project.name);
  };

  const commitRename = () => {
    if (!renamingId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameProject(renamingId, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <main className="mx-auto w-full max-w-[1160px] px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col justify-between gap-4 border-b border-[#262632] pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[#F4F4F6]">
            Projects
          </h1>
          <p className="mt-1 text-[13px] text-[#9A9AA8]">
            Stored locally in IndexedDB. Lyrics and beat metadata save automatically.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJson(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#2A2A38] bg-[#16161C] px-3 py-2 text-[13px] font-medium text-[#D2D2DC] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={onNewProject}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#9875FF]/60 bg-[#9875FF]/12 px-3.5 py-2 text-[13px] font-semibold text-[#C4B0FF] transition-colors hover:bg-[#9875FF]/22 hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Project
          </button>
        </div>
      </div>

      {/* Search bar */}
      {projects.length > 0 && (
        <div className="mt-5 flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6E6E7D]"
              aria-hidden="true"
            />
            <label htmlFor="projects-search" className="sr-only">
              Search projects
            </label>
            <input
              id="projects-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by title or beat filename..."
              className="w-full rounded-md border border-[#262632] bg-[#16161C] py-2 pr-3 pl-9 text-[13px] text-[#F4F4F6] placeholder-[#6E6E7D] focus:border-[#9875FF] focus:outline-none"
            />
          </div>
          <span className="font-mono-tabular text-[12px] text-[#9A9AA8]">
            {filtered.length} of {projects.length}
          </span>
        </div>
      )}

      {/* List */}
      {projects.length === 0 ? (
        <div className="mt-8 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#2E2E3D] bg-[#16161C]/60 px-6 py-16 text-center">
          <FolderOpen className="h-8 w-8 text-[#6E6E7D]" aria-hidden="true" />
          <h2 className="mt-4 text-[16px] font-semibold text-[#F4F4F6]">
            Your library is empty
          </h2>
          <p className="mt-1.5 text-[13px] text-[#9A9AA8]">
            Create a new track or import a BARCODE JSON backup.
          </p>
          <button
            type="button"
            onClick={onNewProject}
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#9875FF] px-4 py-2 text-[13px] font-semibold text-[#101014] hover:bg-[#A78AFF]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Project
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-lg border border-[#262632] bg-[#16161C] px-6 py-12 text-center text-[13px] text-[#9A9AA8]">
          No projects match "{search}".
        </div>
      ) : (
        <div className="mt-5 overflow-hidden rounded-lg border border-[#262632] bg-[#16161C]">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_96px_96px_264px] items-center gap-4 border-b border-[#262632] px-5 py-2.5 text-[12px] font-medium text-[#9A9AA8] md:grid">
            <span>Track</span>
            <span>Instrumental</span>
            <span className="text-right">Lyrics</span>
            <span className="text-right">Modified</span>
            <span className="text-right">Actions</span>
          </div>

          <div className="divide-y divide-[#262632]">
            {filtered.map((project) => {
              const stats = countProjectStats(project);
              const bpm = project.beat?.manualBpm ?? project.beat?.detectedBpm;
              const key = project.beat?.manualKey ?? project.beat?.detectedKey;
              const isRenaming = renamingId === project.id;

              return (
                <div
                  key={project.id}
                  className="grid grid-cols-1 items-center gap-3 px-5 py-3.5 transition-colors hover:bg-[#1D1D26] md:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_96px_96px_264px] md:gap-4"
                >
                  {/* Title */}
                  <div className="min-w-0">
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          commitRename();
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <label htmlFor={`rename-${project.id}`} className="sr-only">
                          New name for {project.name}
                        </label>
                        <input
                          id={`rename-${project.id}`}
                          type="text"
                          value={renameDraft}
                          autoFocus
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="min-w-0 flex-1 rounded border border-[#9875FF] bg-[#101014] px-2 py-1 text-[13px] text-[#F4F4F6] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save rename"
                          className="rounded p-1 text-[#34D399] hover:bg-[#24242F]"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          aria-label="Cancel rename"
                          className="rounded p-1 text-[#9A9AA8] hover:bg-[#24242F]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className="truncate text-left text-[14px] font-semibold text-[#F4F4F6] hover:text-[#9875FF]"
                        >
                          {project.name}
                        </button>
                        {project.id === activeProjectId && (
                          <span className="shrink-0 text-[11px] font-medium text-[#9875FF]">
                            Open
                          </span>
                        )}
                      </div>
                    )}
                    <div className="mt-0.5 flex items-center gap-2 text-[12px] text-[#9A9AA8]">
                      <span className="font-mono-tabular">
                        {stats.sectionCount} sections
                      </span>
                      {bpm && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{bpm} BPM</span>
                        </>
                      )}
                      {key && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{key}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Beat */}
                  <div className="truncate text-[13px] text-[#9A9AA8]">
                    {project.beat ? project.beat.fileName : '—'}
                  </div>

                  {/* Lines */}
                  <div className="font-mono-tabular text-[13px] text-[#D2D2DC] md:text-right">
                    {stats.nonEmptyLines} lines
                  </div>

                  {/* Updated */}
                  <div className="font-mono-tabular text-[12px] text-[#9A9AA8] md:text-right">
                    {formatRelativeTime(project.updatedAt)}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-nowrap items-center gap-1 md:justify-end">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="whitespace-nowrap rounded px-2.5 py-1 text-[12px] font-medium text-[#9875FF] transition-colors hover:bg-[#9875FF]/15"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => startRename(project)}
                      aria-label={`Rename ${project.name}`}
                      title="Rename"
                      className="rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateProject(project.id)}
                      aria-label={`Duplicate ${project.name}`}
                      title="Duplicate"
                      className="rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportProjectAsTxt(project);
                        onNotify(`Exported "${project.name}.txt"`, 'success');
                      }}
                      aria-label={`Export ${project.name} as TXT`}
                      title="Export TXT"
                      className="rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportProjectAsMarkdown(project);
                        onNotify(`Exported "${project.name}.md"`, 'success');
                      }}
                      aria-label={`Export ${project.name} as Markdown`}
                      title="Export Markdown"
                      className="rounded px-1.5 py-1 font-mono-tabular text-[11px] font-medium text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
                    >
                      MD
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportProjectAsJson(project);
                        onNotify(`Backed up "${project.name}.barcode.json"`, 'success');
                      }}
                      aria-label={`Export ${project.name} backup JSON`}
                      title="Backup JSON"
                      className="rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
                    >
                      <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(project)}
                      aria-label={`Delete ${project.name}`}
                      title="Delete"
                      className="rounded p-1.5 text-[#9A9AA8] transition-colors hover:bg-[#DC2626]/20 hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete project?"
        description={
          pendingDelete
            ? `This permanently deletes "${pendingDelete.name}", all lyrics, and its stored instrumental from this browser.`
            : ''
        }
        confirmLabel="Delete Project"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteProject(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </main>
  );
}

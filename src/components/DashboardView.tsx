import { useRef } from 'react';
import { ArrowRight, FolderOpen, Plus, Upload } from 'lucide-react';
import { SongProject } from '../types/barcode';
import { countProjectStats, formatRelativeTime } from '../utils/exportUtils';
import { formatTime } from '../audio/audioAnalysis';

interface DashboardViewProps {
  projects: SongProject[];
  activeProjectId: string | null;
  onOpenProject: (id: string) => void;
  onNewProject: () => void;
  onGoToProjects: () => void;
  onImportJson: (file: File) => void;
}

export function DashboardView({
  projects,
  activeProjectId,
  onOpenProject,
  onNewProject,
  onGoToProjects,
  onImportJson,
}: DashboardViewProps) {
  const importInputRef = useRef<HTMLInputElement>(null);

  const recentProjects = projects.slice(0, 6);
  const totalLines = projects.reduce(
    (sum, p) => sum + countProjectStats(p).nonEmptyLines,
    0
  );
  const beatsAttached = projects.filter((p) => Boolean(p.beat)).length;
  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;

  return (
    <main className="mx-auto w-full max-w-[1160px] px-4 py-8 sm:px-6 sm:py-12">
      {/* Compact studio header */}
      <section className="flex flex-col justify-between gap-6 border-b border-[#262632] pb-8 md:flex-row md:items-end">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#F4F4F6] sm:text-[34px]">
            Songwriting Workspace
          </h1>
          <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-[#9A9AA8]">
            Upload an instrumental, write bars, and get live phonetic Czech rhyme
            suggestions offline in your browser.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <input
            ref={importInputRef}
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
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-[#2A2A38] bg-[#16161C] px-3.5 py-2 text-[13px] font-medium text-[#D2D2DC] transition-colors hover:bg-[#24242F] hover:text-[#F4F4F6]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import Backup
          </button>
          {activeProject && (
            <button
              type="button"
              onClick={() => onOpenProject(activeProject.id)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-[#9875FF]/60 bg-[#9875FF]/12 px-4 py-2 text-[13px] font-semibold text-[#C4B0FF] transition-colors hover:bg-[#9875FF]/22 hover:text-white"
            >
              Open Studio
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* Lightweight real summary strip (unboxed, hairline separated) */}
      <section className="grid grid-cols-3 gap-6 border-b border-[#262632] py-6">
        <div>
          <div className="text-[12px] text-[#9A9AA8]">Saved projects</div>
          <div className="font-mono-tabular mt-1 text-[22px] font-semibold text-[#F4F4F6]">
            {projects.length}
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#9A9AA8]">Lines written</div>
          <div className="font-mono-tabular mt-1 text-[22px] font-semibold text-[#F4F4F6]">
            {totalLines}
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#9A9AA8]">Beats attached</div>
          <div className="font-mono-tabular mt-1 text-[22px] font-semibold text-[#F4F4F6]">
            {beatsAttached}
          </div>
        </div>
      </section>

      {/* Recently opened projects */}
      <section className="pt-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[15px] font-semibold text-[#F4F4F6]">Recent Projects</h2>
          {projects.length > 0 && (
            <button
              type="button"
              onClick={onGoToProjects}
              className="whitespace-nowrap text-[13px] font-medium text-[#9A9AA8] transition-colors hover:text-[#F4F4F6]"
            >
              View all ({projects.length})
            </button>
          )}
        </div>

        {recentProjects.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#2E2E3D] bg-[#16161C]/60 px-6 py-16 text-center">
            <FolderOpen className="h-8 w-8 text-[#6E6E7D]" aria-hidden="true" />
            <h3 className="mt-4 text-[16px] font-semibold text-[#F4F4F6]">
              No projects yet
            </h3>
            <p className="mt-1.5 max-w-sm text-[13px] text-[#9A9AA8]">
              Create your first song to attach an instrumental, structure verses, and write
              with real-time Czech rhyme matching.
            </p>
            <button
              type="button"
              onClick={onNewProject}
              className="mt-6 inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-[#9875FF] px-4 py-2 text-[13px] font-semibold text-[#101014] transition-colors hover:bg-[#A78AFF]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create First Project
            </button>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#262632] rounded-lg border border-[#262632] bg-[#16161C]">
            {recentProjects.map((project) => {
              const stats = countProjectStats(project);
              const bpm = project.beat?.manualBpm ?? project.beat?.detectedBpm;
              const key = project.beat?.manualKey ?? project.beat?.detectedKey;
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className="group flex w-full flex-col gap-2 px-5 py-4 text-left transition-colors hover:bg-[#1D1D26] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-3">
                      <span className="truncate text-[15px] font-semibold text-[#F4F4F6] group-hover:text-white">
                        {project.name}
                      </span>
                      {project.id === activeProjectId && (
                        <span className="shrink-0 text-[12px] font-medium text-[#9875FF]">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#9A9AA8]">
                      <span className="truncate max-w-[260px]">
                        {project.beat ? project.beat.fileName : 'No beat uploaded'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {stats.nonEmptyLines} lines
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
                      {project.beat?.duration ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {formatTime(project.beat.duration)}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-5 text-[12px] text-[#9A9AA8]">
                    <span className="font-mono-tabular whitespace-nowrap">
                      {formatRelativeTime(project.updatedAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-[#D2D2DC] group-hover:text-[#9875FF]">
                      Open
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

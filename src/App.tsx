/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveView,
  AppSettings,
  DEFAULT_SETTINGS,
  LexicalEntry,
  PartOfSpeech,
  SongProject,
} from './types/barcode';
import {
  clearAllLocalData,
  deleteCustomLexiconEntry,
  deleteProject,
  hasInitializedStarter,
  listCustomLexicon,
  listProjects,
  loadSettings,
  markStarterInitialized,
  saveCustomLexiconEntry,
  saveProject,
  saveSettings,
} from './storage/db';
import { createEmptyProject, createId, createStarterProject } from './data/seedProject';
import { createCustomLexicalEntry } from './rhyme/czechLexicon';
import { parseImportedProjectJson } from './utils/exportUtils';
import { TopNav } from './components/TopNav';
import { DashboardView } from './components/DashboardView';
import { ProjectsView } from './components/ProjectsView';
import { SettingsView } from './components/SettingsView';
import { StudioView } from './components/StudioView';
import { NewProjectModal } from './components/NewProjectModal';
import { Toast, ToastMessage, ToastType } from './components/Toast';

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [projects, setProjects] = useState<SongProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS });
  const [customLexicon, setCustomLexicon] = useState<LexicalEntry[]>([]);
  const [newProjectModalOpen, setNewProjectModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const notify = useCallback((message: string, type: ToastType = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: createId('t'), message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Load persisted data from IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loadedProjects, loadedSettings, loadedCustom, initialized] =
          await Promise.all([
            listProjects(),
            loadSettings(),
            listCustomLexicon(),
            hasInitializedStarter(),
          ]);

        if (cancelled) return;

        let initialProjects = loadedProjects;
        if (!initialized && loadedProjects.length === 0) {
          const starter = createStarterProject();
          await saveProject(starter);
          await markStarterInitialized();
          initialProjects = [starter];
        }

        setProjects(initialProjects);
        setSettings(loadedSettings);
        setCustomLexicon(loadedCustom);
        setActiveProjectId(initialProjects[0]?.id ?? null);

        // Support ?autostart=1 or ?view=studio
        const params = new URLSearchParams(window.location.search);
        if (
          (params.get('autostart') === '1' || params.get('view') === 'studio') &&
          initialProjects.length > 0
        ) {
          setActiveView('studio');
        }
      } catch {
        notify('Local browser storage could not be initialized. Changes may not persist.', 'error');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [notify]);

  // Global Escape closes modal overlays cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && newProjectModalOpen) {
        setNewProjectModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [newProjectModalOpen]);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;

  // Debounced auto-save helper
  const persistProjectDebounced = useCallback(
    (updated: SongProject) => {
      setSaveStatus('saving');
      const existing = saveTimersRef.current.get(updated.id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(async () => {
        try {
          await saveProject(updated);
          setSaveStatus('saved');
        } catch {
          setSaveStatus('saved');
          notify('Failed to auto-save project locally.', 'error');
        }
      }, settings.autoSaveDelayMs || 350);
      saveTimersRef.current.set(updated.id, timer);
    },
    [settings.autoSaveDelayMs, notify]
  );

  const handleChangeProject = useCallback(
    (next: SongProject) => {
      const stamped: SongProject = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      setProjects((prev) =>
        prev.map((p) => (p.id === stamped.id ? stamped : p))
      );
      persistProjectDebounced(stamped);
    },
    [persistProjectDebounced]
  );

  const handleOpenProject = useCallback(
    async (id: string) => {
      const now = new Date().toISOString();
      setActiveProjectId(id);
      setActiveView('studio');
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated = { ...p, lastOpenedAt: now };
          saveProject(updated).catch(() => undefined);
          return updated;
        })
      );
    },
    []
  );

  const handleCreateProject = useCallback(
    async (name: string, template: 'classic' | 'blank') => {
      const created = createEmptyProject(name, template);
      created.preferences = {
        rhymeHighlighting: settings.defaultRhymeHighlighting,
        showSyllables: settings.defaultShowSyllables,
        showBarNumbers: settings.defaultShowBarNumbers,
        linesPerBar: settings.defaultLinesPerBar,
        syllableWindow: settings.defaultSyllableWindow,
      };
      try {
        await saveProject(created);
        setProjects((prev) => [created, ...prev]);
        setActiveProjectId(created.id);
        setActiveView('studio');
        notify(`Created "${created.name}"`, 'success');
      } catch {
        notify('Could not create project in local storage.', 'error');
      }
    },
    [settings, notify]
  );

  const handleRenameProject = useCallback(
    async (id: string, newName: string) => {
      const now = new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated = { ...p, name: newName, updatedAt: now };
          saveProject(updated).catch(() => undefined);
          return updated;
        })
      );
      notify(`Renamed to "${newName}"`, 'success');
    },
    [notify]
  );

  const handleDuplicateProject = useCallback(
    async (id: string) => {
      const orig = projects.find((p) => p.id === id);
      if (!orig) return;
      const now = new Date().toISOString();
      const copy: SongProject = {
        ...orig,
        id: createId('proj'),
        name: `${orig.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
        // Don't alias the same audioId so deleting copy won't delete original's audio
        beat: null,
        loop: { enabled: false, start: 0, end: 0 },
        sections: orig.sections.map((s) => ({
          ...s,
          id: createId('sec'),
          lines: s.lines.map((l) => ({ ...l, id: createId('ln') })),
        })),
      };
      try {
        await saveProject(copy);
        setProjects((prev) => [copy, ...prev]);
        notify(`Duplicated "${orig.name}" (lyrics copied)`, 'success');
      } catch {
        notify('Failed to duplicate project.', 'error');
      }
    },
    [projects, notify]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      const target = projects.find((p) => p.id === id);
      try {
        await deleteProject(id, target?.beat?.audioId);
        setProjects((prev) => {
          const remaining = prev.filter((p) => p.id !== id);
          if (activeProjectId === id) {
            setActiveProjectId(remaining[0]?.id ?? null);
          }
          return remaining;
        });
        notify(`Deleted "${target?.name ?? 'project'}"`, 'info');
      } catch {
        notify('Could not delete project from local storage.', 'error');
      }
    },
    [projects, activeProjectId, notify]
  );

  const handleImportJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const imported = parseImportedProjectJson(text);
        await saveProject(imported);
        setProjects((prev) => [imported, ...prev]);
        setActiveProjectId(imported.id);
        setActiveView('studio');
        notify(`Imported "${imported.name}"`, 'success');
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Failed to import JSON backup.',
          'error'
        );
      }
    },
    [notify]
  );

  const handleUpdateSettings = useCallback(
    async (next: AppSettings) => {
      setSettings(next);
      try {
        await saveSettings(next);
      } catch {
        notify('Could not save settings locally.', 'error');
      }
    },
    [notify]
  );

  const handleAddCustomWord = useCallback(
    async (word: string, pos: PartOfSpeech) => {
      const entry = createCustomLexicalEntry(word, pos);
      try {
        await saveCustomLexiconEntry(entry);
        setCustomLexicon((prev) => {
          const filtered = prev.filter((e) => e.normalized !== entry.normalized);
          return [entry, ...filtered];
        });
        notify(`Added "${entry.word}" to custom lexicon`, 'success');
      } catch {
        notify('Could not save custom word.', 'error');
      }
    },
    [notify]
  );

  const handleRemoveCustomWord = useCallback(
    async (normalized: string) => {
      try {
        await deleteCustomLexiconEntry(normalized);
        setCustomLexicon((prev) => prev.filter((e) => e.normalized !== normalized));
        notify('Removed word from custom lexicon', 'info');
      } catch {
        notify('Could not remove custom word.', 'error');
      }
    },
    [notify]
  );

  const handleClearAllData = useCallback(async () => {
    try {
      await clearAllLocalData();
      await markStarterInitialized();
      setProjects([]);
      setCustomLexicon([]);
      setActiveProjectId(null);
      setSettings({ ...DEFAULT_SETTINGS });
      setActiveView('dashboard');
      notify('Cleared all local BARCODE data.', 'info');
    } catch {
      notify('Could not clear local data.', 'error');
    }
  }, [notify]);

  const handleNavigate = (view: ActiveView) => {
    if (view === 'studio' && !activeProject) {
      setNewProjectModalOpen(true);
      return;
    }
    setActiveView(view);
  };

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#101014] text-[13px] text-[#9A9AA8]">
        Loading BARCODE...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#101014] text-[#F4F4F6]">
      <TopNav
        activeView={activeView}
        onNavigate={handleNavigate}
        onNewProject={() => setNewProjectModalOpen(true)}
      />

      {activeView === 'dashboard' && (
        <DashboardView
          projects={projects}
          activeProjectId={activeProjectId}
          onOpenProject={handleOpenProject}
          onNewProject={() => setNewProjectModalOpen(true)}
          onGoToProjects={() => setActiveView('projects')}
          onImportJson={handleImportJson}
        />
      )}

      {activeView === 'projects' && (
        <ProjectsView
          projects={projects}
          activeProjectId={activeProjectId}
          onOpenProject={handleOpenProject}
          onNewProject={() => setNewProjectModalOpen(true)}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onImportJson={handleImportJson}
          onNotify={notify}
        />
      )}

      {activeView === 'settings' && (
        <SettingsView
          settings={settings}
          customLexicon={customLexicon}
          onUpdateSettings={handleUpdateSettings}
          onAddCustomWord={handleAddCustomWord}
          onRemoveCustomWord={handleRemoveCustomWord}
          onClearAllData={handleClearAllData}
        />
      )}

      {activeView === 'studio' && activeProject && (
        <StudioView
          project={activeProject}
          settings={settings}
          customLexicon={customLexicon}
          saveStatus={saveStatus}
          onChangeProject={handleChangeProject}
          onAddCustomWord={handleAddCustomWord}
          onNotify={notify}
        />
      )}

      <NewProjectModal
        open={newProjectModalOpen}
        onClose={() => setNewProjectModalOpen(false)}
        onCreate={handleCreateProject}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

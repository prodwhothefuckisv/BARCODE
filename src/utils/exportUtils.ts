import { SongProject } from '../types/barcode';
import { createId } from '../data/seedProject';

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFileName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\-_]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'barcode-track'
  );
}

/** Export lyrics as clean plain text preserving sections and line breaks */
export function exportProjectAsTxt(project: SongProject): void {
  const lines: string[] = [];
  lines.push(project.name.toUpperCase());
  const bpm = project.beat?.manualBpm ?? project.beat?.detectedBpm;
  const key = project.beat?.manualKey ?? project.beat?.detectedKey;
  if (bpm || key) {
    const meta = [bpm ? `${bpm} BPM` : null, key ?? null].filter(Boolean).join(' · ');
    lines.push(meta);
  }
  lines.push('');

  for (const section of project.sections) {
    lines.push(`[${section.name}]`);
    for (const line of section.lines) {
      lines.push(line.text);
    }
    lines.push('');
  }

  triggerDownload(lines.join('\n').trimEnd() + '\n', `${safeFileName(project.name)}.txt`, 'text/plain;charset=utf-8');
}

/** Export lyrics as formatted Markdown preserving song structure */
export function exportProjectAsMarkdown(project: SongProject): void {
  const lines: string[] = [];
  lines.push(`# ${project.name}`);
  lines.push('');
  const bpm = project.beat?.manualBpm ?? project.beat?.detectedBpm;
  const key = project.beat?.manualKey ?? project.beat?.detectedKey;
  if (bpm || key || project.beat?.fileName) {
    const parts: string[] = [];
    if (project.beat?.fileName) parts.push(`**Beat:** ${project.beat.fileName}`);
    if (bpm) parts.push(`**BPM:** ${bpm}`);
    if (key) parts.push(`**Key:** ${key}`);
    lines.push(parts.join(' · '));
    lines.push('');
  }

  for (const section of project.sections) {
    lines.push(`## ${section.name}`);
    lines.push('');
    for (const line of section.lines) {
      lines.push(line.text ? `${line.text}  ` : '');
    }
    lines.push('');
  }

  if (project.notes.trim()) {
    lines.push('---');
    lines.push(`*Notes:* ${project.notes.trim()}`);
    lines.push('');
  }

  triggerDownload(lines.join('\n').trimEnd() + '\n', `${safeFileName(project.name)}.md`, 'text/markdown;charset=utf-8');
}

/** Export full project backup JSON (metadata, lyrics, beat metadata — audio binary excluded) */
export function exportProjectAsJson(project: SongProject): void {
  const payload = {
    format: 'barcode-project-v1',
    exportedAt: new Date().toISOString(),
    project,
  };
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `${safeFileName(project.name)}.barcode.json`,
    'application/json;charset=utf-8'
  );
}

/** Validate and parse an imported JSON backup file */
export function parseImportedProjectJson(rawJson: string): SongProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  const candidate =
    typeof parsed === 'object' && parsed !== null && 'project' in parsed
      ? (parsed as { project: unknown }).project
      : parsed;

  if (typeof candidate !== 'object' || candidate === null) {
    throw new Error('Invalid BARCODE project format.');
  }

  const p = candidate as Partial<SongProject>;
  if (!Array.isArray(p.sections) || typeof p.name !== 'string') {
    throw new Error('Project file is missing required song structure fields.');
  }

  const now = new Date().toISOString();
  return {
    id: createId('proj'),
    name: p.name.trim() || 'Imported Track',
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : now,
    updatedAt: now,
    lastOpenedAt: now,
    language: 'cs',
    sections: p.sections.map((s) => ({
      id: createId('sec'),
      name: typeof s.name === 'string' ? s.name : 'Section',
      lines: Array.isArray(s.lines)
        ? s.lines.map((l) => ({
            id: createId('ln'),
            text: typeof l.text === 'string' ? l.text : '',
          }))
        : [{ id: createId('ln'), text: '' }],
    })),
    // Clear audioId because audio binary is not embedded in JSON backup
    beat: null,
    loop: { enabled: false, start: 0, end: 0 },
    preferences: p.preferences ?? {
      rhymeHighlighting: true,
      showSyllables: true,
      showBarNumbers: true,
      linesPerBar: 1,
      syllableWindow: 2,
    },
    notes: typeof p.notes === 'string' ? p.notes : '',
    syncVersion: 1,
  };
}

/** Human-readable relative timestamp */
export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function countProjectStats(project: SongProject): {
  totalLines: number;
  nonEmptyLines: number;
  estimatedBars: number;
  sectionCount: number;
} {
  let totalLines = 0;
  let nonEmptyLines = 0;
  for (const s of project.sections) {
    totalLines += s.lines.length;
    for (const l of s.lines) {
      if (l.text.trim().length > 0) nonEmptyLines += 1;
    }
  }
  const lpb = Math.max(0.5, project.preferences.linesPerBar || 1);
  return {
    totalLines,
    nonEmptyLines,
    estimatedBars: Math.ceil(nonEmptyLines / lpb),
    sectionCount: project.sections.length,
  };
}

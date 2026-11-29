import { OWN_KIND, OWN_VERSION, type OwnRecord } from './types';

/** The JSON file Export writes: the draft and answers (enough to rebuild), plus the built model for reference. */
export function ownExportText(r: OwnRecord): string {
  return JSON.stringify({ kind: OWN_KIND, version: OWN_VERSION, id: r.id, exportedAt: new Date().toISOString(), note: 'Your company model from the Cyber Shopfloor Simulator. Keep it private: it describes your business.', draft: r.draft, readiness: r.readiness, company: r.company }, null, 2);
}

/** Starts a browser download of a Blob (no network: an object URL). */
export function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileSafe = (name: string) => name.replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'company';

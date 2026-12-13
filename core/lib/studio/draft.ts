import { blockContentKey, importBlocks } from "../blocks/model.ts";

export interface DraftProfile { name: string; links: any[]; [key: string]: any }
export interface DraftHistory { present: DraftProfile; past: DraftProfile[]; future: DraftProfile[]; revision: number }
export const copyProfile = (profile: DraftProfile): DraftProfile => JSON.parse(JSON.stringify(profile));
function canonical(value: any): any {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => [key, canonical(value[key])]));
  return value;
}
export function profileKey(profile: DraftProfile): string {
  const { owner: _owner, passport: _passport, ...content } = profile;
  return JSON.stringify(canonical({ ...content, links: JSON.parse(blockContentKey(profile.links || [])) }));
}
export const draftIdentityKey = (profile: DraftProfile) => JSON.stringify(canonical(profile));
export function createHistory(profile: DraftProfile): DraftHistory {
  return { present: copyProfile(profile), past: [], future: [], revision: 0 };
}
export function recordDraft(history: DraftHistory, profile: DraftProfile, coalesce = false): DraftHistory {
  if (draftIdentityKey(profile) === draftIdentityKey(history.present)) return history;
  return { present: copyProfile(profile), past: coalesce && history.past.length ? history.past : [...history.past, history.present].slice(-50), future: [], revision: history.revision + 1 };
}
export function travelDraft(history: DraftHistory, direction: "undo" | "redo"): DraftHistory {
  const from = direction === "undo" ? history.past : history.future;
  if (!from.length) return history;
  const present = copyProfile(from[from.length - 1]);
  return direction === "undo"
    ? { present, past: from.slice(0, -1), future: [...history.future, history.present], revision: history.revision + 1 }
    : { present, past: [...history.past, history.present], future: from.slice(0, -1), revision: history.revision + 1 };
}
export const draftStorageKey = (scope: string) => `basetree:studio:v1:${scope.toLowerCase()}`;
export interface StoredDraft { version: 1; scope: string; baseline: string; savedAt: number; profile: DraftProfile }
export function encodeDraft(scope: string, baseline: DraftProfile, profile: DraftProfile): string {
  return JSON.stringify({ version: 1, scope, baseline: profileKey(baseline), savedAt: Date.now(), profile });
}
export function decodeDraft(raw: string | null, scope: string, name: string): StoredDraft | null {
  if (!raw) return null;
  const draft = JSON.parse(raw);
  if (draft.version !== 1 || draft.scope !== scope || draft.profile?.name !== name || typeof draft.baseline !== "string" || !Number.isFinite(draft.savedAt)) throw new Error("This saved draft is incompatible with the current page.");
  draft.profile.links = importBlocks(draft.profile.links);
  return draft;
}

/** Only consecutive edits to the same textual field are eligible for coalescing. */
export function typingKey(before: DraftProfile, after: DraftProfile): string | null {
  const changed: string[] = [];
  const visit = (left: any, right: any, path: string) => {
    if (JSON.stringify(left) === JSON.stringify(right)) return;
    if (left && right && typeof left === "object" && typeof right === "object" && Array.isArray(left) === Array.isArray(right)) {
      if (Array.isArray(left) && (left.length !== right.length || left.some((item, index) => item?.id !== right[index]?.id))) { changed.push("structural"); return; }
      for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) visit(left[key], right[key], path ? `${path}.${key}` : key);
    } else changed.push(typeof left === "string" && typeof right === "string" ? path : "structural");
  };
  visit(before, after, "");
  return changed.length === 1 && /^(title|subtitle|bio|skills|links\.\d+\.(title|url|content))$/.test(changed[0]) ? changed[0] : null;
}

export const KINDS = ['task', 'idea', 'research', 'draft'] as const;
export type Kind = typeof KINDS[number];
export const PRIORITIES = ['urgent', 'high', 'normal', 'low'] as const;
export type Priority = typeof PRIORITIES[number];
export const priorityLabels: Record<Priority, string> = { urgent: '紧急', high: '高', normal: '普通', low: '低' };
export const priorityHints: Record<Priority, string> = { urgent: '优先处理', high: '比较重要', normal: '按自己的节奏', low: '有空再做' };
export type SortOrder = 'newest' | 'priority' | 'due';
export interface Entry {
  id: string; title: string; body: string; kind: Kind; tags: string[];
  priority: Priority; due: string; starred: boolean; completedAt: string | null;
  deletedAt: string | null; createdAt: string; updatedAt: string;
}
export interface Snapshot { version: 2; entries: Entry[] }
export type View = 'all' | 'starred' | 'completed' | 'trash' | Kind;
export const kindLabels: Record<Kind, string> = { task: '待办', idea: '灵感', research: '待查', draft: '文案' };
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function entryTitle(title: string, body: string): string {
  return title.trim() || [...body.trim().replace(/\s+/g, ' ')].slice(0, 20).join('');
}
export function displayDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  return `${year}年${month}月${day}日`;
}
export function newEntry(kind: Kind = 'idea'): Entry {
  const now = new Date().toISOString();
  // randomUUID needs a secure context; LAN HTTP previews still have getRandomValues.
  const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : (() => {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const hex = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  })();
  return { id, title: '', body: '', kind, tags: [], priority: 'normal', due: '', starred: false, completedAt: null, deletedAt: null, createdAt: now, updatedAt: now };
}
const validTime = (v: unknown): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v));
function validDate(value: unknown): value is string {
  if (value === '') return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T12:00:00');
  return Number.isFinite(d.getTime()) && localDate(d) === value;
}
export function parseSnapshot(raw: string): Snapshot {
  const data = JSON.parse(raw);
  if (!data || ![1, 2].includes(data.version) || !Array.isArray(data.entries) || data.entries.length > 50000) throw new Error('备份格式或版本不支持');
  const ids = new Set<string>();
  const entries = data.entries.map((e: Entry) => {
    if (!e || typeof e.id !== 'string' || !e.id || ids.has(e.id) || typeof e.title !== 'string' || !e.title.trim() || e.title.length > 120 ||
      typeof e.body !== 'string' || e.body.length > 100000 || !KINDS.includes(e.kind) || !Array.isArray(e.tags) || e.tags.length > 12 ||
      !e.tags.every(t => typeof t === 'string' && t.length > 0 && t.length <= 24) || !PRIORITIES.includes(e.priority) ||
      !validDate(e.due) || typeof e.starred !== 'boolean' || !validTime(e.createdAt) || !validTime(e.updatedAt) ||
      !(e.completedAt === null || validTime(e.completedAt)) || !(e.deletedAt === null || validTime(e.deletedAt))) throw new Error('备份中有无效或重复记录');
    ids.add(e.id);
    return { id: e.id, title: e.title, body: e.body, kind: e.kind, tags: [...e.tags], priority: e.priority, due: e.due,
      starred: e.starred, completedAt: e.completedAt, deletedAt: e.deletedAt, createdAt: e.createdAt, updatedAt: e.updatedAt };
  });
  return { version: 2, entries };
}
export function mergeEntries(current: Entry[], incoming: Entry[]): Entry[] {
  const map = new Map(current.map(e => [e.id, e]));
  for (const e of incoming) {
    const existing = map.get(e.id);
    if (!existing || Date.parse(e.updatedAt) > Date.parse(existing.updatedAt)) map.set(e.id, e);
  }
  return [...map.values()];
}
export function selectEntries(entries: Entry[], view: View, query = '', tag = '', sort: SortOrder = 'newest'): Entry[] {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter(e => {
    if (view === 'trash') { if (!e.deletedAt) return false; }
    else if (e.deletedAt) return false;
    if (view === 'completed' && !e.completedAt) return false;
    if (view !== 'completed' && view !== 'trash' && e.completedAt) return false;
    if (view === 'starred' && !e.starred) return false;
    if (KINDS.includes(view as Kind) && e.kind !== view) return false;
    if (tag && !e.tags.includes(tag)) return false;
    const text = `${e.title} ${e.body} ${e.tags.join(' ')} ${kindLabels[e.kind]}`.toLocaleLowerCase();
    return terms.every(t => text.includes(t));
  }).sort((a, b) => {
    if (sort === 'priority' && a.priority !== b.priority) return PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority);
    if (sort === 'due' && a.due !== b.due) return (a.due || '9999').localeCompare(b.due || '9999');
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

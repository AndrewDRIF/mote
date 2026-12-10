import { describe, expect, it } from 'vitest';
import { entryTitle, mergeEntries, newEntry, parseSnapshot, selectEntries, type Entry } from './domain';

const item = (changes: Partial<Entry> = {}): Entry => ({ ...newEntry(), title: '测试记录', ...changes });
describe('portable backup validation', () => {
  it('round trips Unicode, multiline content, state and tags', () => {
    const entry = item({ body: '文案\n第二行 👋', tags: ['工作', '灵感'], deletedAt: new Date().toISOString() });
    expect(parseSnapshot(JSON.stringify({ version: 1, entries: [entry] })).entries).toEqual([entry]);
  });
  it('rejects unsupported versions, duplicate IDs, malformed content and dates', () => {
    const e = item();
    for (const data of [{ version: 3, entries: [] }, { version: 1, entries: [e, e] },
      ...[{ due: '2026-02-30' }, { title: '' }, { body: null }, { kind: 'unknown' }, { updatedAt: 'bad' }, { tags: [7] }].map(p => ({ version: 1, entries: [{ ...e, ...p }] }))]) {
      expect(() => parseSnapshot(JSON.stringify(data))).toThrow();
    }
  });
  it('loads existing v1 records without changing their priorities, IDs or contents', () => {
    const entries = [item({ priority: 'normal' }), item({ priority: 'high' })];
    expect(parseSnapshot(JSON.stringify({ version: 1, entries }))).toEqual({ version: 2, entries });
    const expanded = [item({ priority: 'urgent' }), item({ priority: 'low' })];
    expect(parseSnapshot(JSON.stringify({ version: 2, entries: expanded })).entries).toEqual(expanded);
    expect(() => parseSnapshot(JSON.stringify({ version: 2, entries: [item({ priority: 'invalid' as Entry['priority'] })] }))).toThrow();
  });
  it('merges without duplication and preserves the newest deletion/completion', () => {
    const old = item({ updatedAt: '2026-12-01T00:00:00Z' });
    const newer = { ...old, updatedAt: '2026-12-02T00:00:00Z', deletedAt: '2026-12-02T00:00:00Z' };
    expect(mergeEntries([newer], [old])).toEqual([newer]);
    expect(mergeEntries([old], [newer, item()])).toHaveLength(2);
  });
});
describe('views and retrieval', () => {
  it('keeps records visible regardless of whether a date was set or passed', () => {
    const entries = [item({ due: '2000-01-01' }), item({ due: '2099-01-01' }), item()];
    expect(selectEntries(entries, 'all')).toHaveLength(3);
  });
  it('searches content and tags, combines all terms and excludes archived states', () => {
    const entry = item({ body: '学习 React', tags: ['工作'] });
    expect(selectEntries([entry], 'all', 'react 工作')).toEqual([entry]);
    expect(selectEntries([entry], 'all', 'vue 工作')).toEqual([]);
    expect(selectEntries([entry], 'all', '', '生活')).toEqual([]);
    expect(selectEntries([{ ...entry, completedAt: new Date().toISOString() }], 'all')).toEqual([]);
    expect(selectEntries([{ ...entry, deletedAt: new Date().toISOString() }], 'completed')).toEqual([]);
  });
  it('sorts by due date with undated entries last and by high priority', () => {
    const noDue = item(); const due = item({ due: '2026-12-11' }); const urgent = item({ priority: 'high' });
    expect(selectEntries([noDue, due], 'all', '', '', 'due')[0]).toEqual(due);
    expect(selectEntries([noDue, urgent], 'all', '', '', 'priority')[0]).toEqual(urgent);
  });
  it('orders all four priorities, keeping newest first within the same priority', () => {
    const normal = item({ priority: 'normal' });
    const low = item({ priority: 'low' });
    const highOld = item({ priority: 'high', createdAt: '2026-12-01T00:00:00Z' });
    const highNew = item({ priority: 'high', createdAt: '2026-12-02T00:00:00Z' });
    const urgent = item({ priority: 'urgent' });
    expect(selectEntries([low, normal, highOld, urgent, highNew], 'all', '', '', 'priority')).toEqual([urgent, highNew, highOld, normal, low]);
  });
});
describe('optional title', () => {
  it('uses content as the default title and preserves a manually supplied name', () => {
    expect(entryTitle('  ', '\n  想做一个记录工具\n  支持语音输入 ')).toBe('想做一个记录工具 支持语音输入');
    expect([...entryTitle('', '🌱'.repeat(30))]).toHaveLength(20);
    expect(entryTitle(' 手动标题 ', '另一段内容')).toBe('手动标题');
    expect(entryTitle('', ' \n ')).toBe('');
  });
});

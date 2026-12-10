import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { parseSnapshot, type Snapshot } from './domain';

const KEY = 'mote.data.v1';
const LEGACY_KEY = 'shinian.data.v1';
export interface EntryRepository { load(): Promise<Snapshot>; save(data: Snapshot): Promise<void> }
async function read(key: string) {
  return Capacitor.isNativePlatform() ? (await Preferences.get({ key })).value : localStorage.getItem(key);
}
async function write(key: string, value: string) {
  if (Capacitor.isNativePlatform()) await Preferences.set({ key, value });
  else localStorage.setItem(key, value);
}
// Replace this adapter with a database/sync repository without changing the UI.
export const repository: EntryRepository = {
  async load() {
    const current = await read(KEY);
    const legacy = current === null ? await read(LEGACY_KEY) : null;
    const raw = current ?? legacy;
    if (raw === null) return { version: 2, entries: [] };
    const snapshot = parseSnapshot(raw);
    if (current === null && legacy !== null) await write(KEY, raw);
    return snapshot;
  },
  async save(data) {
    await write(KEY, JSON.stringify(data));
  }
};
export async function exportBackup(data: Snapshot) {
  const value = JSON.stringify(data, null, 2);
  const filename = `MOTE-拾念备份-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  if (Capacitor.isNativePlatform()) {
    const file = await Filesystem.writeFile({ path: filename, data: value, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: '保存 MOTE 备份', files: [file.uri], dialogTitle: '将备份保存到文件或发送到自己的设备' });
  } else {
    const url = URL.createObjectURL(new Blob([value], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}

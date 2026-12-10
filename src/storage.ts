import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { parseSnapshot, type Snapshot } from './domain';

const KEY = 'shinian.data.v1';
export interface EntryRepository { load(): Promise<Snapshot>; save(data: Snapshot): Promise<void> }
// Replace this adapter with a database/sync repository without changing the UI.
export const repository: EntryRepository = {
  async load() {
    const raw = Capacitor.isNativePlatform() ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
    return raw === null ? { version: 2, entries: [] } : parseSnapshot(raw);
  },
  async save(data) {
    const value = JSON.stringify(data);
    if (Capacitor.isNativePlatform()) await Preferences.set({ key: KEY, value });
    else localStorage.setItem(KEY, value);
  }
};
export async function exportBackup(data: Snapshot) {
  const value = JSON.stringify(data, null, 2);
  const filename = `拾念备份-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  if (Capacitor.isNativePlatform()) {
    const file = await Filesystem.writeFile({ path: filename, data: value, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: '保存拾念备份', files: [file.uri], dialogTitle: '将备份保存到文件或发送到自己的设备' });
  } else {
    const url = URL.createObjectURL(new Blob([value], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}

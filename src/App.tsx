import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Archive, ArrowDownToLine, ArrowUpFromLine, Check, CheckCheck, ChevronDown, ChevronRight, Circle, CalendarDays, Feather, FileText, Hash, Inbox, LayoutGrid, Lightbulb, ListTodo, LoaderCircle, Plus, RotateCcw, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Star, Trash2, X } from 'lucide-react';
import { KINDS, PRIORITIES, priorityLabels, priorityHints, kindLabels, displayDate, entryTitle, mergeEntries, newEntry, parseSnapshot, selectEntries, type Entry, type Kind, type Snapshot, type SortOrder, type View } from './domain';
import { exportBackup, repository } from './storage';
import BrowserUpdates from './BrowserUpdates';
import { DatePicker, SortPicker, Toast, type ToastMessage } from './controls';

const icons = { task: ListTodo, idea: Lightbulb, research: Search, draft: FileText };
const viewLabels: Record<View, string> = { all: '全部记录', starred: '星标收藏', completed: '已经完成', trash: '回收站', ...kindLabels };
const subtitles: Record<View, string> = {
  all: '先把念头放在这里，再慢慢让它发生。',
  starred: '那些值得被反复看见的想法。', completed: '每一个小小的完成，都算数。', trash: '暂时放下的念头，也可以重新拾起。',
  task: '不必一次做完，先迈出下一步。', idea: '灵光一闪的时候，让它有处可去。', research: '留住好奇，等有空时再探索。', draft: '把此刻想说的话，好好存下来。'
};
function Modal({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = ref.current!; el.showModal(); el.querySelector('textarea')?.focus(); return () => el.close(); }, []);
  return <dialog ref={ref} className={`modal ${className}`} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="关闭"><X size={21} /></button></div>{children}
  </dialog>;
}
function Editor({ initial, onSave, onClose, busy }: { initial: Entry; onSave: (entry: Entry) => Promise<void>; onClose: () => void; busy: boolean }) {
  const [entry, setEntry] = useState(initial);
  const [tags, setTags] = useState(initial.tags.join(' '));
  const [error, setError] = useState('');
  const isNew = initial.title === '';
  const [moreOpen, setMoreOpen] = useState(!isNew);
  const moreId = useId();
  const dirty = JSON.stringify(entry) !== JSON.stringify(initial) || tags !== initial.tags.join(' ');
  const close = () => { if (!busy && (!dirty || window.confirm('还有未保存的内容，确定放弃吗？'))) onClose(); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanedTags = [...new Set(tags.split(/[\s,，#]+/).map(t => t.trim()).filter(Boolean))];
    if (!entry.title.trim() && !entry.body.trim()) { setError('先写一点内容，再把它收好。'); return; }
    if (cleanedTags.length > 12 || cleanedTags.some(t => t.length > 24)) { setError('最多 12 个标签，每个不超过 24 字'); return; }
    setError('');
    try { await onSave({ ...entry, title: entryTitle(entry.title, entry.body), tags: cleanedTags, updatedAt: new Date().toISOString() }); }
    catch { setError('本地保存失败，草稿已保留在此处。请检查剩余空间后重试。'); }
  };
  const tagCount = new Set(tags.split(/[\s,，#]+/).map(tag => tag.trim()).filter(Boolean)).size;
  const summary = [priorityLabels[entry.priority], entry.due ? displayDate(entry.due) : '不设日期', tagCount ? `${tagCount} 个标签` : '', entry.starred ? '已加星标' : '', entry.title.trim() ? '有标题' : ''].filter(Boolean).join(' · ');
  const extras = <div className="editor-extras">
    <label className="editor-field"><span>标题<small>可不填，自动从内容取名</small></span><input id="entry-title" aria-label="标题" placeholder="想起名字时，再填一个也可以" maxLength={120} value={entry.title} onChange={e => setEntry({ ...entry, title: e.target.value })} /></label>
    <section className="priority-section" aria-label="优先级"><div className="field-caption"><span>优先级</span><small>按重要程度整理</small></div><div className="priority-picker" role="group" aria-label="选择优先级">{PRIORITIES.map(priority => <button type="button" key={priority} className={`priority-choice priority-${priority} ${entry.priority === priority ? 'selected' : ''}`} aria-pressed={entry.priority === priority} onClick={() => setEntry({ ...entry, priority })}><span><i />{priorityLabels[priority]}{entry.priority === priority && <Check size={13} />}</span><small>{priorityHints[priority]}</small></button>)}</div></section>
    <label className="editor-field"><span><Hash size={14} />标签</span><input aria-label="标签" placeholder="空格分隔，如 工作 写作" value={tags} onChange={e => setTags(e.target.value)} maxLength={400} /></label>
    <DatePicker value={entry.due} onChange={due => setEntry({ ...entry, due })} />
    <div className="editor-options"><button type="button" className={`option-pill ${entry.starred ? 'is-starred' : ''}`} onClick={() => setEntry({ ...entry, starred: !entry.starred })}><Star size={16} fill={entry.starred ? 'currentColor' : 'none'} />{entry.starred ? '已加星标' : '加个星标'}</button></div>
  </div>;
  return <Modal title={isNew ? '留住一个念头' : '编辑记录'} onClose={close} className={`editor ${isNew ? 'editor-compact' : 'editor-full'}`}>
    <form className="editor-form" onSubmit={submit}>
      <div className="editor-body">
        <div className="kind-picker">{KINDS.map(k => { const Icon = icons[k]; return <button type="button" key={k} className={`kind-option ${entry.kind === k ? 'selected' : ''}`} onClick={() => setEntry({ ...entry, kind: k })}><Icon size={18} />{kindLabels[k]}</button>; })}</div>
        <label className="sr-only" htmlFor="entry-body">详细内容</label><textarea id="entry-body" className="body-input" placeholder="直接说说或写下你的想法……" maxLength={100000} rows={isNew ? 4 : 6} value={entry.body} onChange={e => setEntry({ ...entry, body: e.target.value })} autoFocus />
        {isNew ? <>
          <button type="button" className="more-toggle" aria-expanded={moreOpen} aria-controls={moreId} onClick={() => setMoreOpen(!moreOpen)}><span className="more-toggle-icon"><SlidersHorizontal size={17} /></span><span><strong>补充信息</strong><small>{summary}</small></span><ChevronDown className={moreOpen ? 'expanded' : ''} size={17} /></button>
          {moreOpen && <div id={moreId} className="editor-more">{extras}</div>}
        </> : extras}
      </div>
      <footer className="editor-footer">
        {error && <p role="alert" className="inline-error">{error}</p>}
        {!isNew && <span>先记下来，就已经是开始。</span>}
        <button type="submit" className="primary" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}保存记录</button>
      </footer>
    </form>
  </Modal>;
}
function EntryCard({ entry, onEdit, onPatch, onDelete, onTag }: { entry: Entry; onEdit: () => void; onPatch: (changes: Partial<Entry>) => void; onDelete: () => void; onTag: (tag: string) => void }) {
  const Icon = icons[entry.kind];
  return <article className={`entry-card ${entry.kind} ${entry.completedAt ? 'is-completed' : ''}`}>
    <div className="card-top"><span className={`kind-badge ${entry.kind}`}><Icon size={13} />{kindLabels[entry.kind]}</span><div className="card-top-actions"><span className={`card-priority priority-${entry.priority}`} title={`${priorityLabels[entry.priority]}优先级`}><i />{priorityLabels[entry.priority]}</span><button className={`icon-button star-button ${entry.starred ? 'is-starred' : ''}`} aria-label={entry.starred ? '取消星标' : '添加星标'} onClick={() => onPatch({ starred: !entry.starred })}><Star size={17} fill={entry.starred ? 'currentColor' : 'none'} /></button></div></div>
    <button className="card-content" onClick={onEdit}><h3>{entry.title}</h3>{entry.body && <p>{entry.body}</p>}{!entry.body && <p className="no-body">给这个念头留一点生长的空间。</p>}</button>
    {entry.tags.length > 0 && <div className="tags">{entry.tags.map(t => <button key={t} onClick={() => onTag(t)}>#{t}</button>)}</div>}
    <div className="card-footer"><span>{entry.due ? <><CalendarDays size={13} />{displayDate(entry.due)}</> : <>{new Date(entry.createdAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })} 记录</>}</span>
      <div className="card-actions">{entry.deletedAt ? <button className="text-button" onClick={() => onPatch({ deletedAt: null })}><RotateCcw size={15} />恢复</button> : <button className={`complete-button ${entry.completedAt ? 'done' : ''}`} onClick={() => onPatch({ completedAt: entry.completedAt ? null : new Date().toISOString() })} aria-label={entry.completedAt ? '标为未完成' : '标为完成'}>{entry.completedAt ? <CheckCheck size={17} /> : <Circle size={17} />}<span>{entry.completedAt ? '已完成' : '完成'}</span></button>}<button className="icon-button delete-button" onClick={onDelete} aria-label={entry.deletedAt ? '永久删除' : '移入回收站'}><Trash2 size={15} /></button></div>
    </div>
  </article>;
}
export default function App() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const current = useRef<Entry[]>([]);
  const queue = useRef(Promise.resolve());
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [view, setView] = useState<View>('all');
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState<SortOrder>('newest');
  const [editor, setEditor] = useState<Entry | null>(null);
  const [settings, setSettings] = useState(false);
  const [pendingImport, setPendingImport] = useState<Snapshot | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const stateForBack = useRef({ editor, settings, pendingImport, confirmDelete, view });
  stateForBack.current = { editor, settings, pendingImport, confirmDelete, view };

  useEffect(() => {
    let active = true;
    repository.load().then(data => { if (active) { current.current = data.entries; setEntries(data.entries); setLoaded(true); } }).catch(() => { if (active) setLoadError('本地数据读取失败。为保护已有记录，已暂停写入。请先重新打开应用；仍失败时可检查浏览器存储权限或恢复备份。'); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); searchRef.current?.focus(); } };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, []);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = NativeApp.addListener('backButton', () => {
      const s = stateForBack.current;
      // Let the native dialog cancel handler guard unsaved edits.
      if (s.editor || s.confirmDelete || s.pendingImport || s.settings) {
        document.querySelector<HTMLDialogElement>('dialog[open]:last-of-type')?.dispatchEvent(new Event('cancel', { cancelable: true }));
      } else if (s.view !== 'all') { setView('all'); setQuery(''); setTag(''); }
      else void NativeApp.minimizeApp();
    });
    return () => { void listener.then(l => l.remove()); };
  }, []);

  const commit = (change: (old: Entry[]) => Entry[]) => {
    const work = queue.current.then(async () => {
      if (!loaded) throw new Error('数据尚未加载');
      setBusy(true);
      try { const next = change(current.current); await repository.save({ version: 2, entries: next }); current.current = next; setEntries(next); }
      catch (error) { setToast({ message: '保存失败，请检查剩余空间后重试。内容尚未写入。', error: true }); throw error; }
      finally { setBusy(false); }
    });
    queue.current = work.catch(() => {});
    return work;
  };
  const patch = (id: string, changes: Partial<Entry>) => commit(old => old.map(e => e.id === id ? { ...e, ...changes, updatedAt: new Date().toISOString() } : e));
  const go = (next: View) => { setView(next); setQuery(''); setTag(''); };
  const add = (kind?: Kind) => { if (loaded) setEditor(newEntry(kind || (KINDS.includes(view as Kind) ? view as Kind : 'idea'))); };
  const active = entries.filter(e => !e.deletedAt && !e.completedAt);
  const filtered = selectEntries(entries, view, query, tag, sort);
  const availableTags = [...new Set(active.flatMap(e => e.tags))].sort();
  const count = (v: View) => selectEntries(entries, v).length;
  const remove = (entry: Entry) => {
    if (entry.deletedAt) { setConfirmDelete(entry); return; }
    void patch(entry.id, { deletedAt: new Date().toISOString() }).then(() => setToast({ message: '已移入回收站' })).catch(() => {});
  };
  const loadBackup = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 30 * 1024 * 1024) throw new Error('文件超过 30 MB，请拆分备份后重试');
      setPendingImport(parseSnapshot(await file.text()));
    } catch (error) { setToast({ message: `无法导入：${error instanceof Error ? error.message : '文件读取失败'}`, error: true }); }
  };
  const today = new Date();
  return <div className="app-shell">
    {!Capacitor.isNativePlatform() && <BrowserUpdates canUpdate={!editor && !settings && !busy && !confirmDelete} />}
    <aside className="sidebar">
      <a className="brand" href="#" onClick={e => { e.preventDefault(); go('all'); }}><span className="brand-mark"><Feather size={24} /></span><div><strong>拾念<span>MOTE</span></strong><small>给每个念头一个去处</small></div></a>
      <button className="primary sidebar-add" onClick={() => add()} disabled={!loaded}><Plus size={19} />记一笔<span>＋</span></button>
      <nav aria-label="主导航">{([['all', Inbox], ['starred', Star], ['completed', CheckCheck]] as const).map(([v, Icon]) => <button key={v} className={`nav-item ${view === v ? 'active' : ''}`} onClick={() => go(v)} aria-current={view === v ? 'page' : undefined}><Icon size={18} />{viewLabels[v]}<span>{count(v)}</span></button>)}
        <div className="nav-section-label">我的记录 <span>4 个分类</span></div>
        {KINDS.map(k => { const Icon = icons[k]; return <button className={`nav-item ${view === k ? 'active' : ''}`} key={k} onClick={() => go(k)} aria-current={view === k ? 'page' : undefined}><Icon className={`kind-color ${k}`} size={18} />{kindLabels[k]}<span>{count(k)}</span></button>; })}
        <div className="nav-divider" />{([['trash', Trash2]] as const).map(([v, Icon]) => <button key={v} className={`nav-item ${view === v ? 'active' : ''}`} onClick={() => go(v)}><Icon size={18} />{viewLabels[v]}<span>{count(v)}</span></button>)}
      </nav>
      <div className="sidebar-bottom"><div className="quiet-note"><Sparkles size={18} /><p>不用现在解决一切，<br />先把想法好好收着。</p></div><button className="settings-button" onClick={() => setSettings(true)}><span className="avatar">念</span><span>我的拾念<small>本地空间 · 无需登录</small></span><Settings size={17} /></button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb"><Feather size={15} /><span>我的空间</span><ChevronRight size={13} /><strong>{viewLabels[view]}</strong></div><div className="topbar-right"><span className="saved-status"><span />{busy ? '正在保存' : loaded ? '已保存至本地' : '正在读取'}</span><button className="icon-button mobile-settings" aria-label="设置与备份" onClick={() => setSettings(true)}><Settings size={20} /></button><span className="avatar desktop-avatar">念</span></div></header>
      <div className="workspace">
        <section className="page-heading"><div><div className="eyebrow">{today.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })} <span>· 留一点空间给自己</span></div><h1>{viewLabels[view]}<span className="heading-dot">.</span></h1><p>{subtitles[view]}</p></div><button className="primary heading-add" onClick={() => add()} disabled={!loaded}><Plus size={18} />新建记录</button></section>
        <section className="capture-panel" aria-label="快速记录"><div className="capture-decoration"><Feather size={25} /></div><button className="capture-prompt" onClick={() => add()} disabled={!loaded}><strong>又有新想法了？</strong><span>随手记下，把脑海里的空间腾出来。</span></button><div className="capture-types">{KINDS.map(k => { const Icon = icons[k]; return <button onClick={() => add(k)} key={k} disabled={!loaded}><Icon size={15} />{kindLabels[k]}</button>; })}</div><button className="capture-plus" aria-label="快速新建记录" onClick={() => add()} disabled={!loaded}><Plus size={22} /></button><span className="capture-orbit" /></section>
        <section className="stats" aria-label="记录概览">{KINDS.map(k => { const Icon = icons[k]; return <button className={`stat ${view === k ? 'selected' : ''}`} key={k} onClick={() => go(view === k ? 'all' : k)}><span className={`stat-icon ${k}`}><Icon size={20} /></span><span className="stat-label">{kindLabels[k]}<small>{({ task: '一步一步完成', idea: '留住灵光一闪', research: '保持一点好奇', draft: '写下想说的话' })[k]}</small></span><strong>{count(k).toString().padStart(2, '0')}</strong></button>; })}</section>
        <div className="list-toolbar"><div className="list-title"><LayoutGrid size={17} /><h2>{query || tag ? '筛选结果' : viewLabels[view]}</h2><span>{filtered.length}</span></div><div className="list-controls"><div className="search-box"><Search size={17} /><input ref={searchRef} aria-label="搜索记录" placeholder="搜索念头、内容、标签…" value={query} onChange={e => setQuery(e.target.value)} />{query ? <button className="icon-button" aria-label="清空搜索" onClick={() => setQuery('')}><X size={14} /></button> : <kbd>⌘ K</kbd>}</div><SortPicker value={sort} onChange={setSort} /></div></div>
        <div className="filter-row"><div className="filter-pills">{(['all', 'task', 'idea', 'research', 'draft'] as const).map(v => <button key={v} className={view === v ? 'selected' : ''} onClick={() => go(v)}>{v === 'all' ? '全部' : kindLabels[v]}</button>)}</div><span className="filter-tip">每个念头，都值得被认真对待</span></div>
        {(availableTags.length > 0 || tag) && <div className="tag-filter"><Hash size={14} /><select aria-label="筛选标签" value={tag} onChange={e => setTag(e.target.value)}><option value="">全部标签</option>{[...new Set([...availableTags, ...(tag ? [tag] : [])])].map(t => <option key={t} value={t}>{t}</option>)}</select>{tag && <button className="text-button" onClick={() => setTag('')}><X size={13} />清除</button>}</div>}
        {loadError ? <div role="alert" className="error-panel"><ShieldCheck size={28} /><h3>暂时无法打开本地空间</h3><p>{loadError}</p><button className="primary" onClick={() => location.reload()}>重新读取</button></div> : !loaded ? <div className="empty-state"><LoaderCircle className="spin" /><p>正在打开你的念头……</p></div> : filtered.length ? <section className="entry-grid" aria-label="记录列表">{filtered.map(entry => <EntryCard key={entry.id} entry={entry} onEdit={() => setEditor(entry)} onPatch={changes => { void patch(entry.id, changes).catch(() => {}); }} onDelete={() => remove(entry)} onTag={setTag} />)}</section> : <section className="empty-state"><div className="empty-illustration"><div /><Feather size={42} strokeWidth={1.2} /><span>✦</span></div><h3>{query || tag ? '还没找到这个念头' : view === 'completed' ? '完成之后，在这里回望' : view === 'trash' ? '这里干干净净' : view === 'starred' ? '给重要的念头加一颗星' : '你的下一个好想法，从这里开始'}</h3><p>{query || tag ? '试试其他关键词，或清除筛选条件。' : view === 'completed' ? '点一下记录上的「完成」，把进展收集起来。' : view === 'trash' ? '删除的记录会保留在这里，直到你选择永久删除。' : view === 'starred' ? '点击记录右上角的星星，随时回来看看。' : '待办、灵感、想查的事、还没写完的话，都放进来。'} </p>{query || tag ? <button className="secondary" onClick={() => { setQuery(''); setTag(''); }}>清除筛选</button> : !['completed', 'trash', 'starred'].includes(view) && <button className="primary" onClick={() => add()}><Plus size={17} />记下第一个念头</button>}</section>}
        <footer className="page-footer"><span className="footer-line" /><Feather size={13} /><span>记下来，慢慢来。</span><span className="footer-line" /></footer>
      </div>
    </main>
    <button className="mobile-fab" aria-label="新建记录" onClick={() => add()} disabled={!loaded}><Plus size={27} /></button>
    <nav className="bottom-nav" aria-label="手机导航">{([['all', Inbox, '记录'], ['starred', Star, '星标'], ['completed', CheckCheck, '完成']] as const).map(([v, Icon, label]) => <button key={v} onClick={() => go(v)} className={view === v ? 'active' : ''} aria-current={view === v ? 'page' : undefined}><Icon size={21} /><span>{label}</span></button>)}</nav>
    {editor && <Editor key={editor.id} initial={editor} busy={busy} onClose={() => setEditor(null)} onSave={async entry => { await commit(old => old.some(e => e.id === entry.id) ? old.map(e => e.id === entry.id ? entry : e) : [entry, ...old]); setEditor(null); setToast({ message: '念头已收好' }); }} />}
    {settings && <Modal title="我的拾念" onClose={() => { if (!busy) setSettings(false); }} className="settings-modal"><div className="settings-intro"><span className="brand-mark"><Feather size={26} /></span><div><strong>一个安静的念头收纳处</strong><p>MOTE · v1.2.1 · 本地优先 · 无需登录</p></div></div><div className="privacy-note"><ShieldCheck size={20} /><p>记录保存在当前设备，本应用不上传内容。换设备、卸载或清除应用数据前，请导出备份；备份是明文文件，请自行妥善保管。日期用于整理，暂不发送系统提醒。</p></div><h3 className="settings-section">数据与备份 <span>{entries.length} 条记录（含回收站）</span></h3><button className="settings-row" disabled={!loaded || busy} onClick={() => { void exportBackup({ version: 2, entries: current.current }).catch(() => setToast({ message: '导出未完成，请重试并选择保存位置。', error: true })); }}><span className="settings-row-icon"><ArrowUpFromLine size={20} /></span><span><strong>导出全部记录</strong><small>JSON 文件，可用于迁移和恢复</small></span><ChevronRight size={17} /></button><button className="settings-row" disabled={!loaded || busy} onClick={() => importRef.current?.click()}><span className="settings-row-icon"><ArrowDownToLine size={20} /></span><span><strong>从备份导入</strong><small>合并记录，相同记录保留较新版本</small></span><ChevronRight size={17} /></button><input ref={importRef} className="sr-only" tabIndex={-1} type="file" accept=".json,application/json" aria-label="选择备份文件" onChange={e => { void loadBackup(e.target.files?.[0]); e.target.value = ''; }} /><button className="settings-row" onClick={() => { go('trash'); setSettings(false); }}><span className="settings-row-icon"><Archive size={20} /></span><span><strong>回收站</strong><small>{count('trash')} 条记录，可恢复或永久删除</small></span><ChevronRight size={17} /></button><p className="settings-footnote">让脑海轻一点，让想法走远一点。</p></Modal>}
    {pendingImport && <Modal title="合并备份" onClose={() => { if (!busy) setPendingImport(null); }} className="small-modal"><p className="confirm-copy">备份包含 {pendingImport.entries.length} 条记录。导入会与当前记录合并，相同 ID 保留更新时间较新的版本（包括完成和删除状态）。建议先导出当前备份。</p><div className="confirm-actions"><button className="secondary" disabled={busy} onClick={() => setPendingImport(null)}>取消</button><button className="primary" disabled={busy} onClick={() => { void commit(old => mergeEntries(old, pendingImport.entries)).then(() => { setPendingImport(null); setToast({ message: '备份已合并' }); }).catch(() => {}); }}>确认合并</button></div></Modal>}
    {confirmDelete && <Modal title="永久删除这条记录？" onClose={() => { if (!busy) setConfirmDelete(null); }} className="small-modal"><p className="confirm-copy">「{confirmDelete.title}」将从本机永久移除，此操作无法撤销。你也可以先导出备份。</p><div className="confirm-actions"><button className="secondary" disabled={busy} onClick={() => setConfirmDelete(null)}>保留记录</button><button className="danger" disabled={busy} onClick={() => { void commit(old => old.filter(e => e.id !== confirmDelete.id)).then(() => { setConfirmDelete(null); setToast({ message: '已永久删除' }); }).catch(() => {}); }}>永久删除</button></div></Modal>}
    {toast && <Toast toast={toast} onDismiss={() => setToast(null)} />}
  </div>;
}

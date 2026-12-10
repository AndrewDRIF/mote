import { useEffect, useId, useRef, useState } from 'react';
import { ArrowDownWideNarrow, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Flag, X } from 'lucide-react';
import { displayDate, localDate, type SortOrder } from './domain';

const sorts = [
  { value: 'newest', label: '最新记录', hint: '最近记下的，排在前面', Icon: Clock3 },
  { value: 'priority', label: '优先级优先', hint: '紧急 → 高 → 普通 → 低', Icon: Flag },
  { value: 'due', label: '截止日期优先', hint: '日期从近到远，未设置的排最后', Icon: CalendarDays }
] as const;
export function SortPicker({ value, onChange }: { value: SortOrder; onChange: (value: SortOrder) => void }) {
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const current = sorts.find(s => s.value === value)!;
  useEffect(() => {
    if (!open) return;
    const bounds = ref.current!.getBoundingClientRect();
    setAbove(window.innerHeight - bounds.bottom < 300 && bounds.top > 240);
    ref.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
    const outside = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return <div className="sort-picker" ref={ref} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false); }} onKeyDown={event => {
    if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      if (!open) { setOpen(true); return; }
      const options = [...ref.current!.querySelectorAll<HTMLButtonElement>('[role="option"]')];
      const index = options.indexOf(document.activeElement as HTMLButtonElement);
      options[event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length]?.focus();
    }
  }}>
    <button ref={trigger} className={`sort-trigger ${open ? 'open' : ''}`} aria-label={`排序方式：${current.label}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><ArrowDownWideNarrow size={17} /><span>{current.label}</span><ChevronDown size={14} /></button>
    {open && <div id={id} className={`sort-menu ${above ? 'sort-menu-above' : ''}`} role="listbox" aria-label="排序方式">{sorts.map(({ value: choice, label, hint, Icon }) => <button key={choice} role="option" aria-selected={choice === value} onClick={() => { onChange(choice); setOpen(false); trigger.current?.focus(); }}><span className="sort-option-icon"><Icon size={17} /></span><span><strong>{label}</strong><small>{hint}</small></span>{choice === value && <Check size={16} />}</button>)}</div>}
  </div>;
}

export function DatePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date((value || localDate()) + 'T12:00:00'));
  const trigger = useRef<HTMLButtonElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const id = useId();
  const year = month.getFullYear(), m = month.getMonth();
  const first = new Date(year, m, 1).getDay();
  const days = new Date(year, m + 1, 0).getDate();
  const start = (first + 6) % 7;
  const choose = (date: string) => { onChange(date); setOpen(false); trigger.current?.focus(); };
  return <div className="date-picker" onKeyDown={event => { if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); } }}>
    <div className="field-caption"><CalendarDays size={15} /><span>截止日期</span><small>可选</small></div>
    <button type="button" ref={trigger} className={`date-trigger ${value ? 'has-date' : ''}`} aria-label={`截止日期：${value ? displayDate(value) : '不设日期'}`} aria-expanded={open} aria-controls={id} onClick={() => { if (!open) setMonth(new Date((value || localDate()) + 'T12:00:00')); setOpen(!open); }}><CalendarDays size={18} /><span>{value ? displayDate(value) : '不设日期，按自己的节奏'}</span><ChevronDown size={15} /></button>
    {open && <div className="calendar-panel" id={id} ref={calendar} aria-label="选择截止日期"><div className="calendar-heading"><button type="button" className="icon-button" aria-label="上个月" disabled={year <= 1900 && m === 0} onClick={() => setMonth(new Date(year, m - 1, 1))}><ChevronLeft size={18} /></button><strong aria-live="polite">{year}年 {m + 1}月</strong><button type="button" className="icon-button" aria-label="下个月" disabled={year >= 2100 && m === 11} onClick={() => setMonth(new Date(year, m + 1, 1))}><ChevronRight size={18} /></button></div><div className="calendar-weekdays" aria-hidden="true">{['一', '二', '三', '四', '五', '六', '日'].map(d => <span key={d}>{d}</span>)}</div><div className="calendar-days">{Array.from({ length: Math.ceil((start + days) / 7) * 7 }, (_, i) => {
      const day = i - start + 1;
      if (day < 1 || day > days) return <span key={i} />;
      const date = localDate(new Date(year, m, day));
      return <button type="button" key={i} className={`${value === date ? 'selected' : ''} ${date === localDate() ? 'calendar-current' : ''}`} aria-label={displayDate(date)} aria-pressed={value === date} onClick={() => choose(date)}>{day}</button>;
    })}</div><div className="calendar-footer"><span>日期只是整理方式，不会发送提醒</span><button type="button" onClick={() => choose('')}><X size={13} />不设日期</button></div></div>}
  </div>;
}

export interface ToastMessage { message: string; undo?: () => void; error?: boolean }
export function Toast({ toast, onDismiss }: { toast: ToastMessage; onDismiss: () => void }) {
  const [fading, setFading] = useState(false);
  const dismiss = useRef(onDismiss); dismiss.current = onDismiss;
  useEffect(() => {
    setFading(false);
    const duration = toast.undo ? 5000 : toast.error ? 6000 : 1400;
    const fade = setTimeout(() => setFading(true), duration);
    const remove = setTimeout(() => dismiss.current(), duration + 220);
    return () => { clearTimeout(fade); clearTimeout(remove); };
  }, [toast]);
  return <div className={`toast ${fading ? 'toast-leaving' : ''}`} role={toast.error ? 'alert' : 'status'}><Check size={17} /><span>{toast.message}</span>{toast.undo && <button onClick={toast.undo}>撤销</button>}{(toast.undo || toast.error) && <button className="icon-button" aria-label="关闭提示" onClick={onDismiss}><X size={15} /></button>}</div>;
}

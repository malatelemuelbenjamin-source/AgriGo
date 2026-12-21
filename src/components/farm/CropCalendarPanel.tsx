import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Bell, CheckCircle2, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType, safeId } from '../../lib/firebase';
import { formatDate } from '../../lib/constants';
import { CALENDAR_EVENT_TYPES } from '../../lib/farmData';
import type { CalendarEventType, CropCalendarEvent, FarmPlan, HarvestRecord } from '../../lib/types';
import { Modal } from '../ui/Primitives';

interface Props {
  uid: string;
  events: CropCalendarEvent[];
  plans: FarmPlan[];
  harvests: HarvestRecord[];
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

interface UnifiedEvent {
  id: string;
  source: 'event' | 'plan_plant' | 'plan_harvest' | 'harvest';
  rawEvent?: CropCalendarEvent;
  title: string;
  date: string;
  type: CalendarEventType;
  statusLabel: 'Upcoming' | 'Due Today' | 'Overdue' | 'Completed' | 'Cancelled';
  relatedCrop?: string;
}

function getDynamicStatus(date: string, rawStatus: 'upcoming' | 'completed' | 'cancelled'): UnifiedEvent['statusLabel'] {
  if (rawStatus === 'completed') return 'Completed';
  if (rawStatus === 'cancelled') return 'Cancelled';
  const today = new Date().toISOString().slice(0, 10);
  if (date === today) return 'Due Today';
  if (date < today) return 'Overdue';
  return 'Upcoming';
}

export const CropCalendarPanel: React.FC<Props> = ({
  uid,
  events,
  plans,
  harvests,
  onChanged,
  onNotice,
}) => {
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly'>('monthly');
  const [cursor, setCursor] = useState(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CropCalendarEvent | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<CalendarEventType>('fertilizer');
  const [relatedCrop, setRelatedCrop] = useState('');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<'upcoming' | 'completed' | 'cancelled'>('upcoming');
  const [notes, setNotes] = useState('');

  const allItems = useMemo<UnifiedEvent[]>(() => {
    const out: UnifiedEvent[] = [];
    for (const ev of events) {
      out.push({
        id: ev.id,
        source: 'event',
        rawEvent: ev,
        title: ev.title,
        date: ev.scheduledDate,
        type: ev.eventType,
        statusLabel: getDynamicStatus(ev.scheduledDate, ev.status),
        relatedCrop: ev.relatedCrop,
      });
    }
    for (const p of plans) {
      if (p.status === 'cancelled') continue;
      if (p.plantingDate) {
        out.push({
          id: `pl_p_${p.id}`,
          source: 'plan_plant',
          title: `Plant ${p.crop} (${p.plotName})`,
          date: p.plantingDate,
          type: 'planting',
          statusLabel: getDynamicStatus(
            p.plantingDate,
            ['planted', 'growing', 'flowering', 'fruiting', 'ready_for_harvest', 'harvested', 'completed'].includes(p.status)
              ? 'completed'
              : 'upcoming'
          ),
          relatedCrop: p.crop,
        });
      }
      if (p.expectedHarvestDate) {
        out.push({
          id: `pl_h_${p.id}`,
          source: 'plan_harvest',
          title: `Expected harvest: ${p.crop}`,
          date: p.expectedHarvestDate,
          type: 'harvest',
          statusLabel: getDynamicStatus(
            p.expectedHarvestDate,
            ['harvested', 'completed'].includes(p.status) ? 'completed' : 'upcoming'
          ),
          relatedCrop: p.crop,
        });
      }
    }
    for (const h of harvests) {
      if (h.harvestDate) {
        out.push({
          id: `hv_${h.id}`,
          source: 'harvest',
          title: `Harvest record: ${h.crop} (${h.actualQty} ${h.unit})`,
          date: h.harvestDate,
          type: 'harvest',
          statusLabel: getDynamicStatus(h.harvestDate, h.status === 'completed' || h.status === 'harvested' ? 'completed' : 'upcoming'),
          relatedCrop: h.crop,
        });
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }, [events, plans, harvests]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = cursor.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  const todayStr = new Date().toISOString().slice(0, 10);

  const monthCells = useMemo(() => {
    const cells: { day: number | null; dateStr: string }[] = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, dateStr: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr: ds });
    }
    return cells;
  }, [year, month, firstDay, daysInMonth]);

  const weekDays = useMemo(() => {
    const base = new Date(cursor);
    base.setDate(base.getDate() - base.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return {
        dateStr: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' }),
      };
    });
  }, [cursor]);

  const itemsByDate = useMemo(() => {
    const m = new Map<string, UnifiedEvent[]>();
    for (const item of allItems) {
      const list = m.get(item.date) || [];
      list.push(item);
      m.set(item.date, list);
    }
    return m;
  }, [allItems]);

  const upcomingReminders = allItems.filter((it) => it.statusLabel === 'Due Today' || it.statusLabel === 'Overdue' || it.statusLabel === 'Upcoming').slice(0, 8);

  const openCreate = (presetDate?: string) => {
    setEditing(null);
    setTitle('');
    setEventType('fertilizer');
    setRelatedCrop('');
    setScheduledDate(presetDate || todayStr);
    setStatus('upcoming');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (ev: CropCalendarEvent) => {
    setEditing(ev);
    setTitle(ev.title);
    setEventType(ev.eventType);
    setRelatedCrop(ev.relatedCrop || '');
    setScheduledDate(ev.scheduledDate);
    setStatus(ev.status);
    setNotes(ev.notes || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !scheduledDate) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim().slice(0, 140),
        eventType,
        relatedCrop: relatedCrop.trim().slice(0, 100),
        scheduledDate,
        status,
        notes: notes.trim().slice(0, 600),
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, 'cropCalendarEvents', editing.id), payload);
        onNotice(`Updated reminder "${payload.title}".`);
      } else {
        const id = safeId('cal');
        await setDoc(doc(db, 'cropCalendarEvents', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'notifications', `ntf_cal_${id}`), {
          recipientId: uid,
          title: `Farm reminder: ${payload.title}`.slice(0, 140),
          message: `Scheduled for ${payload.scheduledDate}${payload.relatedCrop ? ` · ${payload.relatedCrop}` : ''}.`.slice(0, 500),
          kind: 'system',
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotice(`Added reminder "${payload.title}".`);
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'cropCalendarEvents');
    } finally {
      setSaving(false);
    }
  };

  const handleSendDueNotifications = async () => {
    const due = allItems.filter((it) => it.statusLabel === 'Due Today' || it.statusLabel === 'Overdue');
    if (due.length === 0) {
      onNotice('No due or overdue farm schedules right now.');
      return;
    }
    for (const item of due.slice(0, 5)) {
      const safeKey = item.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      await setDoc(doc(db, 'notifications', `ntf_due_${safeKey}_${todayStr.replace(/-/g, '')}`), {
        recipientId: uid,
        title: `${item.statusLabel}: ${item.title}`.slice(0, 140),
        message: `Scheduled date: ${item.date}. Open Farm Management to update status.`.slice(0, 500),
        kind: 'system',
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
    onNotice(`Synced ${Math.min(5, due.length)} reminder(s) to your AgriGo notifications.`);
  };

  const moveCursor = (dir: number) => {
    const next = new Date(cursor);
    if (viewMode === 'monthly') next.setMonth(next.getMonth() + dir);
    else next.setDate(next.getDate() + dir * 7);
    setCursor(next);
  };

  const statusTone = (label: UnifiedEvent['statusLabel']) => {
    if (label === 'Overdue') return 'text-[#9B2C2C] font-semibold';
    if (label === 'Due Today') return 'text-[#B45309] font-semibold';
    if (label === 'Completed') return 'text-[#14532D]';
    if (label === 'Cancelled') return 'text-[#4E5D53] line-through';
    return 'text-[#4E5D53]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-[#EEF1EC] p-1">
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${viewMode === 'monthly' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#4E5D53]'}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${viewMode === 'weekly' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#4E5D53]'}`}
            >
              Weekly
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => moveCursor(-1)} aria-label="Previous period" className="rounded-lg border border-[#E0E5DC] bg-white p-1.5 hover:bg-[#FAFAF5]">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[140px] text-center text-sm font-semibold text-[#142119]">
              {viewMode === 'monthly' ? monthLabel : `Week of ${weekDays[0].label}`}
            </span>
            <button type="button" onClick={() => moveCursor(1)} aria-label="Next period" className="rounded-lg border border-[#E0E5DC] bg-white p-1.5 hover:bg-[#FAFAF5]">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSendDueNotifications}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5] whitespace-nowrap"
          >
            <Bell className="h-3.5 w-3.5 text-[#14532D]" />
            Sync Due Reminders
          </button>
          <button
            type="button"
            onClick={() => openCreate()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Reminder
          </button>
        </div>
      </div>

      {viewMode === 'monthly' ? (
        <div className="overflow-x-auto rounded-2xl border border-[#E0E5DC] bg-white p-4">
          <div className="grid min-w-[640px] grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#4E5D53] mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>
          <div className="grid min-w-[640px] grid-cols-7 gap-1">
            {monthCells.map((cell, idx) => {
              if (!cell.day) return <div key={`empty_${idx}`} className="h-24 rounded-lg bg-[#FAFAF5]/50" />;
              const dayItems = itemsByDate.get(cell.dateStr) || [];
              const isToday = cell.dateStr === todayStr;
              return (
                <div
                  key={cell.dateStr}
                  onClick={() => openCreate(cell.dateStr)}
                  className={`h-24 cursor-pointer overflow-hidden rounded-lg border p-1.5 text-left transition-colors ${
                    isToday ? 'border-[#14532D] bg-[#ECFDF3]/40' : 'border-[#E0E5DC] hover:bg-[#FAFAF5]'
                  }`}
                >
                  <div className={`text-[11px] font-mono tabular-nums ${isToday ? 'font-bold text-[#14532D]' : 'text-[#4E5D53]'}`}>
                    {cell.day}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {dayItems.slice(0, 2).map((it) => {
                      const t = CALENDAR_EVENT_TYPES.find((x) => x.id === it.type);
                      return (
                        <div
                          key={it.id}
                          className="truncate rounded px-1 py-0.5 text-[10px] font-medium text-white"
                          style={{ backgroundColor: t?.color || '#14532D' }}
                          title={`${it.title} (${it.statusLabel})`}
                        >
                          {it.title}
                        </div>
                      );
                    })}
                    {dayItems.length > 2 && (
                      <p className="text-[10px] text-[#4E5D53]">+{dayItems.length - 2} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((wd) => {
            const list = itemsByDate.get(wd.dateStr) || [];
            const isToday = wd.dateStr === todayStr;
            return (
              <div
                key={wd.dateStr}
                className={`rounded-xl border p-3 ${isToday ? 'border-[#14532D] bg-[#ECFDF3]/40' : 'border-[#E0E5DC] bg-white'}`}
              >
                <p className="text-xs font-semibold text-[#142119]">{wd.label}</p>
                <div className="mt-2 space-y-2">
                  {list.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => openCreate(wd.dateStr)}
                      className="text-[11px] text-[#4E5D53] hover:text-[#14532D]"
                    >
                      + Add schedule
                    </button>
                  ) : (
                    list.map((it) => (
                      <div key={it.id} className="rounded-lg bg-[#FAFAF5] p-2 text-[11px]">
                        <p className="font-medium text-[#142119]">{it.title}</p>
                        <p className={`mt-0.5 ${statusTone(it.statusLabel)}`}>{it.statusLabel}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upcoming & Overdue list */}
      <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
        <h3 className="text-base font-semibold text-[#142119]">Upcoming & Active Schedules</h3>
        {upcomingReminders.length === 0 ? (
          <p className="mt-3 text-sm text-[#4E5D53]">No upcoming reminders scheduled yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-[#E0E5DC]">
            {upcomingReminders.map((it) => (
              <div key={it.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-[#142119]">{it.title}</p>
                  <p className="text-xs text-[#4E5D53]">
                    {formatDate(it.date)}
                    {it.relatedCrop ? ` · ${it.relatedCrop}` : ''}
                    {' · '}
                    <span className={statusTone(it.statusLabel)}>{it.statusLabel}</span>
                  </p>
                </div>
                {it.source === 'event' && it.rawEvent && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'cropCalendarEvents', it.rawEvent!.id), {
                          status: 'completed',
                          updatedAt: serverTimestamp(),
                        });
                        onNotice(`Completed "${it.title}".`);
                        await onChanged();
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF3] px-2.5 py-1 text-xs font-medium text-[#14532D]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Done
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(it.rawEvent!)}
                      className="text-xs font-medium text-[#4E5D53] hover:text-[#142119]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${it.title}`}
                      onClick={async () => {
                        await deleteDoc(doc(db, 'cropCalendarEvents', it.rawEvent!.id));
                        await onChanged();
                      }}
                      className="text-[#4E5D53] hover:text-[#9B2C2C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={editing ? 'Edit Calendar Reminder' : 'Add Farm Calendar Reminder'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Reminder title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Ring-weed Block A palms"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Event type</span>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as CalendarEventType)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {CALENDAR_EVENT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Scheduled date *</span>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Related crop (optional)</span>
              <input
                type="text"
                value={relatedCrop}
                onChange={(e) => setRelatedCrop(e.target.value)}
                placeholder="e.g. Coconut, Banana"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                <option value="upcoming">Upcoming</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes..."
            className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white disabled:opacity-50">
              {saving ? 'Saving...' : 'Save Reminder'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

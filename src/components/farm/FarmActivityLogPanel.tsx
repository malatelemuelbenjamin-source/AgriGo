import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { db, handleFirestoreError, OperationType, safeId } from '../../lib/firebase';
import { compressImageFile } from '../../lib/media';
import { formatDate } from '../../lib/constants';
import { ACTIVITY_TYPES } from '../../lib/farmData';
import type { FarmActivity, FarmActivityType } from '../../lib/types';
import { EmptyState, Modal, ResilientImage } from '../ui/Primitives';

interface Props {
  uid: string;
  activities: FarmActivity[];
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

export const FarmActivityLogPanel: React.FC<Props> = ({
  uid,
  activities,
  onChanged,
  onNotice,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FarmActivity | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filterType, setFilterType] = useState<string>('all');
  const [searchText, setSearchText] = useState('');

  const [activityType, setActivityType] = useState<FarmActivityType>('crop_monitoring');
  const [activityDate, setActivityDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [activityTime, setActivityTime] = useState('07:30');
  const [relatedCrop, setRelatedCrop] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return activities
      .filter((a) => {
        if (filterType !== 'all' && a.activityType !== filterType) return false;
        if (!q) return true;
        return (
          (a.description || '').toLowerCase().includes(q) ||
          (a.relatedCrop || '').toLowerCase().includes(q) ||
          (a.notes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const cmp = (b.activityDate || '').localeCompare(a.activityDate || '');
        if (cmp !== 0) return cmp;
        return (b.activityTime || '').localeCompare(a.activityTime || '');
      });
  }, [activities, filterType, searchText]);

  const openCreate = () => {
    setEditing(null);
    setActivityType('crop_monitoring');
    setActivityDate(new Date().toISOString().slice(0, 10));
    setActivityTime('07:30');
    setRelatedCrop('');
    setDescription('');
    setNotes('');
    setPhotoFile(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (a: FarmActivity) => {
    setEditing(a);
    setActivityType(a.activityType);
    setActivityDate(a.activityDate);
    setActivityTime(a.activityTime || '');
    setRelatedCrop(a.relatedCrop || '');
    setDescription(a.description);
    setNotes(a.notes || '');
    setPhotoFile(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!description.trim() || description.trim().length < 2 || !activityDate) {
      setErrorMsg('Enter an activity date and brief description (at least 2 characters).');
      return;
    }

    setSaving(true);
    try {
      let photoMediaId = editing?.photoMediaId || '';
      if (photoFile) {
        const compressed = await compressImageFile(photoFile);
        const mediaId = safeId('med');
        await setDoc(doc(db, 'media', mediaId), {
          ownerId: uid,
          kind: activityType === 'pest_observation' || activityType === 'disease_observation' ? 'crop_check' : 'farm',
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
          caption: `${activityType.replace(/_/g, ' ')}: ${description.trim().slice(0, 120)}`,
          createdAt: serverTimestamp(),
        });
        photoMediaId = mediaId;
      }

      const payload = {
        activityType,
        activityDate,
        activityTime: activityTime.slice(0, 20),
        relatedCrop: relatedCrop.trim().slice(0, 100),
        description: description.trim().slice(0, 240),
        notes: notes.trim().slice(0, 800),
        ...(photoMediaId ? { photoMediaId } : {}),
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'farmActivities', editing.id), payload);
        onNotice('Updated farm activity entry.');
      } else {
        const id = safeId('act');
        await setDoc(doc(db, 'farmActivities', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotice('Logged farm activity.');
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save activity entry.');
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'farmActivities');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#4E5D53]" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search logbook..."
              className="w-48 rounded-lg border border-[#E0E5DC] bg-white py-2 pr-3 pl-8 text-xs"
            />
          </div>
          <select
            aria-label="Filter activity type"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs"
          >
            <option value="all">All 12 activity types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Log Activity
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No activity logs yet"
          description="Keep a chronological diary of planting, watering, pruning, pest/disease observations, and maintenance with optional photos."
          actionLabel="Add First Log Entry"
          onAction={openCreate}
        />
      ) : (
        <ol className="space-y-3">
          {filtered.map((a) => {
            const label = ACTIVITY_TYPES.find((t) => t.id === a.activityType)?.label || a.activityType;
            const isObservation = a.activityType === 'pest_observation' || a.activityType === 'disease_observation';
            return (
              <li
                key={a.id}
                className="flex flex-col gap-4 rounded-xl border border-[#E0E5DC] bg-white p-5 sm:flex-row sm:items-start"
              >
                {a.photoMediaId && (
                  <div className="h-24 w-full shrink-0 overflow-hidden rounded-lg border border-[#E0E5DC] sm:w-28">
                    <ResilientImage
                      mediaId={a.photoMediaId}
                      alt={a.description}
                      aspectClass="h-24 w-full sm:w-28"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#4E5D53]">
                        <span className={isObservation ? 'font-medium text-[#795548]' : 'font-medium text-[#14532D]'}>
                          {label}
                        </span>
                        {' · '}
                        <span>{formatDate(a.activityDate)}</span>
                        {a.activityTime ? ` · ${a.activityTime}` : ''}
                        {a.relatedCrop ? ` · ${a.relatedCrop}` : ''}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-[#142119]">{a.description}</h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        aria-label={`Edit ${a.description}`}
                        className="rounded-md p-1.5 text-[#4E5D53] hover:bg-[#FAFAF5] hover:text-[#14532D]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'farmActivities', a.id));
                          onNotice('Activity log deleted.');
                          await onChanged();
                        }}
                        aria-label={`Delete ${a.description}`}
                        className="rounded-md p-1.5 text-[#4E5D53] hover:bg-[#FFF5F5] hover:text-[#9B2C2C]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {a.notes && <p className="mt-2 text-xs leading-relaxed text-[#4E5D53]">{a.notes}</p>}
                  {isObservation && (
                    <p className="mt-2 text-[11px] text-[#795548]">
                      Safety reminder: For suspected serious pest or disease issues, share your photo log with your Municipal Agriculture Office or a licensed technician.
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Activity Log' : 'Log Farm Activity'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-[#9B2C2C]/30 bg-[#FFF5F5] px-3 py-2 text-xs text-[#9B2C2C]">
              {errorMsg}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Activity type</span>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as FarmActivityType)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Date *</span>
              <input
                type="date"
                required
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Time</span>
              <input
                type="time"
                value={activityTime}
                onChange={(e) => setActivityTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Related crop (optional)</span>
              <input
                type="text"
                value={relatedCrop}
                onChange={(e) => setRelatedCrop(e.target.value)}
                placeholder="e.g. Coconut Block A, Kamote"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Description *</span>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Ring-weeded 25 mature coconut palms and applied mulch"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Optional field photo</span>
              <span className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#E0E5DC] px-3 py-2 text-xs text-[#4E5D53] hover:bg-[#FAFAF5]">
                <Upload className="h-3.5 w-3.5" />
                {photoFile ? photoFile.name : 'Upload JPEG, PNG, or WebP'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                />
              </span>
            </label>
          </div>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Weather notes, observations, follow-up steps..."
            className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing ? 'Update Log' : 'Save Log'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

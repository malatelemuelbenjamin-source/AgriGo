import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType, safeId } from '../../lib/firebase';
import { formatDate } from '../../lib/constants';
import {
  CROP_CATEGORIES,
  CROP_ROLE_OPTIONS,
  CROP_STATUS_META,
  PLANTING_METHODS,
} from '../../lib/farmData';
import type { CropCategory, CropPlanStatus, CropRoleType, FarmPlan } from '../../lib/types';
import { EmptyState, Modal } from '../ui/Primitives';

interface Props {
  uid: string;
  plans: FarmPlan[];
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

const ALL_STATUSES = Object.keys(CROP_STATUS_META) as CropPlanStatus[];

export const CropPlannerPanel: React.FC<Props> = ({ uid, plans, onChanged, onNotice }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FarmPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCat, setFilterCat] = useState<string>('all');

  const [plotName, setPlotName] = useState('');
  const [crop, setCrop] = useState('');
  const [category, setCategory] = useState<CropCategory>('coconut');
  const [roleType, setRoleType] = useState<CropRoleType>('primary');
  const [plantingMethod, setPlantingMethod] = useState<string>('Direct Seeding');
  const [intercrop, setIntercrop] = useState('');
  const [areaSqm, setAreaSqm] = useState('1000');
  const [plantDate, setPlantDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [harvestDate, setHarvestDate] = useState('');
  const [estYield, setEstYield] = useState('');
  const [actualYield, setActualYield] = useState('');
  const [unit, setUnit] = useState('kg');
  const [rotationNext, setRotationNext] = useState('');
  const [status, setStatus] = useState<CropPlanStatus>('planned');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    return plans.filter((p) => {
      if (filterStatus !== 'all' && p.status !== filterStatus) return false;
      if (filterCat !== 'all' && (p.category || 'other') !== filterCat) return false;
      return true;
    });
  }, [plans, filterStatus, filterCat]);

  const openCreate = () => {
    setEditing(null);
    setPlotName('');
    setCrop('');
    setCategory('coconut');
    setRoleType('primary');
    setPlantingMethod('Direct Seeding');
    setIntercrop('');
    setAreaSqm('1000');
    setPlantDate(new Date().toISOString().slice(0, 10));
    setHarvestDate('');
    setEstYield('');
    setActualYield('');
    setUnit('kg');
    setRotationNext('');
    setStatus('planned');
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (p: FarmPlan) => {
    setEditing(p);
    setPlotName(p.plotName);
    setCrop(p.crop);
    setCategory(p.category || 'other');
    setRoleType(p.roleType || 'primary');
    setPlantingMethod(p.plantingMethod || 'Direct Seeding');
    setIntercrop(p.intercrop || '');
    setAreaSqm(String(p.areaSqm ?? 0));
    setPlantDate(p.plantingDate || '');
    setHarvestDate(p.expectedHarvestDate || '');
    setEstYield(p.estimatedYieldKg != null ? String(p.estimatedYieldKg) : '');
    setActualYield(p.actualYieldKg != null ? String(p.actualYieldKg) : '');
    setUnit(p.unit || 'kg');
    setRotationNext(p.rotationNext || '');
    setStatus(p.status);
    setNotes(p.notes || '');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const area = Number(areaSqm);
    const est = estYield === '' ? 0 : Number(estYield);
    const act = actualYield === '' ? 0 : Number(actualYield);

    if (!plotName.trim() || !crop.trim() || !plantDate || !harvestDate) {
      setErrorMsg('Please fill in plot name, crop name, planting date, and expected harvest date.');
      return;
    }
    if (!Number.isFinite(area) || area < 0 || !Number.isFinite(est) || est < 0 || !Number.isFinite(act) || act < 0) {
      setErrorMsg('Area and quantities must be zero or positive numbers.');
      return;
    }
    if (harvestDate < plantDate) {
      setErrorMsg('Expected harvest date cannot be earlier than the planting date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        plotName: plotName.trim().slice(0, 120),
        crop: crop.trim().slice(0, 100),
        category,
        roleType,
        plantingMethod: plantingMethod.slice(0, 80),
        intercrop: intercrop.trim().slice(0, 120),
        areaSqm: area,
        plantingDate: plantDate,
        expectedHarvestDate: harvestDate,
        estimatedYieldKg: est,
        actualYieldKg: act,
        unit: unit.trim().slice(0, 40) || 'kg',
        rotationNext: rotationNext.trim().slice(0, 100),
        status,
        notes: notes.trim().slice(0, 800),
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'farmPlans', editing.id), payload);
        onNotice(`Updated crop plan "${payload.plotName}".`);
      } else {
        const id = safeId('plan');
        await setDoc(doc(db, 'farmPlans', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        // Deterministic planting/harvest notification (non-blocking)
        await setDoc(doc(db, 'notifications', `ntf_pl_${id}`), {
          recipientId: uid,
          title: `Crop plan added: ${payload.crop}`,
          message: `Scheduled "${payload.plotName}" for planting on ${payload.plantingDate} (expected harvest ${payload.expectedHarvestDate}).`.slice(0, 500),
          kind: 'system',
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotice(`Created crop plan "${payload.plotName}".`);
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save crop plan.';
      setErrorMsg(msg);
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'farmPlans');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (p: FarmPlan, next: CropPlanStatus) => {
    try {
      await updateDoc(doc(db, 'farmPlans', p.id), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      // Deterministic harvest readiness reminder
      if (next === 'ready_for_harvest') {
        await setDoc(doc(db, 'notifications', `ntf_rdy_${p.id}`), {
          recipientId: uid,
          title: `Ready for harvest: ${p.crop}`,
          message: `Your plot "${p.plotName}" is marked ready for harvest. Record actual harvested quantities once picked.`.slice(0, 500),
          kind: 'system',
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      onNotice(`"${p.plotName}" marked ${CROP_STATUS_META[next].label}.`);
      await onChanged();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `farmPlans/${p.id}`);
    }
  };

  const handleDelete = async (p: FarmPlan) => {
    if (!['planned', 'land_preparation', 'cancelled'].includes(p.status)) {
      onNotice('Only Planned, Land Preparation, or Cancelled crop plans can be deleted. Mark active plans Cancelled first.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'farmPlans', p.id));
      onNotice(`Deleted draft plan "${p.plotName}".`);
      await onChanged();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `farmPlans/${p.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by category"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs text-[#142119]"
          >
            <option value="all">All categories</option>
            {CROP_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs text-[#142119]"
          >
            <option value="all">All statuses</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {CROP_STATUS_META[st].label}
              </option>
            ))}
          </select>
          <span className="text-xs text-[#4E5D53] tabular-nums">
            {filtered.length} of {plans.length} plan(s)
          </span>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Add Crop Plan
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No crop plans match your view"
          description="Plan planting dates, crop roles, intercropping partners, estimated yields, and growth progress."
          actionLabel="Create Crop Plan"
          onAction={openCreate}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((p) => {
            const meta = CROP_STATUS_META[p.status] || CROP_STATUS_META.planned;
            const catObj = CROP_CATEGORIES.find((c) => c.id === p.category);
            const canDelete = ['planned', 'land_preparation', 'cancelled'].includes(p.status);
            return (
              <div key={p.id} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#4E5D53]">
                      <span className={`font-medium ${meta.tone}`}>{meta.label}</span>
                      {' · '}
                      <span>{catObj?.label || 'Crop'}</span>
                      {p.roleType ? ` · ${p.roleType.replace('_', ' ')}` : ''}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-[#142119] truncate">{p.plotName}</h3>
                    <p className="text-xs text-[#4E5D53]">
                      {p.crop}
                      {p.intercrop ? ` + ${p.intercrop}` : ''}
                      {p.plantingMethod ? ` · ${p.plantingMethod}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      aria-label={`Edit ${p.plotName}`}
                      className="rounded-md p-1.5 text-[#4E5D53] hover:bg-[#FAFAF5] hover:text-[#14532D]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      aria-label={`Delete ${p.plotName}`}
                      title={canDelete ? 'Delete draft plan' : 'Cancel plan before deleting'}
                      className={`rounded-md p-1.5 ${
                        canDelete
                          ? 'text-[#4E5D53] hover:bg-[#FFF5F5] hover:text-[#9B2C2C]'
                          : 'text-[#C2CBC3] cursor-not-allowed'
                      }`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#E0E5DC] pt-3 text-xs">
                  <div>
                    <dt className="text-[#4E5D53]">Planted area</dt>
                    <dd className="font-mono tabular-nums text-[#142119]">
                      {(p.areaSqm ?? 0).toLocaleString()} sq.m
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4E5D53]">Planting / Harvest</dt>
                    <dd className="text-[#142119]">
                      {formatDate(p.plantingDate)} → {formatDate(p.expectedHarvestDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4E5D53]">Estimated quantity</dt>
                    <dd className="font-mono tabular-nums text-[#142119]">
                      {p.estimatedYieldKg ? `${p.estimatedYieldKg.toLocaleString()} ${p.unit || 'kg'} (est.)` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4E5D53]">Actual quantity</dt>
                    <dd className="font-mono tabular-nums text-[#14532D]">
                      {p.actualYieldKg ? `${p.actualYieldKg.toLocaleString()} ${p.unit || 'kg'}` : 'Not recorded'}
                    </dd>
                  </div>
                </dl>

                {p.notes && (
                  <p className="mt-3 text-xs leading-relaxed text-[#4E5D53]">{p.notes}</p>
                )}

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E0E5DC] pt-3">
                  <span className="text-[11px] text-[#4E5D53]">Update growth stage:</span>
                  <select
                    aria-label={`Change status for ${p.plotName}`}
                    value={p.status}
                    onChange={(e) => handleQuickStatus(p, e.target.value as CropPlanStatus)}
                    className="rounded-md border border-[#E0E5DC] bg-[#FAFAF5] px-2.5 py-1 text-xs text-[#142119]"
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {CROP_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Crop Plan' : 'Add Crop Plan'}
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
              <span className="text-xs font-medium text-[#142119]">Plot / Parcel name *</span>
              <input
                type="text"
                required
                value={plotName}
                onChange={(e) => setPlotName(e.target.value)}
                placeholder="e.g. Boac North Coconut Block A"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Crop category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CropCategory)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {CROP_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Crop name (custom allowed) *</span>
              <input
                type="text"
                required
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                placeholder="e.g. Dwarf Coconut, Saba Banana, Kamote"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Crop role</span>
              <select
                value={roleType}
                onChange={(e) => setRoleType(e.target.value as CropRoleType)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {CROP_ROLE_OPTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Planting method</span>
              <select
                value={plantingMethod}
                onChange={(e) => setPlantingMethod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {PLANTING_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Companion / Intercrop (optional)</span>
              <input
                type="text"
                value={intercrop}
                onChange={(e) => setIntercrop(e.target.value)}
                placeholder="e.g. Munggo, Ginger"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Planted area (sq.m)</span>
              <input
                type="number"
                min="0"
                step="1"
                value={areaSqm}
                onChange={(e) => setAreaSqm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Planting date *</span>
              <input
                type="date"
                required
                value={plantDate}
                onChange={(e) => setPlantDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Expected harvest date *</span>
              <input
                type="date"
                required
                value={harvestDate}
                onChange={(e) => setHarvestDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Estimated quantity</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={estYield}
                onChange={(e) => setEstYield(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Actual quantity</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={actualYield}
                onChange={(e) => setActualYield(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Unit</span>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="kg, pieces, sacks"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Growth status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CropPlanStatus)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {CROP_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Planned next rotation crop</span>
              <input
                type="text"
                value={rotationNext}
                onChange={(e) => setRotationNext(e.target.value)}
                placeholder="e.g. Munggo after root crop harvest"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Crop notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Spacing, soil drainage, canopy shade observations..."
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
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
              {saving ? 'Saving...' : editing ? 'Update Plan' : 'Save Plan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

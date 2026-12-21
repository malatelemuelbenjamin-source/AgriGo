import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType, safeId } from '../../lib/firebase';
import { formatDate, formatPHP } from '../../lib/constants';
import { HARVEST_STATUS_OPTIONS } from '../../lib/farmData';
import type {
  FarmPlan,
  HarvestRecord,
  HarvestRecordStatus,
  Product,
} from '../../lib/types';
import { EmptyState, Modal } from '../ui/Primitives';

interface Props {
  uid: string;
  harvests: HarvestRecord[];
  plans: FarmPlan[];
  products: Product[];
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
  onNavigate?: (path: string) => void;
}

export const HarvestRecordsPanel: React.FC<Props> = ({
  uid,
  harvests,
  plans,
  products,
  onChanged,
  onNotice,
  onNavigate,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HarvestRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [crop, setCrop] = useState('');
  const [planId, setPlanId] = useState('');
  const [harvestDate, setHarvestDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [estimatedQty, setEstimatedQty] = useState('');
  const [actualQty, setActualQty] = useState('');
  const [unit, setUnit] = useState('kg');
  const [quality, setQuality] = useState<NonNullable<HarvestRecord['quality']>>('standard');
  const [actualSellingPrice, setActualSellingPrice] = useState('');
  const [listedQty, setListedQty] = useState('');
  const [soldQty, setSoldQty] = useState('');
  const [buyerInfo, setBuyerInfo] = useState('');
  const [productId, setProductId] = useState('');
  const [status, setStatus] = useState<HarvestRecordStatus>('harvested');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    return harvests
      .filter((h) => filterStatus === 'all' || h.status === filterStatus)
      .sort((a, b) => (b.harvestDate || '').localeCompare(a.harvestDate || ''));
  }, [harvests, filterStatus]);

  const totals = useMemo(() => {
    let est = 0;
    let act = 0;
    let listed = 0;
    let sold = 0;
    let estRev = 0;
    for (const h of harvests) {
      est += h.estimatedQty || 0;
      act += h.actualQty || 0;
      listed += h.listedQty || 0;
      sold += h.soldQty || 0;
      if (h.actualSellingPrice && h.soldQty) {
        estRev += h.actualSellingPrice * h.soldQty;
      }
    }
    const remaining = Math.max(0, act - sold);
    return { est, act, listed, sold, remaining, estRev };
  }, [harvests]);

  const openCreate = () => {
    setEditing(null);
    setCrop('');
    setPlanId('');
    setHarvestDate(new Date().toISOString().slice(0, 10));
    setEstimatedQty('');
    setActualQty('0');
    setUnit('kg');
    setQuality('standard');
    setActualSellingPrice('');
    setListedQty('0');
    setSoldQty('0');
    setBuyerInfo('');
    setProductId('');
    setStatus('scheduled');
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (h: HarvestRecord) => {
    setEditing(h);
    setCrop(h.crop);
    setPlanId(h.planId || '');
    setHarvestDate(h.harvestDate || '');
    setEstimatedQty(h.estimatedQty != null ? String(h.estimatedQty) : '');
    setActualQty(String(h.actualQty ?? 0));
    setUnit(h.unit || 'kg');
    setQuality(h.quality || 'standard');
    setActualSellingPrice(h.actualSellingPrice != null ? String(h.actualSellingPrice) : '');
    setListedQty(h.listedQty != null ? String(h.listedQty) : '0');
    setSoldQty(h.soldQty != null ? String(h.soldQty) : '0');
    setBuyerInfo(h.buyerInfo || '');
    setProductId(h.productId || '');
    setStatus(h.status);
    setNotes(h.notes || '');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSelectPlan = (nextPlanId: string) => {
    setPlanId(nextPlanId);
    const found = plans.find((p) => p.id === nextPlanId);
    if (found) {
      if (!crop.trim()) setCrop(found.crop);
      if (!estimatedQty && found.estimatedYieldKg) setEstimatedQty(String(found.estimatedYieldKg));
      if (found.unit) setUnit(found.unit);
      if (found.expectedHarvestDate) setHarvestDate(found.expectedHarvestDate);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const actNum = Number(actualQty);
    const estNum = estimatedQty === '' ? 0 : Number(estimatedQty);
    const priceNum = actualSellingPrice === '' ? 0 : Number(actualSellingPrice);
    const listedNum = listedQty === '' ? 0 : Number(listedQty);
    const soldNum = soldQty === '' ? 0 : Number(soldQty);

    if (!crop.trim() || !harvestDate || !unit.trim()) {
      setErrorMsg('Please enter crop name, harvest date, and unit.');
      return;
    }
    if (
      !Number.isFinite(actNum) || actNum < 0 ||
      !Number.isFinite(estNum) || estNum < 0 ||
      !Number.isFinite(priceNum) || priceNum < 0 ||
      !Number.isFinite(listedNum) || listedNum < 0 ||
      !Number.isFinite(soldNum) || soldNum < 0
    ) {
      setErrorMsg('Quantities and selling price must be non-negative numbers.');
      return;
    }
    if (soldNum > actNum && actNum > 0) {
      setErrorMsg('Sold quantity cannot exceed actual harvested quantity.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        crop: crop.trim().slice(0, 100),
        planId: planId || '',
        harvestDate,
        estimatedQty: estNum,
        actualQty: actNum,
        unit: unit.trim().slice(0, 40),
        quality,
        actualSellingPrice: priceNum,
        listedQty: listedNum,
        soldQty: soldNum,
        buyerInfo: buyerInfo.trim().slice(0, 200),
        productId: productId || '',
        status,
        notes: notes.trim().slice(0, 800),
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'harvestRecords', editing.id), payload);
        onNotice(`Updated harvest record for "${payload.crop}".`);
      } else {
        const id = safeId('harv');
        await setDoc(doc(db, 'harvestRecords', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'notifications', `ntf_hv_${id}`), {
          recipientId: uid,
          title: `Harvest logged: ${payload.crop}`,
          message: `Recorded ${payload.actualQty} ${payload.unit} (${payload.status.replace('_', ' ')}) for ${payload.harvestDate}.`.slice(0, 500),
          kind: 'system',
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotice(`Recorded harvest for "${payload.crop}".`);
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save harvest record.');
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'harvestRecords');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quantity Separation KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
          <p className="text-[11px] text-[#4E5D53]">Estimated quantity</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#4E5D53] tabular-nums">
            {totals.est.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[10px] text-[#4E5D53]">Planned forecast</p>
        </div>
        <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
          <p className="text-[11px] text-[#14532D]">Actual harvested</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#14532D] tabular-nums">
            {totals.act.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[10px] text-[#4E5D53]">Verified picked</p>
        </div>
        <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
          <p className="text-[11px] text-[#4E5D53]">Listed quantity</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#142119] tabular-nums">
            {totals.listed.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[10px] text-[#4E5D53]">Allocated to market</p>
        </div>
        <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
          <p className="text-[11px] text-[#14532D]">Sold quantity</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#14532D] tabular-nums">
            {totals.sold.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[10px] text-[#4E5D53]">
            {totals.estRev > 0 ? formatPHP(totals.estRev) : 'Logged sales'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4">
          <p className="text-[11px] text-[#795548]">Remaining un-sold</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#795548] tabular-nums">
            {totals.remaining.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[10px] text-[#4E5D53]">Actual minus sold</p>
        </div>
      </div>

      <p className="rounded-lg border border-[#E0E5DC] bg-[#FAFAF5] px-4 py-2.5 text-xs text-[#4E5D53]">
        Note: Recording a harvest does <strong className="text-[#142119]">not</strong> automatically publish a marketplace listing.
        You may link an existing listing below or open Product Manager when ready to sell.
      </p>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter harvest status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs"
          >
            <option value="all">All statuses</option>
            {HARVEST_STATUS_OPTIONS.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/products')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Manage Marketplace Listings
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Add Harvest Record
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No harvest records yet"
          description="Schedule upcoming picks and log actual harvested, listed, sold, and remaining quantities accurately."
          actionLabel="Record First Harvest"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E0E5DC] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E0E5DC] bg-[#FAFAF5] text-xs text-[#4E5D53]">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Crop / Quality</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Est.</th>
                <th className="px-4 py-3 text-right font-medium">Actual</th>
                <th className="px-4 py-3 text-right font-medium">Listed / Sold / Rem.</th>
                <th className="px-4 py-3 text-right font-medium">Price / Unit</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0E5DC]">
              {filtered.map((h) => {
                const rem = Math.max(0, (h.actualQty || 0) - (h.soldQty || 0));
                const linkedProduct = h.productId ? products.find((p) => p.id === h.productId) : null;
                return (
                  <tr key={h.id}>
                    <td className="px-4 py-3 text-xs text-[#4E5D53] whitespace-nowrap">
                      {formatDate(h.harvestDate)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#142119]">{h.crop}</p>
                      <p className="text-[11px] text-[#4E5D53] capitalize">
                        {(h.quality || 'standard').replace('_', ' ')}
                        {h.buyerInfo ? ` · Buyer: ${h.buyerInfo}` : ''}
                      </p>
                      {linkedProduct && onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate(`/product/${linkedProduct.id}`)}
                          className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#14532D] hover:underline"
                        >
                          Linked: {linkedProduct.title}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-[#14532D]">
                      {h.status.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#4E5D53]">
                      {(h.estimatedQty || 0).toLocaleString()} {h.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-[#14532D]">
                      {(h.actualQty || 0).toLocaleString()} {h.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#142119]">
                      {(h.listedQty || 0).toLocaleString()} / {(h.soldQty || 0).toLocaleString()} / {rem.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#142119]">
                      {h.actualSellingPrice ? formatPHP(h.actualSellingPrice) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(h)}
                        aria-label={`Edit harvest ${h.crop}`}
                        className="mr-2 text-[#4E5D53] hover:text-[#14532D]"
                      >
                        <Pencil className="inline h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'harvestRecords', h.id));
                          onNotice('Harvest record deleted.');
                          await onChanged();
                        }}
                        aria-label={`Delete harvest ${h.crop}`}
                        className="text-[#4E5D53] hover:text-[#9B2C2C]"
                      >
                        <Trash2 className="inline h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Harvest Record' : 'Add Harvest Record'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-[#9B2C2C]/30 bg-[#FFF5F5] px-3 py-2 text-xs text-[#9B2C2C]">
              {errorMsg}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {plans.length > 0 && (
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#142119]">Link to Crop Plan (optional)</span>
                <select
                  value={planId}
                  onChange={(e) => handleSelectPlan(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                >
                  <option value="">None (standalone harvest)</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.plotName} — {p.crop}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Crop name *</span>
              <input
                type="text"
                required
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                placeholder="e.g. Mature Coconut, Saba Banana"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Harvest date *</span>
              <input
                type="date"
                required
                value={harvestDate}
                onChange={(e) => setHarvestDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Estimated qty</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={estimatedQty}
                onChange={(e) => setEstimatedQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Actual harvested qty *</span>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={actualQty}
                onChange={(e) => setActualQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Unit *</span>
              <input
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="kg, pieces, sacks, bunches"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Quality grade</span>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as NonNullable<HarvestRecord['quality']>)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                <option value="grade_a">Grade A (Select)</option>
                <option value="standard">Standard</option>
                <option value="processing">Processing / Copra</option>
                <option value="mixed">Mixed</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Listed qty (marketplace)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={listedQty}
                onChange={(e) => setListedQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Sold qty</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={soldQty}
                onChange={(e) => setSoldQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Actual selling price per unit (₱)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={actualSellingPrice}
                onChange={(e) => setActualSellingPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Harvest status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as HarvestRecordStatus)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {HARVEST_STATUS_OPTIONS.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Buyer info (optional)</span>
              <input
                type="text"
                value={buyerInfo}
                onChange={(e) => setBuyerInfo(e.target.value)}
                placeholder="e.g. Local trader / market stall"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            {products.length > 0 && (
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Link existing listing (optional)</span>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                >
                  <option value="">Not linked</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.status})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Sorting notes, moisture level, pickup remarks..."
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
              {saving ? 'Saving...' : editing ? 'Update Record' : 'Save Harvest'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

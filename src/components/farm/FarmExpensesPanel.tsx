import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { db, handleFirestoreError, OperationType, safeId } from '../../lib/firebase';
import { compressImageFile } from '../../lib/media';
import { formatDate, formatPHP } from '../../lib/constants';
import { EXPENSE_CATEGORIES } from '../../lib/farmData';
import type { FarmExpense, FarmExpenseCategory } from '../../lib/types';
import { EmptyState, Modal } from '../ui/Primitives';

interface Props {
  uid: string;
  expenses: FarmExpense[];
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

export const FarmExpensesPanel: React.FC<Props> = ({ uid, expenses, onChanged, onNotice }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FarmExpense | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filterCat, setFilterCat] = useState('all');
  const [filterMonth, setFilterMonth] = useState('all');

  const [entryType, setEntryType] = useState<FarmExpense['entryType']>('expense');
  const [category, setCategory] = useState<FarmExpenseCategory>('seeds');
  const [description, setDescription] = useState('');
  const [crop, setCrop] = useState('');
  const [amount, setAmount] = useState('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of expenses) {
      if (e.entryDate && e.entryDate.length >= 7) set.add(e.entryDate.slice(0, 7));
    }
    return Array.from(set).sort().reverse();
  }, [expenses]);

  const filtered = useMemo(() => {
    return expenses
      .filter((e) => {
        if (filterCat !== 'all' && e.category !== filterCat) return false;
        if (filterMonth !== 'all' && !(e.entryDate || '').startsWith(filterMonth)) return false;
        return true;
      })
      .sort((a, b) => (b.entryDate || '').localeCompare(a.entryDate || ''));
  }, [expenses, filterCat, filterMonth]);

  const onlyExpenses = expenses.filter((e) => e.entryType === 'expense');
  const totalExpenses = onlyExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const currentYearStr = new Date().toISOString().slice(0, 4);
  const monthlyExpenses = onlyExpenses
    .filter((e) => (e.entryDate || '').startsWith(currentMonthStr))
    .reduce((s, e) => s + (e.amount || 0), 0);
  const annualExpenses = onlyExpenses
    .filter((e) => (e.entryDate || '').startsWith(currentYearStr))
    .reduce((s, e) => s + (e.amount || 0), 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of onlyExpenses) {
      map.set(e.category, (map.get(e.category) || 0) + (e.amount || 0));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [onlyExpenses]);

  const byCrop = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of onlyExpenses) {
      const k = e.crop?.trim() || 'General / Farm-wide';
      map.set(k, (map.get(k) || 0) + (e.amount || 0));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [onlyExpenses]);

  const openCreate = () => {
    setEditing(null);
    setEntryType('expense');
    setCategory('seeds');
    setDescription('');
    setCrop('');
    setAmount('');
    setEntryDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setReceiptFile(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (ex: FarmExpense) => {
    setEditing(ex);
    setEntryType(ex.entryType);
    setCategory(ex.category);
    setDescription(ex.description);
    setCrop(ex.crop || '');
    setAmount(String(ex.amount));
    setEntryDate(ex.entryDate);
    setNotes(ex.notes || '');
    setReceiptFile(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const numAmt = Number(amount);
    if (!description.trim() || !Number.isFinite(numAmt) || numAmt < 0) {
      setErrorMsg('Enter a clear description and valid non-negative amount.');
      return;
    }

    setSaving(true);
    try {
      let receiptMediaId = editing?.receiptMediaId || '';
      if (receiptFile) {
        const compressed = await compressImageFile(receiptFile);
        const mediaId = safeId('med');
        await setDoc(doc(db, 'media', mediaId), {
          ownerId: uid,
          kind: 'delivery_proof',
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
          caption: `Expense receipt: ${description.trim().slice(0, 100)}`,
          createdAt: serverTimestamp(),
        });
        receiptMediaId = mediaId;
      }

      const payload = {
        entryType,
        category,
        description: description.trim().slice(0, 200),
        crop: crop.trim().slice(0, 100),
        amount: Math.round(numAmt * 100) / 100,
        entryDate,
        notes: notes.trim().slice(0, 600),
        ...(receiptMediaId ? { receiptMediaId } : {}),
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'farmExpenses', editing.id), payload);
        onNotice(`Updated expense "${payload.description}".`);
      } else {
        const id = safeId('exp');
        await setDoc(doc(db, 'farmExpenses', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotice(`Recorded "${payload.description}".`);
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save expense entry.');
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'farmExpenses');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
          <p className="text-xs text-[#4E5D53]">This month ({currentMonthStr})</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
            {formatPHP(monthlyExpenses)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
          <p className="text-xs text-[#4E5D53]">This year ({currentYearStr})</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
            {formatPHP(annualExpenses)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
          <p className="text-xs text-[#4E5D53]">All-time recorded expenses</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#795548] tabular-nums">
            {formatPHP(totalExpenses)}
          </p>
        </div>
      </div>

      {/* Category & Crop breakdown */}
      {onlyExpenses.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
            <h3 className="text-sm font-semibold text-[#142119]">Expense category breakdown</h3>
            <div className="mt-3 space-y-2.5">
              {byCategory.map(([cat, sum]) => {
                const label = EXPENSE_CATEGORIES.find((c) => c.id === cat)?.label || cat;
                const pct = totalExpenses > 0 ? (sum / totalExpenses) * 100 : 0;
                return (
                  <div key={cat}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#142119]">{label}</span>
                      <span className="font-mono tabular-nums text-[#4E5D53]">
                        {formatPHP(sum)} ({pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded bg-[#EEF1EC]">
                      <div className="h-full bg-[#14532D]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
            <h3 className="text-sm font-semibold text-[#142119]">Expenses per crop</h3>
            <div className="mt-3 space-y-2.5">
              {byCrop.map(([cropName, sum]) => {
                const pct = totalExpenses > 0 ? (sum / totalExpenses) * 100 : 0;
                return (
                  <div key={cropName}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#142119]">{cropName}</span>
                      <span className="font-mono tabular-nums text-[#4E5D53]">
                        {formatPHP(sum)} ({pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded bg-[#EEF1EC]">
                      <div className="h-full bg-[#795548]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter expense category"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs"
          >
            <option value="all">All categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          <select
            aria-label="Filter expense month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs"
          >
            <option value="all">All months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Add Expense
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No farm expenses recorded"
          description="Keep private records of seeds, fertilizers, labor, transport, tools, and optional receipt photos."
          actionLabel="Record First Expense"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E0E5DC] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E0E5DC] bg-[#FAFAF5] text-xs text-[#4E5D53]">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Crop</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0E5DC]">
              {filtered.map((ex) => {
                const catLabel = EXPENSE_CATEGORIES.find((c) => c.id === ex.category)?.label || ex.category;
                return (
                  <tr key={ex.id}>
                    <td className="px-4 py-3 text-xs text-[#4E5D53] whitespace-nowrap">{formatDate(ex.entryDate)}</td>
                    <td className="px-4 py-3 text-xs text-[#142119]">
                      {catLabel}
                      <span className="block text-[11px] capitalize text-[#4E5D53]">{ex.entryType.replace('_', ' ')}</span>
                    </td>
                    <td className="px-4 py-3 text-[#142119]">
                      {ex.description}
                      {ex.receiptMediaId && (
                        <span className="block text-[11px] text-[#14532D]">Receipt attached</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4E5D53]">{ex.crop || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#142119]">
                      {formatPHP(ex.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(ex)}
                        aria-label={`Edit ${ex.description}`}
                        className="mr-2 text-[#4E5D53] hover:text-[#14532D]"
                      >
                        <Pencil className="inline h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'farmExpenses', ex.id));
                          onNotice('Expense deleted.');
                          await onChanged();
                        }}
                        aria-label={`Delete ${ex.description}`}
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

      <Modal open={modalOpen} title={editing ? 'Edit Farm Expense' : 'Record Farm Expense'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-[#9B2C2C]/30 bg-[#FFF5F5] px-3 py-2 text-xs text-[#9B2C2C]">
              {errorMsg}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Entry type</span>
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as FarmExpense['entryType'])}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                <option value="expense">Expense</option>
                <option value="harvest_income">Offline Harvest Income</option>
                <option value="activity">Activity Note</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FarmExpenseCategory)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Description *</span>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Organic compost and labor for Block A"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Related crop (optional)</span>
              <input
                type="text"
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                placeholder="e.g. Coconut"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Amount (₱) *</span>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Expense date *</span>
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Receipt photo (optional)</span>
              <span className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#E0E5DC] px-3 py-2 text-xs text-[#4E5D53] hover:bg-[#FAFAF5]">
                <Upload className="h-3.5 w-3.5" />
                {receiptFile ? receiptFile.name : 'Upload image'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                />
              </span>
            </label>
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes or supplier reference..."
            className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white disabled:opacity-50">
              {saving ? 'Saving...' : editing ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

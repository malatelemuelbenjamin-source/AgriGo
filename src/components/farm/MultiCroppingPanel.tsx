import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, safeId } from '../../lib/firebase';
import { DIVERSIFIED_BEDS_IMAGE, INTERCROP_COMBINATIONS, type IntercropCombo } from '../../lib/farmData';
import type { FarmPlan, FarmProfile } from '../../lib/types';

interface Props {
  uid: string;
  farm: FarmProfile | null;
  plans: FarmPlan[];
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

const ALLOC_COLORS = ['#14532D', '#22C55E', '#EAB308', '#795548', '#15803D', '#A16207'];

export const MultiCroppingPanel: React.FC<Props> = ({
  uid,
  farm,
  plans,
  onChanged,
  onNotice,
}) => {
  const defaultSqm = useMemo(() => {
    if (farm?.farmSize && farm.farmSize > 0) {
      return farm.sizeUnit === 'sqm' ? Math.round(farm.farmSize) : Math.round(farm.farmSize * 10000);
    }
    return 10000;
  }, [farm]);

  const [selectedCombo, setSelectedCombo] = useState<IntercropCombo>(INTERCROP_COMBINATIONS[0]);
  const [lang, setLang] = useState<'en' | 'fil'>('en');
  const [totalLandSqm, setTotalLandSqm] = useState<string>(String(defaultSqm));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newCropName, setNewCropName] = useState('');
  const [newCropArea, setNewCropArea] = useState('');
  const [saving, setSaving] = useState(false);

  const activePlans = useMemo(
    () => plans.filter((p) => p.status !== 'cancelled'),
    [plans]
  );

  const totalSqmNum = Math.max(0, Number(totalLandSqm) || 0);
  const allocatedSqm = activePlans.reduce((sum, p) => sum + (Number(p.areaSqm) || 0), 0);
  const unusedSqm = Math.max(0, totalSqmNum - allocatedSqm);
  const overAllocated = allocatedSqm > totalSqmNum && totalSqmNum > 0;

  const handleUpdateArea = async (plan: FarmPlan, nextSqm: number) => {
    setErrorMsg(null);
    if (!Number.isFinite(nextSqm) || nextSqm < 0) {
      setErrorMsg('Area must be zero or a positive number.');
      return;
    }
    const otherSum = allocatedSqm - (Number(plan.areaSqm) || 0);
    if (totalSqmNum > 0 && otherSum + nextSqm > totalSqmNum) {
      setErrorMsg(
        `Cannot allocate ${nextSqm.toLocaleString()} sq.m — only ${Math.max(0, totalSqmNum - otherSum).toLocaleString()} sq.m remains available.`
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'farmPlans', plan.id), {
        areaSqm: nextSqm,
        updatedAt: serverTimestamp(),
      });
      onNotice(`Updated land allocation for "${plan.plotName}" to ${nextSqm.toLocaleString()} sq.m.`);
      await onChanged();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `farmPlans/${plan.id}`);
    }
  };

  const handleAddAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const area = Number(newCropArea);
    if (!newCropName.trim()) {
      setErrorMsg('Enter a crop name to allocate land.');
      return;
    }
    if (!Number.isFinite(area) || area <= 0) {
      setErrorMsg('Enter a positive land area in square meters.');
      return;
    }
    if (totalSqmNum > 0 && allocatedSqm + area > totalSqmNum) {
      setErrorMsg(
        `Allocation exceeds available land. Unused area remaining: ${unusedSqm.toLocaleString()} sq.m.`
      );
      return;
    }
    setSaving(true);
    try {
      const id = safeId('plan');
      const today = new Date().toISOString().slice(0, 10);
      const next = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
      await setDoc(doc(db, 'farmPlans', id), {
        ownerId: uid,
        plotName: `${newCropName.trim()} Parcel`.slice(0, 120),
        crop: newCropName.trim().slice(0, 100),
        category: 'other',
        roleType: 'secondary',
        areaSqm: area,
        plantingDate: today,
        expectedHarvestDate: next,
        estimatedYieldKg: 0,
        actualYieldKg: 0,
        unit: 'kg',
        status: 'planned',
        notes: 'Created from Multi-Cropping Land Allocation Planner.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewCropName('');
      setNewCropArea('');
      onNotice(`Allocated ${area.toLocaleString()} sq.m to ${newCropName.trim()}.`);
      await onChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save allocation.');
      handleFirestoreError(err, OperationType.CREATE, 'farmPlans');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Interactive Land Allocation Planner */}
      <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E5DC] pb-4">
          <div>
            <h2 className="text-xl font-semibold text-[#142119]">Land Allocation Planner</h2>
            <p className="mt-1 text-xs text-[#4E5D53]">
              Assign parcel areas across your crops. AgriGo prevents allocating beyond your total available land.
            </p>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Total available land (sq.m)</span>
            <input
              type="number"
              min="1"
              value={totalLandSqm}
              onChange={(e) => {
                setTotalLandSqm(e.target.value);
                setErrorMsg(null);
              }}
              className="mt-1 w-44 rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm font-mono tabular-nums"
            />
            <span className="mt-1 block text-[11px] text-[#4E5D53] tabular-nums">
              ≈ {(totalSqmNum / 10000).toFixed(2)} ha
            </span>
          </label>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-2.5 text-xs text-[#9B2C2C]">
            {errorMsg}
          </div>
        )}

        {overAllocated && (
          <div className="mt-4 rounded-lg border border-[#EAB308]/50 bg-[#FEF9C3] px-4 py-2.5 text-xs text-[#713F12]">
            Current saved plans ({allocatedSqm.toLocaleString()} sq.m) exceed your entered land area (
            {totalSqmNum.toLocaleString()} sq.m). Adjust allocations below or update your total area.
          </div>
        )}

        {/* Stacked proportional visual bar */}
        <div className="mt-5">
          <div className="flex flex-wrap justify-between gap-2 text-xs text-[#4E5D53] mb-2">
            <span>
              Allocated: <strong className="font-mono text-[#142119] tabular-nums">{allocatedSqm.toLocaleString()} sq.m</strong>
            </span>
            <span>
              Unused: <strong className="font-mono text-[#14532D] tabular-nums">{unusedSqm.toLocaleString()} sq.m</strong>
            </span>
          </div>
          <div className="flex h-7 w-full overflow-hidden rounded-lg bg-[#EEF1EC]">
            {totalSqmNum > 0 &&
              activePlans.map((p, idx) => {
                const pct = Math.min(100, ((Number(p.areaSqm) || 0) / totalSqmNum) * 100);
                if (pct <= 0) return null;
                return (
                  <div
                    key={p.id}
                    style={{ width: `${pct}%`, backgroundColor: ALLOC_COLORS[idx % ALLOC_COLORS.length] }}
                    title={`${p.plotName}: ${(p.areaSqm || 0).toLocaleString()} sq.m (${pct.toFixed(1)}%)`}
                    className="h-full border-r border-white/60 transition-all"
                  />
                );
              })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
            {activePlans.map((p, idx) => {
              const pct = totalSqmNum > 0 ? (((Number(p.areaSqm) || 0) / totalSqmNum) * 100).toFixed(1) : '0';
              return (
                <span key={p.id} className="inline-flex items-center gap-1.5 text-[#142119]">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: ALLOC_COLORS[idx % ALLOC_COLORS.length] }}
                  />
                  {p.crop}{' '}
                  <span className="font-mono text-[#4E5D53] tabular-nums">({pct}%)</span>
                </span>
              );
            })}
            <span className="inline-flex items-center gap-1.5 text-[#4E5D53]">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#EEF1EC]" />
              Unused land
            </span>
          </div>
        </div>

        {/* Editable allocations */}
        {activePlans.length > 0 && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E0E5DC] text-xs text-[#4E5D53]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Parcel / Crop</th>
                  <th className="py-2 pr-4 font-medium">Role</th>
                  <th className="py-2 pr-4 text-right font-medium">Area (sq.m)</th>
                  <th className="py-2 text-right font-medium">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E5DC]">
                {activePlans.map((p) => {
                  const pct = totalSqmNum > 0 ? ((Number(p.areaSqm) || 0) / totalSqmNum) * 100 : 0;
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4">
                        <p className="font-medium text-[#142119]">{p.plotName}</p>
                        <p className="text-xs text-[#4E5D53]">{p.crop}{p.intercrop ? ` + ${p.intercrop}` : ''}</p>
                      </td>
                      <td className="py-2.5 pr-4 text-xs capitalize text-[#4E5D53]">
                        {(p.roleType || 'primary').replace('_', ' ')}
                      </td>
                      <td className="py-2.5 pr-4 text-right">
                        <input
                          type="number"
                          min="0"
                          defaultValue={p.areaSqm ?? 0}
                          onBlur={(e) => {
                            const nextVal = Number(e.target.value);
                            if (nextVal !== (p.areaSqm ?? 0)) {
                              handleUpdateArea(p, nextVal);
                            }
                          }}
                          aria-label={`Allocated sq.m for ${p.plotName}`}
                          className="w-28 rounded-md border border-[#E0E5DC] px-2 py-1 text-right font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums text-[#4E5D53]">
                        {pct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <form onSubmit={handleAddAllocation} className="mt-5 grid gap-3 border-t border-[#E0E5DC] pt-4 sm:grid-cols-12 sm:items-end">
          <label className="block sm:col-span-5">
            <span className="text-xs font-medium text-[#142119]">Quick-add crop allocation</span>
            <input
              type="text"
              value={newCropName}
              onChange={(e) => setNewCropName(e.target.value)}
              placeholder="e.g. Pineapple strip, Munggo plot"
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
          <label className="block sm:col-span-4">
            <span className="text-xs font-medium text-[#142119]">Area to allocate (sq.m)</span>
            <input
              type="number"
              min="1"
              value={newCropArea}
              onChange={(e) => setNewCropArea(e.target.value)}
              placeholder={`Max ${unusedSqm.toLocaleString()}`}
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
            />
          </label>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
            >
              {saving ? 'Adding...' : 'Allocate Area'}
            </button>
          </div>
        </form>
      </section>

      {/* Crop Compatibility & Educational Multi-Cropping Matrix */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#142119]">Intercropping & Crop Compatibility Guide</h2>
            <p className="mt-1 text-xs text-[#4E5D53]">
              Every combination depends on local soil, rainfall, terrain, coconut age, canopy shade, and water access.
            </p>
          </div>
          <div className="flex gap-1 rounded-lg bg-[#EEF1EC] p-1">
            {(['en', 'fil'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  lang === l ? 'bg-white text-[#142119] shadow-sm' : 'text-[#4E5D53]'
                }`}
              >
                {l === 'en' ? 'English' : 'Filipino'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {INTERCROP_COMBINATIONS.map((combo) => (
              <button
                key={combo.id}
                type="button"
                onClick={() => setSelectedCombo(combo)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  selectedCombo.id === combo.id
                    ? 'border-[#14532D] bg-[#ECFDF3]'
                    : 'border-[#E0E5DC] bg-white hover:bg-[#FAFAF5]'
                }`}
              >
                <p className="text-[11px] font-medium capitalize text-[#14532D]">
                  {combo.category} · {combo.canopyLevel}
                </p>
                <h3 className="mt-1 text-sm font-semibold text-[#142119]">
                  {lang === 'fil' ? combo.filTitle : combo.title}
                </h3>
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white lg:col-span-8">
            <div className="relative h-48 bg-[#ECFDF3]">
              <img
                src={DIVERSIFIED_BEDS_IMAGE}
                alt="Diversified smallholder farm layout with coconut, banana, pineapple, and raised vegetable beds"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-4 p-6">
              <div>
                <p className="text-xs font-medium text-[#14532D]">
                  {selectedCombo.category === 'intercropping' ? 'Intercropping System' : 'Diversification Layout'} ·{' '}
                  {selectedCombo.canopyLevel}
                </p>
                <h3 className="mt-1 text-2xl font-semibold text-[#142119]">
                  {lang === 'fil' ? selectedCombo.filTitle : selectedCombo.title}
                </h3>
              </div>

              {/* Clean SVG vertical canopy diagram */}
              <div className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4">
                <p className="text-xs font-medium text-[#142119] mb-2">Canopy & alley spacing diagram (illustrative)</p>
                <svg viewBox="0 0 600 130" className="w-full h-28" role="img" aria-label="Illustrative coconut intercropping spacing diagram">
                  <rect x="0" y="96" width="600" height="34" fill="#795548" opacity="0.22" />
                  <line x1="0" y1="96" x2="600" y2="96" stroke="#795548" strokeWidth="2" />
                  {/* Left coconut */}
                  <rect x="74" y="28" width="12" height="68" fill="#795548" rx="3" />
                  <ellipse cx="80" cy="26" rx="48" ry="18" fill="#14532D" opacity="0.88" />
                  {/* Right coconut */}
                  <rect x="514" y="28" width="12" height="68" fill="#795548" rx="3" />
                  <ellipse cx="520" cy="26" rx="48" ry="18" fill="#14532D" opacity="0.88" />
                  {/* Clear ring arrows */}
                  <line x1="86" y1="108" x2="170" y2="108" stroke="#14532D" strokeWidth="1.5" strokeDasharray="4 3" />
                  <text x="128" y="122" textAnchor="middle" fontSize="10" fill="#142119">1.5–3 m clear ring</text>
                  <line x1="430" y1="108" x2="514" y2="108" stroke="#14532D" strokeWidth="1.5" strokeDasharray="4 3" />
                  <text x="472" y="122" textAnchor="middle" fontSize="10" fill="#142119">1.5–3 m clear ring</text>
                  {/* Companion rows in alley */}
                  <rect x="200" y="72" width="48" height="24" rx="6" fill="#22C55E" opacity="0.8" />
                  <rect x="276" y="64" width="48" height="32" rx="6" fill="#22C55E" opacity="0.9" />
                  <rect x="352" y="72" width="48" height="24" rx="6" fill="#22C55E" opacity="0.8" />
                  <text x="300" y="48" textAnchor="middle" fontSize="11" fill="#14532D" fontWeight="600">
                    {selectedCombo.companionCrop} Alley Zone
                  </text>
                  <text x="300" y="122" textAnchor="middle" fontSize="10" fill="#4E5D53">
                    Typical mature coconut spacing: 8–10 m (verify for cultivar)
                  </text>
                </svg>
              </div>

              <dl className="grid gap-4 sm:grid-cols-2 text-xs leading-relaxed">
                <div>
                  <dt className="font-semibold text-[#142119]">Why it may be suitable</dt>
                  <dd className="mt-0.5 text-[#4E5D53]">{selectedCombo.whySuitable}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#142119]">Sunlight requirements</dt>
                  <dd className="mt-0.5 text-[#4E5D53]">{selectedCombo.sunlight}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#142119]">Water requirements</dt>
                  <dd className="mt-0.5 text-[#4E5D53]">{selectedCombo.water}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#142119]">Spacing considerations</dt>
                  <dd className="mt-0.5 text-[#4E5D53]">{selectedCombo.spacing}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#142119]">Nutrient competition</dt>
                  <dd className="mt-0.5 text-[#4E5D53]">{selectedCombo.nutrientCompetition}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#142119]">Root system considerations</dt>
                  <dd className="mt-0.5 text-[#4E5D53]">{selectedCombo.rootSystem}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#142119]">Management difficulties</dt>
                  <dd className="mt-0.5 text-[#4E5D53]">{selectedCombo.challenges}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#9A3412]">Important limitations</dt>
                  <dd className="mt-0.5 text-[#4E5D53]">{selectedCombo.limitations}</dd>
                </div>
              </dl>

              <p className="rounded-lg bg-[#FEF9C3]/60 px-4 py-3 text-xs leading-relaxed text-[#713F12]">
                Site suitability notice: No single crop combination is universally ideal. Soil type,
                climate, rainfall, water supply, slope, coconut age, and canopy density must always be
                evaluated before scaling up.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

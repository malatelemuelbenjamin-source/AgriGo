import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { BookOpen, Calculator, Calendar, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType, safeId } from '../lib/firebase';
import {
  COCONUT_AND_FARM_GUIDES,
  formatDate,
  formatPHP,
  INTERCROPPING_IMAGE,
} from '../lib/constants';
import type { FarmExpense, FarmPlan } from '../lib/types';
import { EmptyState, Modal } from './ui/Primitives';

export const FarmManagerView: React.FC<{ onSignIn: () => void }> = ({ onSignIn }) => {
  const { firebaseUser, settings } = useAuth();
  const [tab, setTab] = useState<'planner' | 'expenses' | 'calculator' | 'library'>('planner');
  const [plans, setPlans] = useState<FarmPlan[]>([]);
  const [expenses, setExpenses] = useState<FarmExpense[]>([]);
  const [loading, setLoading] = useState(true);

  const [planModal, setPlanModal] = useState(false);
  const [plotName, setPlotName] = useState('');
  const [crop, setCrop] = useState('');
  const [intercrop, setIntercrop] = useState('');
  const [areaSqm, setAreaSqm] = useState('1000');
  const [plantDate, setPlantDate] = useState('');
  const [harvestDate, setHarvestDate] = useState('');
  const [estYield, setEstYield] = useState('');
  const [rotationNext, setRotationNext] = useState('');
  const [notes, setNotes] = useState('');

  const [expModal, setExpModal] = useState(false);
  const [expType, setExpType] = useState<FarmExpense['entryType']>('expense');
  const [expCat, setExpCat] = useState<FarmExpense['category']>('seeds');
  const [expDesc, setExpDesc] = useState('');
  const [expCrop, setExpCrop] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Profitability Calculator state
  const [calcCrop, setCalcCrop] = useState('Coconut + Kamote intercrop');
  const [calcSeeds, setCalcSeeds] = useState(1500);
  const [calcLabor, setCalcLabor] = useState(3500);
  const [calcOther, setCalcOther] = useState(1200);
  const [calcEstKg, setCalcEstKg] = useState(450);
  const [calcPriceKg, setCalcPriceKg] = useState(25);

  const [activeGuide, setActiveGuide] = useState(COCONUT_AND_FARM_GUIDES[0]);

  const loadData = async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [pSnap, eSnap] = await Promise.all([
        getDocs(query(collection(db, 'farmPlans'), where('ownerId', '==', firebaseUser.uid), limit(60))),
        getDocs(query(collection(db, 'farmExpenses'), where('ownerId', '==', firebaseUser.uid), limit(100))),
      ]);
      setPlans(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FarmPlan, 'id'>) })));
      setExpenses(eSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FarmExpense, 'id'>) })));
    } catch (err) {
      console.error('Farm manager load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [firebaseUser]);

  const totalExpenses = expenses
    .filter((e) => e.entryType === 'expense')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalHarvestIncome = expenses
    .filter((e) => e.entryType === 'harvest_income')
    .reduce((sum, e) => sum + e.amount, 0);

  const calcTotalCost = calcSeeds + calcLabor + calcOther;
  const calcGross = calcEstKg * calcPriceKg;
  const calcComm = (calcGross * settings.commissionRatePct) / 100;
  const calcNet = calcGross - calcComm - calcTotalCost;
  const calcBreakEven = calcEstKg > 0 ? calcTotalCost / calcEstKg : 0;

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const id = safeId('plan');
    try {
      await setDoc(doc(db, 'farmPlans', id), {
        ownerId: firebaseUser.uid,
        plotName: plotName.trim().slice(0, 120),
        crop: crop.trim().slice(0, 100),
        intercrop: intercrop.trim().slice(0, 120),
        areaSqm: Number(areaSqm) || 0,
        plantingDate: plantDate,
        expectedHarvestDate: harvestDate,
        estimatedYieldKg: Number(estYield) || 0,
        rotationNext: rotationNext.trim().slice(0, 100),
        status: 'planned',
        notes: notes.trim().slice(0, 800),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPlanModal(false);
      setPlotName('');
      setCrop('');
      setIntercrop('');
      setNotes('');
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `farmPlans/${id}`);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const id = safeId('exp');
    try {
      await setDoc(doc(db, 'farmExpenses', id), {
        ownerId: firebaseUser.uid,
        entryType: expType,
        category: expCat,
        description: expDesc.trim().slice(0, 200),
        crop: expCrop.trim().slice(0, 100),
        amount: Number(expAmt) || 0,
        entryDate: expDate,
        createdAt: serverTimestamp(),
      });
      setExpModal(false);
      setExpDesc('');
      setExpAmt('');
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `farmExpenses/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E0E6E1] pb-5">
        <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
          Farm Management & Coconut Program
        </h1>
        <p className="mt-1 text-sm text-[#526056]">
          Digital crop calendar, intercropping logs, profitability estimates, and practical learning guides.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-[#F2F5F2] p-1 w-fit">
        {[
          { id: 'planner', label: 'Crop Calendar', icon: Calendar },
          { id: 'expenses', label: 'Expenses & Logs', icon: Plus },
          { id: 'calculator', label: 'Profitability Calculator', icon: Calculator },
          { id: 'library', label: 'Coconut & Learning Guides', icon: BookOpen },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === item.id ? 'bg-white text-[#142119] shadow-sm' : 'text-[#526056]'
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'planner' && (
        <div className="space-y-5">
          {!firebaseUser ? (
            <EmptyState
              title="Sign in to save your crop calendar"
              description="Plan planting dates, intercropping rows, crop rotation, and expected harvests privately in your account."
              actionLabel="Sign in with Google"
              onAction={onSignIn}
            />
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-[#526056]">{plans.length} active or planned plots</p>
                <button
                  type="button"
                  onClick={() => setPlanModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B4D3E] px-4 py-2 text-sm font-medium text-white hover:bg-[#13382D]"
                >
                  <Plus className="h-4 w-4" />
                  Add Plot Plan
                </button>
              </div>
              {loading ? (
                <div className="h-40 animate-pulse rounded-xl bg-[#EAF1EE]" />
              ) : plans.length === 0 ? (
                <EmptyState
                  title="No crop plots planned yet"
                  description="Record your coconut grove, banana intercrop, or vegetable bed schedule to keep track of planting and harvest dates."
                  actionLabel="Create First Plot"
                  onAction={() => setPlanModal(true)}
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {plans.map((p) => (
                    <div key={p.id} className="rounded-xl border border-[#E0E6E1] bg-white p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-[#1B4D3E] capitalize">{p.status}</p>
                          <h3 className="mt-1 text-lg font-semibold text-[#142119]">{p.plotName}</h3>
                          <p className="text-xs text-[#526056]">
                            Primary: {p.crop}
                            {p.intercrop ? ` · Intercrop: ${p.intercrop}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Delete plot"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'farmPlans', p.id));
                            await loadData();
                          }}
                          className="text-[#526056] hover:text-[#9B2C2C]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E0E6E1] pt-3 text-xs">
                        <div>
                          <dt className="text-[#526056]">Planting date</dt>
                          <dd className="font-medium text-[#142119]">{formatDate(p.plantingDate)}</dd>
                        </div>
                        <div>
                          <dt className="text-[#526056]">Expected harvest</dt>
                          <dd className="font-medium text-[#142119]">{formatDate(p.expectedHarvestDate)}</dd>
                        </div>
                        <div>
                          <dt className="text-[#526056]">Estimated yield</dt>
                          <dd className="font-mono tabular-nums text-[#142119]">
                            {p.estimatedYieldKg ? `${p.estimatedYieldKg} kg (est.)` : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#526056]">Next rotation</dt>
                          <dd className="text-[#142119]">{p.rotationNext || '—'}</dd>
                        </div>
                      </dl>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {(['planned', 'planted', 'growing', 'harvested'] as FarmPlan['status'][]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={async () => {
                              await updateDoc(doc(db, 'farmPlans', p.id), {
                                status: st,
                                updatedAt: serverTimestamp(),
                              });
                              await loadData();
                            }}
                            className={`rounded-md px-2.5 py-1 text-xs capitalize ${
                              p.status === st
                                ? 'bg-[#1B4D3E] text-white'
                                : 'bg-[#F2F5F2] text-[#526056] hover:text-[#142119]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'expenses' && (
        <div className="space-y-5">
          {!firebaseUser ? (
            <EmptyState
              title="Sign in to track farm inputs and expenses"
              description="Keep private records of seeds, fertilizers, labor, transport, and field activities."
              actionLabel="Sign in with Google"
              onAction={onSignIn}
            />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E0E6E1] bg-white p-5">
                  <p className="text-xs text-[#526056]">Recorded expenses</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
                    {formatPHP(totalExpenses)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E6E1] bg-white p-5">
                  <p className="text-xs text-[#526056]">Offline harvest income</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#1B4D3E] tabular-nums">
                    {formatPHP(totalHarvestIncome)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E6E1] bg-white p-5">
                  <p className="text-xs text-[#526056]">Net logged balance</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
                    {formatPHP(totalHarvestIncome - totalExpenses)}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setExpModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B4D3E] px-4 py-2 text-sm font-medium text-white hover:bg-[#13382D]"
                >
                  <Plus className="h-4 w-4" />
                  Log Expense or Activity
                </button>
              </div>

              {expenses.length === 0 ? (
                <EmptyState
                  title="No farm records yet"
                  description="Add your first seed purchase, labor day, or harvest sale to calculate cycle profitability."
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#E0E6E1] bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E0E6E1] bg-[#FAFBF9] text-xs text-[#526056]">
                      <tr>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium">Type</th>
                        <th className="px-4 py-3 font-medium">Description</th>
                        <th className="px-4 py-3 font-medium">Crop</th>
                        <th className="px-4 py-3 text-right font-medium">Amount</th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E0E6E1]">
                      {expenses.map((ex) => (
                        <tr key={ex.id}>
                          <td className="px-4 py-3 text-xs text-[#526056]">{formatDate(ex.entryDate)}</td>
                          <td className="px-4 py-3 text-xs capitalize text-[#142119]">{ex.entryType.replace('_', ' ')}</td>
                          <td className="px-4 py-3 text-[#142119]">{ex.description}</td>
                          <td className="px-4 py-3 text-xs text-[#526056]">{ex.crop || '—'}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#142119]">
                            {formatPHP(ex.amount)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteDoc(doc(db, 'farmExpenses', ex.id));
                                await loadData();
                              }}
                              className="text-[#526056] hover:text-[#9B2C2C]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'calculator' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E0E6E1] bg-white p-6 lg:col-span-7">
            <h2 className="text-lg font-semibold text-[#142119]">
              Educational Farm Profitability Estimator
            </h2>
            <p className="text-xs text-[#526056]">
              Estimate potential break-even price and margin using your own assumptions. This tool
              never guarantees harvest yields or market profits.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#142119]">Crop / Intercrop system</span>
                <input
                  type="text"
                  value={calcCrop}
                  onChange={(e) => setCalcCrop(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Seeds & planting inputs (₱)</span>
                <input
                  type="number"
                  min="0"
                  value={calcSeeds}
                  onChange={(e) => setCalcSeeds(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Labor & maintenance (₱)</span>
                <input
                  type="number"
                  min="0"
                  value={calcLabor}
                  onChange={(e) => setCalcLabor(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Hauling, sacks & other costs (₱)</span>
                <input
                  type="number"
                  min="0"
                  value={calcOther}
                  onChange={(e) => setCalcOther(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Assumed marketable yield (kg)</span>
                <input
                  type="number"
                  min="0"
                  value={calcEstKg}
                  onChange={(e) => setCalcEstKg(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Assumed price per kg (₱)</span>
                <input
                  type="number"
                  min="0"
                  value={calcPriceKg}
                  onChange={(e) => setCalcPriceKg(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm tabular-nums"
                />
              </label>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E0E6E1] bg-white p-6 lg:col-span-5">
            <h3 className="text-lg font-semibold text-[#142119]">Estimated summary</h3>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#526056]">Estimated gross revenue</dt>
                <dd className="font-mono tabular-nums text-[#142119]">{formatPHP(calcGross)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#526056]">Total cycle cost</dt>
                <dd className="font-mono tabular-nums text-[#142119]">{formatPHP(calcTotalCost)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#526056]">AgriGo fee ({settings.commissionRatePct}%)</dt>
                <dd className="font-mono tabular-nums text-[#142119]">{formatPHP(calcComm)}</dd>
              </div>
              <div className="flex justify-between border-t border-[#E0E6E1] pt-3 font-semibold">
                <dt>Estimated net margin</dt>
                <dd className={`font-mono tabular-nums ${calcNet >= 0 ? 'text-[#1B4D3E]' : 'text-[#9B2C2C]'}`}>
                  {formatPHP(calcNet)}
                </dd>
              </div>
              <div className="flex justify-between text-xs text-[#526056]">
                <dt>Break-even farm-gate price</dt>
                <dd className="font-mono tabular-nums">{formatPHP(calcBreakEven)} / kg</dd>
              </div>
            </dl>
            <p className="rounded-lg bg-[#FBF4EA] p-3 text-xs leading-relaxed text-[#B86B11]">
              Reminder: Weather, rainfall, pests, soil fertility, and market prices change real outcomes.
              Use this strictly as a planning guide.
            </p>
          </div>
        </div>
      )}

      {tab === 'library' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            {COCONUT_AND_FARM_GUIDES.map((guide) => (
              <button
                key={guide.id}
                type="button"
                onClick={() => setActiveGuide(guide)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  activeGuide.id === guide.id
                    ? 'border-[#1B4D3E] bg-[#EAF1EE]'
                    : 'border-[#E0E6E1] bg-white hover:bg-[#FAFBF9]'
                }`}
              >
                <p className="text-[11px] font-medium text-[#1B4D3E]">
                  {guide.category} · {guide.readTime}
                </p>
                <h3 className="mt-1 text-sm font-semibold text-[#142119]">{guide.title}</h3>
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E0E6E1] bg-white lg:col-span-8">
            <img
              src={INTERCROPPING_IMAGE}
              alt="Sustainable coconut intercropping layout"
              referrerPolicy="no-referrer"
              className="h-52 w-full object-cover"
            />
            <div className="space-y-4 p-6">
              <p className="text-xs font-medium text-[#1B4D3E]">
                {activeGuide.category} · {activeGuide.readTime}
              </p>
              <h2 className="text-2xl font-semibold text-[#142119]">{activeGuide.title}</h2>
              <p className="text-sm leading-relaxed text-[#526056]">{activeGuide.summary}</p>
              <div className="rounded-lg bg-[#FAFBF9] p-4 text-xs leading-relaxed text-[#142119]">
                <strong>Local site conditions:</strong> {activeGuide.conditions}
              </div>
              <ol className="space-y-2.5 text-sm leading-relaxed text-[#142119]">
                {activeGuide.steps.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono text-xs font-semibold text-[#1B4D3E]">0{i + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className="border-t border-[#E0E6E1] pt-4 text-xs leading-relaxed text-[#B86B11]">
                Note: {activeGuide.caution}
              </p>
            </div>
          </div>
        </div>
      )}

      <Modal open={planModal} title="Add Crop Plot Plan" onClose={() => setPlanModal(false)}>
        <form onSubmit={handleCreatePlan} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium">Plot / Parcel name *</span>
              <input type="text" required value={plotName} onChange={(e) => setPlotName(e.target.value)} placeholder="e.g. North Coconut Block A" className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Primary crop *</span>
              <input type="text" required value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="e.g. Coconut" className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Intercrop (optional)</span>
              <input type="text" value={intercrop} onChange={(e) => setIntercrop(e.target.value)} placeholder="e.g. Kamote & Ginger" className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Planting date *</span>
              <input type="date" required value={plantDate} onChange={(e) => setPlantDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Expected harvest date *</span>
              <input type="date" required value={harvestDate} onChange={(e) => setHarvestDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Area (sq.m)</span>
              <input type="number" min="0" value={areaSqm} onChange={(e) => setAreaSqm(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm tabular-nums" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Estimated yield (kg)</span>
              <input type="number" min="0" value={estYield} onChange={(e) => setEstYield(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm tabular-nums" />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium">Planned next crop rotation</span>
              <input type="text" value={rotationNext} onChange={(e) => setRotationNext(e.target.value)} placeholder="e.g. Munggo / Sitao" className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
          </div>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes on spacing, drainage, or watering..." className="w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setPlanModal(false)} className="rounded-lg border border-[#E0E6E1] px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#1B4D3E] px-5 py-2 text-sm font-medium text-white">Save Plot</button>
          </div>
        </form>
      </Modal>

      <Modal open={expModal} title="Log Expense, Activity, or Income" onClose={() => setExpModal(false)}>
        <form onSubmit={handleCreateExpense} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium">Entry type</span>
              <select value={expType} onChange={(e) => setExpType(e.target.value as FarmExpense['entryType'])} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm">
                <option value="expense">Expense</option>
                <option value="harvest_income">Harvest income (offline)</option>
                <option value="activity">Field activity log</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium">Category</span>
              <select value={expCat} onChange={(e) => setExpCat(e.target.value as FarmExpense['category'])} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm">
                <option value="seeds">Seeds / planting material</option>
                <option value="fertilizer">Organic / fertilizer</option>
                <option value="labor">Labor</option>
                <option value="tools">Tools</option>
                <option value="transport">Hauling / transport</option>
                <option value="irrigation">Irrigation</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium">Description *</span>
              <input type="text" required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="e.g. Kamote cuttings and bed clearing" className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Crop (optional)</span>
              <input type="text" value={expCrop} onChange={(e) => setExpCrop(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Amount (₱)</span>
              <input type="number" min="0" step="0.01" required value={expAmt} onChange={(e) => setExpAmt(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm tabular-nums" />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Date</span>
              <input type="date" required value={expDate} onChange={(e) => setExpDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm" />
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setExpModal(false)} className="rounded-lg border border-[#E0E6E1] px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#1B4D3E] px-5 py-2 text-sm font-medium text-white">Save Entry</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

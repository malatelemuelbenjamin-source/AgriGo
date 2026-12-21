import React, { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { formatPHP } from '../../lib/constants';
import type { FarmExpense, HarvestRecord, Order } from '../../lib/types';

interface Props {
  expenses: FarmExpense[];
  harvests: HarvestRecord[];
  completedOrders: Order[];
  commissionRatePct: number;
}

export const ProfitCalculatorPanel: React.FC<Props> = ({
  expenses,
  harvests,
  completedOrders,
  commissionRatePct,
}) => {
  const [cropName, setCropName] = useState('Coconut + Intercrop');
  const [landAreaSqm, setLandAreaSqm] = useState(2500);
  const [estYield, setEstYield] = useState(500);
  const [actualYield, setActualYield] = useState(0);
  const [unit, setUnit] = useState('kg');
  const [sellingPrice, setSellingPrice] = useState(28);
  const [productionCost, setProductionCost] = useState(2000);
  const [laborCost, setLaborCost] = useState(3500);
  const [transportCost, setTransportCost] = useState(800);
  const [otherCost, setOtherCost] = useState(700);
  const [includeCommission, setIncludeCommission] = useState(true);

  const realTotals = useMemo(() => {
    const expSum = expenses
      .filter((e) => e.entryType === 'expense')
      .reduce((s, e) => s + (e.amount || 0), 0);
    const prod = expenses
      .filter((e) => e.entryType === 'expense' && ['seeds', 'fertilizer', 'soil_preparation', 'irrigation', 'pest_management'].includes(e.category))
      .reduce((s, e) => s + (e.amount || 0), 0);
    const labor = expenses
      .filter((e) => e.entryType === 'expense' && ['labor', 'harvesting'].includes(e.category))
      .reduce((s, e) => s + (e.amount || 0), 0);
    const transport = expenses
      .filter((e) => e.entryType === 'expense' && ['transport', 'packaging'].includes(e.category))
      .reduce((s, e) => s + (e.amount || 0), 0);
    const other = Math.max(0, expSum - prod - labor - transport);
    const harvQty = harvests.reduce((s, h) => s + (h.actualQty || 0), 0);
    const orderSales = completedOrders.reduce((s, o) => s + (o.subtotal || 0), 0);
    const offlineSales = expenses
      .filter((e) => e.entryType === 'harvest_income')
      .reduce((s, e) => s + (e.amount || 0), 0);
    return { expSum, prod, labor, transport, other, harvQty, recordedSales: orderSales + offlineSales };
  }, [expenses, harvests, completedOrders]);

  const handlePrefillFromLogs = () => {
    setProductionCost(Math.round(realTotals.prod));
    setLaborCost(Math.round(realTotals.labor));
    setTransportCost(Math.round(realTotals.transport));
    setOtherCost(Math.round(realTotals.other));
    if (realTotals.harvQty > 0) setActualYield(realTotals.harvQty);
  };

  const totalExpenses =
    Math.max(0, productionCost) +
    Math.max(0, laborCost) +
    Math.max(0, transportCost) +
    Math.max(0, otherCost);

  const estGrossRevenue = Math.max(0, estYield) * Math.max(0, sellingPrice);
  const actGrossRevenue = Math.max(0, actualYield) * Math.max(0, sellingPrice);

  const estCommission = includeCommission ? (estGrossRevenue * commissionRatePct) / 100 : 0;
  const actCommission = includeCommission ? (actGrossRevenue * commissionRatePct) / 100 : 0;

  const estNetIncome = estGrossRevenue - estCommission - totalExpenses;
  const actNetIncome = actGrossRevenue - actCommission - totalExpenses;

  const breakEvenPriceEst = estYield > 0 ? totalExpenses / estYield : 0;
  const breakEvenPriceAct = actualYield > 0 ? totalExpenses / actualYield : 0;

  const barMax = Math.max(estGrossRevenue, actGrossRevenue, totalExpenses, 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] px-4 py-3">
        <div className="text-xs text-[#4E5D53]">
          <strong className="text-[#142119]">Recorded farm totals available:</strong>{' '}
          Expenses {formatPHP(realTotals.expSum)} · Actual harvest {realTotals.harvQty.toLocaleString()} units · Recorded sales {formatPHP(realTotals.recordedSales)}
        </div>
        <button
          type="button"
          onClick={handlePrefillFromLogs}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-1.5 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3] whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Prefill from my logs
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Inputs */}
        <div className="space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-7">
          <div>
            <h2 className="text-lg font-semibold text-[#142119]">Farm Income &amp; Profit Calculator</h2>
            <p className="mt-0.5 text-xs text-[#4E5D53]">
              Compare estimated cycle projections against actual harvest figures using your real inputs.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Crop / system name</span>
              <input
                type="text"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Land area (sq.m)</span>
              <input
                type="number"
                min="0"
                value={landAreaSqm}
                onChange={(e) => setLandAreaSqm(Number(e.target.value) || 0)}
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
              <span className="text-xs font-medium text-[#142119]">Estimated yield ({unit})</span>
              <input
                type="number"
                min="0"
                value={estYield}
                onChange={(e) => setEstYield(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Actual yield ({unit})</span>
              <input
                type="number"
                min="0"
                value={actualYield}
                onChange={(e) => setActualYield(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Expected / actual selling price per {unit} (₱)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Production inputs (₱)</span>
              <input
                type="number"
                min="0"
                value={productionCost}
                onChange={(e) => setProductionCost(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Labor costs (₱)</span>
              <input
                type="number"
                min="0"
                value={laborCost}
                onChange={(e) => setLaborCost(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Transportation &amp; packaging (₱)</span>
              <input
                type="number"
                min="0"
                value={transportCost}
                onChange={(e) => setTransportCost(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Other expenses (₱)</span>
              <input
                type="number"
                min="0"
                value={otherCost}
                onChange={(e) => setOtherCost(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 pt-1 text-xs text-[#4E5D53]">
            <input
              type="checkbox"
              checked={includeCommission}
              onChange={(e) => setIncludeCommission(e.target.checked)}
              className="rounded border-[#E0E5DC]"
            />
            Deduct AgriGo marketplace platform fee ({commissionRatePct}%) from gross revenue
          </label>
        </div>

        {/* Results */}
        <div className="space-y-5 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-5">
          <div>
            <p className="text-xs text-[#4E5D53]">{cropName} · {landAreaSqm.toLocaleString()} sq.m</p>
            <h3 className="mt-0.5 text-lg font-semibold text-[#142119]">Estimated vs. Actual Summary</h3>
          </div>

          {/* Simple bar comparison */}
          <div className="space-y-2.5 border-b border-[#E0E5DC] pb-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#4E5D53]">Estimated gross revenue</span>
                <span className="font-mono tabular-nums text-[#142119]">{formatPHP(estGrossRevenue)}</span>
              </div>
              <div className="h-2.5 w-full rounded bg-[#EEF1EC] overflow-hidden">
                <div className="h-full bg-[#22C55E]" style={{ width: `${(estGrossRevenue / barMax) * 100}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#4E5D53]">Actual harvest revenue (at price)</span>
                <span className="font-mono tabular-nums text-[#14532D]">{formatPHP(actGrossRevenue)}</span>
              </div>
              <div className="h-2.5 w-full rounded bg-[#EEF1EC] overflow-hidden">
                <div className="h-full bg-[#14532D]" style={{ width: `${(actGrossRevenue / barMax) * 100}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#4E5D53]">Total cycle expenses</span>
                <span className="font-mono tabular-nums text-[#795548]">{formatPHP(totalExpenses)}</span>
              </div>
              <div className="h-2.5 w-full rounded bg-[#EEF1EC] overflow-hidden">
                <div className="h-full bg-[#795548]" style={{ width: `${(totalExpenses / barMax) * 100}%` }} />
              </div>
            </div>
          </div>

          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#4E5D53]">Estimated net income</dt>
              <dd className={`font-mono font-semibold tabular-nums ${estNetIncome >= 0 ? 'text-[#14532D]' : 'text-[#9B2C2C]'}`}>
                {formatPHP(estNetIncome)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#4E5D53]">Actual net income (if sold)</dt>
              <dd className={`font-mono font-semibold tabular-nums ${actNetIncome >= 0 ? 'text-[#14532D]' : 'text-[#9B2C2C]'}`}>
                {formatPHP(actNetIncome)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#E0E5DC] pt-2 text-xs text-[#4E5D53]">
              <dt>Break-even price (est. yield)</dt>
              <dd className="font-mono tabular-nums text-[#142119]">
                {estYield > 0 ? `${formatPHP(breakEvenPriceEst)} / ${unit}` : '—'}
              </dd>
            </div>
            <div className="flex justify-between text-xs text-[#4E5D53]">
              <dt>Break-even price (actual yield)</dt>
              <dd className="font-mono tabular-nums text-[#142119]">
                {actualYield > 0 ? `${formatPHP(breakEvenPriceAct)} / ${unit}` : '—'}
              </dd>
            </div>
          </dl>

          <p className="rounded-lg border border-[#EAB308]/40 bg-[#FEFCE8] p-3 text-xs leading-relaxed text-[#713F12]">
            Planning disclaimer: Projections are estimates based strictly on the figures you enter.
            Weather, typhoons, pests, soil fertility, spoilage, and market price shifts affect real
            outcomes—AgriGo never guarantees yield, revenue, or profit.
          </p>
        </div>
      </div>
    </div>
  );
};

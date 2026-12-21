import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType, safeId } from '../lib/firebase';
import { formatDate, formatPHP } from '../lib/constants';
import type { CommissionRecord, SubscriptionRequest } from '../lib/types';
import { EmptyState } from './ui/Primitives';

export const RevenueView: React.FC<{ onSignIn: () => void }> = ({ onSignIn }) => {
  const { firebaseUser, publicProfile, settings } = useAuth();
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [sampleOrder, setSampleOrder] = useState(1000);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = async () => {
    if (!firebaseUser) return;
    try {
      const [cSnap, rSnap] = await Promise.all([
        getDocs(query(collection(db, 'commissions'), where('sellerId', '==', firebaseUser.uid), limit(50))),
        getDocs(query(collection(db, 'subscriptionRequests'), where('userId', '==', firebaseUser.uid), limit(20))),
      ]);
      setCommissions(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommissionRecord, 'id'>) })));
      setRequests(rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionRequest, 'id'>) })));
    } catch (err) {
      console.error('Revenue load error:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [firebaseUser]);

  const plans = [
    {
      id: 'featured_farm' as const,
      name: 'Featured Farm',
      price: settings.featuredFarmMonthly,
      desc: 'Priority placement in the farmer directory and featured storefront spotlight.',
    },
    {
      id: 'premium_dashboard' as const,
      name: 'Premium Farmer Dashboard',
      price: settings.premiumDashboardMonthly,
      desc: 'Enhanced sales breakdowns, exportable seasonal statements, and harvest insights.',
    },
    {
      id: 'farm_business' as const,
      name: 'Farm Business Tools',
      price: settings.farmBusinessMonthly,
      desc: 'Multi-cycle profitability comparison and cooperative batch planning.',
    },
    {
      id: 'ag_ad' as const,
      name: 'Agricultural Advertisement',
      price: settings.adPlacementMonthly,
      desc: 'Promote local seeds, equipment, or training announcements across AgriGo.',
    },
  ];

  const requestPlan = async (planId: SubscriptionRequest['planId'], fee: number, name: string) => {
    if (!firebaseUser || !publicProfile) {
      onSignIn();
      return;
    }
    const id = safeId('sub');
    try {
      await setDoc(doc(db, 'subscriptionRequests', id), {
        userId: firebaseUser.uid,
        userName: publicProfile.displayName.slice(0, 120),
        planId,
        monthlyFee: fee,
        note: `Requested ${name} (offline approval — no automatic card charge).`,
        status: 'requested',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMsg(`Request submitted for ${name}. No payment is charged until verified offline or by an authorized provider.`);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `subscriptionRequests/${id}`);
    }
  };

  const sampleFee = Number(((sampleOrder * settings.commissionRatePct) / 100).toFixed(2));
  const sampleProceeds = Number((sampleOrder - sampleFee).toFixed(2));

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E0E6E1] pb-5">
        <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
          Pricing, Commissions & Optional Services
        </h1>
        <p className="mt-1 text-sm text-[#526056]">
          Basic farmer registration and product listings remain free. All fees are configurable by administrators.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-[#1B4D3E]/20 bg-[#EAF1EE] px-4 py-2.5 text-sm text-[#1B4D3E]">
          {msg}
        </div>
      )}

      {/* Core Pricing Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E0E6E1] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E0E6E1] bg-[#FAFBF9] text-xs text-[#526056]">
            <tr>
              <th className="px-5 py-3 font-medium">Service</th>
              <th className="px-5 py-3 font-medium">Details</th>
              <th className="px-5 py-3 text-right font-medium">Current Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E6E1]">
            <tr>
              <td className="px-5 py-3 font-medium text-[#142119]">Farmer registration</td>
              <td className="px-5 py-3 text-xs text-[#526056]">Digital identity, farm profile, learning library</td>
              <td className="px-5 py-3 text-right font-mono font-semibold text-[#1B4D3E]">FREE</td>
            </tr>
            <tr>
              <td className="px-5 py-3 font-medium text-[#142119]">Basic product listing</td>
              <td className="px-5 py-3 text-xs text-[#526056]">Marketplace listings with harvest schedules</td>
              <td className="px-5 py-3 text-right font-mono font-semibold text-[#1B4D3E]">FREE</td>
            </tr>
            <tr>
              <td className="px-5 py-3 font-medium text-[#142119]">Completed order commission</td>
              <td className="px-5 py-3 text-xs text-[#526056]">Charged only once on eligible completed orders</td>
              <td className="px-5 py-3 text-right font-mono tabular-nums text-[#142119]">{settings.commissionRatePct}%</td>
            </tr>
            {plans.map((p) => (
              <tr key={p.id}>
                <td className="px-5 py-3 font-medium text-[#142119]">{p.name}</td>
                <td className="px-5 py-3 text-xs text-[#526056]">{p.desc}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums text-[#142119]">
                  {formatPHP(p.price)}/month
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Commission Breakdown Calculator */}
      <div className="grid gap-6 rounded-2xl border border-[#E0E6E1] bg-white p-6 md:grid-cols-12">
        <div className="md:col-span-6">
          <h2 className="text-lg font-semibold text-[#142119]">Commission breakdown calculator</h2>
          <p className="mt-1 text-xs text-[#526056]">
            See how AgriGo calculates platform commission and net farmer proceeds.
          </p>
          <label className="mt-4 block">
            <span className="text-xs font-medium text-[#142119]">Example completed order amount (₱)</span>
            <input
              type="number"
              min="0"
              value={sampleOrder}
              onChange={(e) => setSampleOrder(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm font-mono tabular-nums"
            />
          </label>
        </div>
        <div className="flex flex-col justify-center space-y-2 border-t border-[#E0E6E1] pt-4 text-sm md:col-span-6 md:border-t-0 md:border-l md:pt-0 md:pl-6">
          <div className="flex justify-between">
            <span className="text-[#526056]">Gross order value</span>
            <span className="font-mono tabular-nums text-[#142119]">{formatPHP(sampleOrder)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#526056]">Commission ({settings.commissionRatePct}%)</span>
            <span className="font-mono tabular-nums text-[#B86B11]">- {formatPHP(sampleFee)}</span>
          </div>
          <div className="flex justify-between border-t border-[#E0E6E1] pt-2 font-semibold">
            <span className="text-[#142119]">Farmer proceeds (before other costs)</span>
            <span className="font-mono tabular-nums text-[#1B4D3E]">{formatPHP(sampleProceeds)}</span>
          </div>
        </div>
      </div>

      {/* Optional Plans */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => (
          <div key={p.id} className="flex flex-col rounded-xl border border-[#E0E6E1] bg-white p-5">
            <h3 className="text-base font-semibold text-[#142119]">{p.name}</h3>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#1B4D3E] tabular-nums">
              {formatPHP(p.price)}
              <span className="text-xs font-normal text-[#526056]">/mo</span>
            </p>
            <p className="mt-2 flex-1 text-xs leading-relaxed text-[#526056]">{p.desc}</p>
            <button
              type="button"
              onClick={() => requestPlan(p.id, p.price, p.name)}
              className="mt-4 rounded-lg border border-[#1B4D3E] py-2 text-xs font-medium text-[#1B4D3E] hover:bg-[#EAF1EE]"
            >
              Request Plan
            </button>
          </div>
        ))}
      </div>

      {/* Statements & Requests */}
      {!firebaseUser ? (
        <EmptyState
          title="Sign in to view your commission statements"
          description="Completed order statements and optional subscription requests are tied privately to your account."
          actionLabel="Sign in with Google"
          onAction={onSignIn}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E0E6E1] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#142119]">Commission ledger ({commissions.length})</h2>
            {commissions.length === 0 ? (
              <p className="mt-3 text-sm text-[#526056]">No completed order commissions recorded yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E6E1] text-[#526056]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Order</th>
                      <th className="py-2 pr-3 text-right font-medium">Gross</th>
                      <th className="py-2 pr-3 text-right font-medium">Fee</th>
                      <th className="py-2 text-right font-medium">Proceeds</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E6E1]">
                    {commissions.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2 pr-3 font-mono">{c.orderCode}</td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">{formatPHP(c.grossAmount)}</td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#B86B11]">{formatPHP(c.commissionAmount)}</td>
                        <td className="py-2 text-right font-mono tabular-nums text-[#1B4D3E]">{formatPHP(c.farmerProceeds)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E0E6E1] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#142119]">My plan requests ({requests.length})</h2>
            {requests.length === 0 ? (
              <p className="mt-3 text-sm text-[#526056]">No optional subscription requests submitted.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#E0E6E1] text-xs">
                {requests.map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium text-[#142119] capitalize">{r.planId.replace('_', ' ')}</p>
                      <p className="text-[#526056]">{formatDate(r.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono tabular-nums">{formatPHP(r.monthlyFee)}/mo</p>
                      <p className="capitalize text-[#1B4D3E]">{r.status}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

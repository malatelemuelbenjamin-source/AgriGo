import React, { useEffect, useState } from 'react';
import { BarChart3, Building, Megaphone, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { communityApi } from '../lib/communityApi';
import { MARINDUQUE_MUNICIPALITIES, PROVINCES } from '../lib/constants';
import { EmptyState } from '../components/ui/Primitives';

export const GovernmentPortalPage: React.FC<{
  dashboardMode?: boolean;
  onNavigate: (path: string) => void;
}> = ({ dashboardMode = false, onNavigate }) => {
  const { firebaseUser, isAdmin } = useAuth();
  const [pub, setPub] = useState<{ disclaimer?: string; approvedOffices?: Record<string, unknown>[]; announcements?: Record<string, unknown>[] } | null>(null);
  const [dash, setDash] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [applyForm, setApplyForm] = useState({
    officeName: '', officeType: 'mao', municipality: 'Boac', province: 'Marinduque', description: '', contactEmail: '', authorizationNote: '',
  });
  const [annForm, setAnnForm] = useState({
    title: '', body: '', category: 'advisory', municipality: 'Boac', province: 'Marinduque',
  });

  const load = async () => {
    setErr(null);
    try {
      if (dashboardMode) {
        if (!firebaseUser) return;
        setDash(await communityApi.getGovDashboard());
      } else {
        setPub(await communityApi.getGovPublic());
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Access denied or service unavailable.');
    }
  };

  useEffect(() => {
    load();
  }, [dashboardMode, firebaseUser]);

  if (dashboardMode) {
    if (!firebaseUser) {
      return (
        <div className="mx-auto max-w-[900px] px-5 py-12">
          <EmptyState title="Sign in required" description="The government coordination dashboard requires an approved office account or administrator sign-in." actionLabel="Sign in" onAction={() => onNavigate('/login')} />
        </div>
      );
    }
    const analytics = (dash?.analytics ?? {}) as Record<string, unknown>;
    const byMuni = (analytics.participationByMunicipality ?? {}) as Record<string, unknown>;
    const govApps = (dash?.pendingGovApplications ?? []) as Record<string, unknown>[];
    const orgApps = (dash?.pendingOrgApplications ?? []) as Record<string, unknown>[];
    const reports = (dash?.communityReports ?? []) as Record<string, unknown>[];

    return (
      <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E0E5DC] pb-6">
          <div>
            <p className="text-xs font-medium text-[#795548]">AgriGo Coordination</p>
            <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-[#142119]">Government Coordination Dashboard</h1>
            <p className="mt-1 text-sm text-[#4E5D53]">Aggregated participation metrics only. Private farmer records are never exposed here.</p>
          </div>
          <button type="button" onClick={() => onNavigate('/government')} className="rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-xs font-medium text-[#142119]">
            Public Gov Portal
          </button>
        </div>

        {msg && <div className="rounded-lg border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">{msg}</div>}
        {err && <div className="rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">{err}</div>}

        {dash && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Active Farmer Groups', val: analytics.activeFarmerGroups },
                { label: 'Published Programs', val: analytics.publishedPrograms },
                { label: 'Training Registrations', val: analytics.trainingRegistrations },
                { label: 'Event Registrations', val: analytics.eventAttendanceRegistrations },
              ].map((k) => (
                <div key={k.label} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs font-medium text-[#4E5D53]">{k.label}</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#142119]">{String(k.val ?? 0)}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
                  <BarChart3 className="h-4 w-4 text-[#14532D]" /> Municipality Participation (Masked &lt; 3)
                </h2>
                {Object.keys(byMuni).length === 0 ? (
                  <p className="mt-3 text-xs text-[#4E5D53]">No participation records yet.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#E0E5DC] text-xs">
                    {Object.entries(byMuni).map(([m, v]) => (
                      <li key={m} className="flex justify-between py-2">
                        <span>{m}</span>
                        <span className="font-mono font-semibold">{String(v)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await communityApi.publishAnnouncement(annForm);
                    setAnnForm({ ...annForm, title: '', body: '' });
                    setMsg('Verified advisory published.');
                  } catch (er) {
                    setErr(er instanceof Error ? er.message : 'Failed to publish advisory.');
                  }
                }}
                className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-white p-6"
              >
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
                  <Megaphone className="h-4 w-4 text-[#14532D]" /> Publish Public Advisory
                </h2>
                <input required placeholder="Advisory headline" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={annForm.category} onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
                    <option value="advisory">Advisory</option>
                    <option value="training">Training Notice</option>
                    <option value="program_update">Program Update</option>
                    <option value="event">Event Announcement</option>
                    <option value="official_notice">Official Notice</option>
                  </select>
                  <select value={annForm.municipality} onChange={(e) => setAnnForm({ ...annForm, municipality: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
                    <option value="All Municipalities">All Municipalities</option>
                    {MARINDUQUE_MUNICIPALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <textarea required rows={3} placeholder="Factual advisory details..." value={annForm.body} onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
                <button type="submit" className="w-full rounded-lg bg-[#14532D] py-2 text-xs font-medium text-white">Publish Verified Advisory</button>
              </form>
            </div>

            {isAdmin && (
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#142119]">Gov Office Applications ({govApps.length})</h3>
                  <ul className="mt-3 space-y-2 text-xs">
                    {govApps.map((a) => (
                      <li key={String(a.id)} className="rounded-lg border border-[#E0E5DC] p-2.5">
                        <p className="font-semibold">{String(a.officeName)} ({String(a.municipality)})</p>
                        <p className="text-[#4E5D53] capitalize">{String(a.status).replace(/_/g, ' ')}</p>
                        {String(a.status) === 'pending_review' && (
                          <div className="mt-2 flex gap-2">
                            <button type="button" onClick={async () => { await communityApi.reviewGovOffice(String(a.id), { decision: 'approved' }); setMsg('Office approved.'); load(); }} className="rounded bg-[#14532D] px-2 py-1 text-white">Approve</button>
                            <button type="button" onClick={async () => { await communityApi.reviewGovOffice(String(a.id), { decision: 'rejected' }); setMsg('Office rejected.'); load(); }} className="rounded border border-[#9B2C2C] px-2 py-1 text-[#9B2C2C]">Reject</button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#142119]">Org Verifications ({orgApps.length})</h3>
                  <ul className="mt-3 space-y-2 text-xs">
                    {orgApps.map((a) => (
                      <li key={String(a.id)} className="rounded-lg border border-[#E0E5DC] p-2.5">
                        <p className="font-semibold">{String(a.orgName)}</p>
                        <p className="text-[#4E5D53] capitalize">{String(a.status).replace(/_/g, ' ')}</p>
                        {String(a.status) === 'pending_review' && (
                          <div className="mt-2 flex gap-2">
                            <button type="button" onClick={async () => { await communityApi.reviewOrgVerification(String(a.orgId), { decision: 'verified' }); setMsg('Org verified.'); load(); }} className="rounded bg-[#14532D] px-2 py-1 text-white">Verify</button>
                            <button type="button" onClick={async () => { await communityApi.reviewOrgVerification(String(a.orgId), { decision: 'rejected' }); setMsg('Org rejected.'); load(); }} className="rounded border border-[#9B2C2C] px-2 py-1 text-[#9B2C2C]">Reject</button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#142119]">Community Reports ({reports.length})</h3>
                  <ul className="mt-3 space-y-2 text-xs">
                    {reports.map((r) => (
                      <li key={String(r.id)} className="rounded-lg border border-[#E0E5DC] p-2.5">
                        <p className="font-semibold capitalize">{String(r.targetType)} report ({String(r.status)})</p>
                        <p className="text-[#4E5D53]">{String(r.reason)}</p>
                        {String(r.status) === 'open' && (
                          <div className="mt-2 flex gap-2">
                            <button type="button" onClick={async () => { await communityApi.moderateReport(String(r.id), { decision: 'dismiss' }); setMsg('Report dismissed.'); load(); }} className="rounded border border-[#E0E5DC] px-2 py-1">Dismiss</button>
                            <button type="button" onClick={async () => { await communityApi.moderateReport(String(r.id), { decision: 'remove_content' }); setMsg('Content removed.'); load(); }} className="rounded bg-[#9B2C2C] px-2 py-1 text-white">Remove</button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E0E5DC] pb-6">
        <div>
          <p className="text-xs font-medium text-[#795548]">Public Information Portal</p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-[#142119] sm:text-4xl">
            Government Information &amp; Coordination Portal
          </h1>
          <p className="mt-1.5 text-sm text-[#4E5D53]">
            Verified public agricultural advisories, approved participating offices, and coordination notices.
          </p>
        </div>
        <button type="button" onClick={() => onNavigate('/government/dashboard')} className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]">
          Open Coordination Dashboard
        </button>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#EAB308]/45 bg-[#FEFCE8] p-4 text-xs text-[#713F12]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {pub?.disclaimer ||
            'This is an AgriGo government-facing information and coordination portal. AgriGo does not claim official partnership, endorsement, or live integration with any government agency without documented authorization.'}
        </p>
      </div>

      {msg && <div className="rounded-lg border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">{msg}</div>}
      {err && <div className="rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">{err}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h2 className="text-lg font-semibold text-[#142119]">Verified Advisories &amp; Notices</h2>
          {(pub?.announcements?.length ?? 0) === 0 ? (
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-6 text-sm text-[#4E5D53]">
              No advisories published yet. Only approved offices and AgriGo administrators can publish verified notices.
            </div>
          ) : (
            (pub?.announcements ?? []).map((a) => (
              <article key={String(a.id)} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-medium text-[#14532D]">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified
                  </span>
                  <span className="text-[#4E5D53]">·</span>
                  <span className="font-medium text-[#142119]">{String(a.sourceName)}</span>
                  <span className="text-[#4E5D53]">· {String(a.municipality)}</span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-[#142119]">{String(a.title)}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5D53]">{String(a.body)}</p>
              </article>
            ))
          )}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!firebaseUser) {
              onNavigate('/login');
              return;
            }
            try {
              await communityApi.applyGovOffice(applyForm);
              setMsg('Government office account application submitted for administrative verification.');
            } catch (er) {
              setErr(er instanceof Error ? er.message : 'Application failed.');
            }
          }}
          className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-5 h-fit"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
            <Building className="h-4 w-4 text-[#14532D]" /> Apply for Verified Office Account
          </h2>
          <p className="text-xs text-[#4E5D53]">Accounts remain pending until verified by AgriGo administration.</p>
          <input required placeholder="Office name (e.g., MAO Boac)" value={applyForm.officeName} onChange={(e) => setApplyForm({ ...applyForm, officeName: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <select value={applyForm.officeType} onChange={(e) => setApplyForm({ ...applyForm, officeType: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              <option value="mao">Municipal Agriculture Office</option>
              <option value="pao">Provincial Agriculture Office</option>
              <option value="other_office">Other Office</option>
            </select>
            <select value={applyForm.municipality} onChange={(e) => setApplyForm({ ...applyForm, municipality: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              {MARINDUQUE_MUNICIPALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <select value={applyForm.province} onChange={(e) => setApplyForm({ ...applyForm, province: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
            {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <textarea required rows={3} placeholder="Authorization reference / verification details..." value={applyForm.authorizationNote} onChange={(e) => setApplyForm({ ...applyForm, authorizationNote: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#14532D] py-2 text-xs font-medium text-white hover:bg-[#0F3F22]">
            Submit Office Application
          </button>
        </form>
      </div>
    </div>
  );
};

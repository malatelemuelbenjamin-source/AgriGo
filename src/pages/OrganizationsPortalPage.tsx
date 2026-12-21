import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  HandHelping,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { communityApi } from '../lib/communityApi';
import { MARINDUQUE_MUNICIPALITIES, PROVINCES } from '../lib/constants';
import { EmptyState, Modal } from '../components/ui/Primitives';

type OrgTab = 'directory' | 'programs' | 'assistance';

export const OrganizationsPortalPage: React.FC<{
  selectedOrgId?: string | null;
  onNavigate: (path: string) => void;
}> = ({ selectedOrgId, onNavigate }) => {
  const { firebaseUser } = useAuth();
  const [tab, setTab] = useState<OrgTab>('directory');
  const [orgs, setOrgs] = useState<Record<string, unknown>[]>([]);
  const [programs, setPrograms] = useState<Record<string, unknown>[]>([]);
  const [assistance, setAssistance] = useState<Record<string, unknown>[]>([]);
  const [myApps, setMyApps] = useState<Record<string, unknown>[]>([]);
  const [detail, setDetail] = useState<{
    organization: Record<string, unknown>;
    canManage: boolean;
    myMembership: Record<string, unknown> | null;
    members: Record<string, unknown>[];
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [regModal, setRegModal] = useState(false);
  const [progModal, setProgModal] = useState(false);
  const [astModal, setAstModal] = useState<Record<string, unknown> | null>(null);
  const [astSummary, setAstSummary] = useState('');

  const [orgForm, setOrgForm] = useState({
    name: '', orgType: 'cooperative', municipality: 'Boac', province: 'Marinduque', description: '', contactEmail: '',
  });
  const [progForm, setProgForm] = useState({
    title: '', category: 'coconut_farming', description: '', municipality: 'Boac', province: 'Marinduque', scheduleDate: '', venue: '', capacity: 50,
  });

  const load = async () => {
    setErr(null);
    try {
      if (selectedOrgId) {
        setDetail(await communityApi.getOrgDetail(selectedOrgId));
        return;
      }
      if (tab === 'directory') {
        setOrgs((await communityApi.listOrgs()).organizations);
      } else if (tab === 'programs') {
        setPrograms((await communityApi.listPrograms()).programs);
      } else {
        setAssistance((await communityApi.listAssistance()).programs);
        if (firebaseUser) {
          setMyApps((await communityApi.listMyAssistanceApps()).applications);
        }
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load organizations.');
    }
  };

  useEffect(() => {
    load();
  }, [tab, selectedOrgId, firebaseUser]);

  const requireLogin = () => {
    if (!firebaseUser) {
      onNavigate('/login');
      return false;
    }
    return true;
  };

  if (selectedOrgId && detail) {
    const org = detail.organization;
    return (
      <div className="mx-auto max-w-[1000px] space-y-6 px-5 py-8 sm:px-6">
        <button type="button" onClick={() => onNavigate('/organizations')} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Organizations
        </button>
        {msg && <div className="rounded-lg border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2 text-sm text-[#14532D]">{msg}</div>}
        {err && <div className="rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-4 py-2 text-sm text-[#9B2C2C]">{err}</div>}
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs capitalize text-[#4E5D53]">{String(org.orgType).replace(/_/g, ' ')} · {String(org.municipality)}, {String(org.province || 'Marinduque')}</p>
              <h1 className="mt-1 text-2xl font-semibold text-[#142119]">{String(org.name)}</h1>
            </div>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${org.verificationStatus === 'verified' ? 'text-[#14532D]' : 'text-[#4E5D53]'}`}>
              <ShieldCheck className="h-3.5 w-3.5" />
              {org.verificationStatus === 'verified' ? 'Document-Verified' : String(org.verificationStatus || 'unverified').replace(/_/g, ' ')}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#4E5D53]">{String(org.description || 'Agricultural cooperative or organization profile.')}</p>
          <p className="mt-3 text-xs font-mono text-[#14532D]">{Number(org.memberCount || 0)} registered members</p>
          {!detail.myMembership && (
            <button
              type="button"
              onClick={async () => {
                if (!requireLogin()) return;
                await communityApi.applyMembership(selectedOrgId, { showInDirectory: true });
                setMsg('Membership application submitted for review.');
                load();
              }}
              className="mt-4 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
            >
              Apply for Membership
            </button>
          )}
          {detail.myMembership && (
            <p className="mt-4 text-xs font-medium text-[#14532D]">
              Your membership status: <span className="capitalize">{String(detail.myMembership.status)}</span>
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#142119]">Members Directory ({detail.members.length})</h2>
          {detail.members.length === 0 ? (
            <p className="mt-2 text-xs text-[#4E5D53]">Member directory is privacy-protected and visible to approved members and organization managers.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E0E5DC] text-xs">
              {detail.members.map((m) => (
                <li key={String(m.id)} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-[#142119]">{String(m.memberName)}</p>
                    <p className="capitalize text-[#4E5D53]">{String(m.role)} · {String(m.status)}</p>
                  </div>
                  {detail.canManage && String(m.status) === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await communityApi.reviewMembership(selectedOrgId, String(m.userId), { decision: 'approved' });
                          setMsg('Member approved.');
                          load();
                        }}
                        className="rounded bg-[#14532D] px-2.5 py-1 text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await communityApi.reviewMembership(selectedOrgId, String(m.userId), { decision: 'rejected' });
                          setMsg('Member rejected.');
                          load();
                        }}
                        className="rounded border border-[#9B2C2C] px-2.5 py-1 text-[#9B2C2C]"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E0E5DC] pb-6">
        <div>
          <p className="text-xs font-medium text-[#795548]">AgriGo Ecosystem</p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-[#142119] sm:text-4xl">
            Cooperatives, Organizations &amp; Programs
          </h1>
          <p className="mt-1.5 text-sm text-[#4E5D53]">
            Independent agricultural cooperatives, farmer groups, training programs, and assistance information.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onNavigate('/community')} className="rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#142119] hover:bg-[#F3F4EE]">
            Community Feed
          </button>
          <button type="button" onClick={() => onNavigate('/government')} className="rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]">
            Gov Portal
          </button>
          <button
            type="button"
            onClick={() => (requireLogin() && (tab === 'programs' ? setProgModal(true) : setRegModal(true)))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
          >
            <Plus className="h-3.5 w-3.5" />
            {tab === 'programs' ? 'Publish Program' : 'Register Org'}
          </button>
        </div>
      </div>

      {msg && <div className="rounded-lg border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">{msg}</div>}
      {err && <div className="rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">{err}</div>}

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E0E5DC] bg-[#F3F4EE]/80 p-1">
        {[
          { id: 'directory' as OrgTab, label: 'Cooperatives & Orgs', icon: Building2 },
          { id: 'programs' as OrgTab, label: 'Programs & Training', icon: BookOpen },
          { id: 'assistance' as OrgTab, label: 'Farmer Assistance', icon: HandHelping },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#4E5D53] hover:text-[#142119]'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'directory' && (
        orgs.length === 0 ? (
          <EmptyState title="No cooperatives registered yet" description="Organizations are never automatically labeled government-accredited; verification requires manual review." actionLabel="Register Organization" onAction={() => (requireLogin() && setRegModal(true))} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {orgs.map((o) => (
              <div key={String(o.id)} className="flex flex-col rounded-xl border border-[#E0E5DC] bg-white p-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="capitalize text-[#4E5D53]">{String(o.orgType).replace(/_/g, ' ')} · {String(o.municipality)}</span>
                  <span className="capitalize text-[#14532D]">{String(o.verificationStatus || 'unverified').replace(/_/g, ' ')}</span>
                </div>
                <h2 className="mt-2 text-base font-semibold text-[#142119]">{String(o.name)}</h2>
                <p className="mt-1 flex-1 text-xs text-[#4E5D53]">{String(o.description || 'Agricultural organization')}</p>
                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-mono text-[#4E5D53]"><Users className="h-3 w-3" /> {Number(o.memberCount || 0)}</span>
                  <button type="button" onClick={() => onNavigate(`/cooperatives/${String(o.id)}`)} className="font-medium text-[#14532D] hover:underline">
                    Open Profile
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'programs' && (
        programs.length === 0 ? (
          <EmptyState title="No programs published yet" description="Verified organizations and approved offices can publish agricultural training and seminar schedules." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {programs.map((p) => (
              <div key={String(p.id)} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <p className="text-xs font-medium text-[#14532D] capitalize">{String(p.category).replace(/_/g, ' ')} · {String(p.orgName)}</p>
                <h2 className="mt-1 text-lg font-semibold text-[#142119]">{String(p.title)}</h2>
                <p className="mt-1 text-xs text-[#4E5D53]">{String(p.description)}</p>
                <p className="mt-2 text-xs text-[#142119]">Date: {String(p.scheduleDate)} · {String(p.venue || 'Online')}</p>
                <p className="mt-1 text-xs font-mono text-[#4E5D53]">Seats: {Number(p.registeredCount || 0)} / {Number(p.capacity || 0)}</p>
                <button
                  type="button"
                  onClick={async () => {
                    if (!requireLogin()) return;
                    try {
                      await communityApi.registerProgram(String(p.id));
                      setMsg('Program registration confirmed.');
                      load();
                    } catch (e) {
                      setErr(e instanceof Error ? e.message : 'Could not register.');
                    }
                  }}
                  className="mt-4 w-full rounded-lg bg-[#14532D] py-2 text-xs font-medium text-white"
                >
                  Register for Program
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'assistance' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#EAB308]/40 bg-[#FEFCE8] p-4 text-xs text-[#713F12]">
            AgriGo does not promise government assistance, grants, subsidies, loans, or approval. Each program names its responsible organization, and applications remain strictly private.
          </div>
          {assistance.length === 0 ? (
            <EmptyState title="No assistance programs published yet" description="Only authorized organizations and approved offices publish assistance information here." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {assistance.map((a) => (
                <div key={String(a.id)} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs font-medium text-[#14532D]">Responsible Org: {String(a.orgName)}</p>
                  <h2 className="mt-1 text-lg font-semibold text-[#142119]">{String(a.title)}</h2>
                  <p className="mt-1 text-xs text-[#4E5D53]">{String(a.eligibility)}</p>
                  <button type="button" onClick={() => (requireLogin() && setAstModal(a))} className="mt-4 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white">
                    Apply
                  </button>
                </div>
              ))}
            </div>
          )}
          {myApps.length > 0 && (
            <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
              <h2 className="text-base font-semibold text-[#142119]">My Assistance Applications</h2>
              <ul className="mt-3 divide-y divide-[#E0E5DC] text-xs">
                {myApps.map((app) => (
                  <li key={String(app.id)} className="flex justify-between py-2.5">
                    <span><strong className="font-mono">{String(app.referenceCode)}</strong> — {String(app.programTitle)}</span>
                    <span className="capitalize text-[#14532D]">{String(app.status).replace(/_/g, ' ')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <Modal open={regModal} title="Register Cooperative or Organization" onClose={() => setRegModal(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await communityApi.registerOrg(orgForm);
              setRegModal(false);
              setMsg('Organization registered (unverified until document review).');
              load();
            } catch (er) {
              setErr(er instanceof Error ? er.message : 'Registration failed.');
            }
          }}
          className="space-y-3"
        >
          <input required placeholder="Organization name" value={orgForm.name} onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <select value={orgForm.orgType} onChange={(e) => setOrgForm({ ...orgForm, orgType: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              <option value="cooperative">Cooperative</option>
              <option value="association">Association</option>
              <option value="ngo">NGO</option>
              <option value="farmer_group">Farmer Group</option>
            </select>
            <select value={orgForm.municipality} onChange={(e) => setOrgForm({ ...orgForm, municipality: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              {MARINDUQUE_MUNICIPALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <select value={orgForm.province} onChange={(e) => setOrgForm({ ...orgForm, province: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
            {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <textarea rows={3} placeholder="Description" value={orgForm.description} onChange={(e) => setOrgForm({ ...orgForm, description: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#14532D] py-2 text-sm font-medium text-white">Register Organization</button>
        </form>
      </Modal>

      <Modal open={progModal} title="Publish Agricultural Program" onClose={() => setProgModal(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await communityApi.createProgram(progForm);
              setProgModal(false);
              setMsg('Training program published.');
              load();
            } catch (er) {
              setErr(er instanceof Error ? er.message : 'Could not publish program.');
            }
          }}
          className="space-y-3"
        >
          <input required placeholder="Program title" value={progForm.title} onChange={(e) => setProgForm({ ...progForm, title: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <input required type="date" value={progForm.scheduleDate} onChange={(e) => setProgForm({ ...progForm, scheduleDate: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <input required placeholder="Venue or Online" value={progForm.venue} onChange={(e) => setProgForm({ ...progForm, venue: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <textarea rows={3} placeholder="Program details" value={progForm.description} onChange={(e) => setProgForm({ ...progForm, description: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#14532D] py-2 text-sm font-medium text-white">Publish Program</button>
        </form>
      </Modal>

      <Modal open={Boolean(astModal)} title={`Apply: ${String(astModal?.title || '')}`} onClose={() => setAstModal(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!astModal) return;
            try {
              const r = await communityApi.submitAssistanceApp(String(astModal.id), { summary: astSummary });
              setAstModal(null);
              setAstSummary('');
              setMsg(`Application submitted (${r.referenceCode}). No guarantee of approval.`);
              load();
            } catch (er) {
              setErr(er instanceof Error ? er.message : 'Application failed.');
            }
          }}
          className="space-y-3"
        >
          <p className="text-xs text-[#4E5D53]">Responsible organization: <strong>{String(astModal?.orgName)}</strong></p>
          <textarea required rows={4} placeholder="Describe your farm need and eligibility summary..." value={astSummary} onChange={(e) => setAstSummary(e.target.value)} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#14532D] py-2 text-sm font-medium text-white">Submit Application</button>
        </form>
      </Modal>
    </div>
  );
};

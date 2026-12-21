import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  MessageSquareWarning,
  Settings2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  adminDeleteKnowledgeArticle,
  adminSaveKnowledgeArticle,
  fetchAdminAiOverview,
  updateAdminAiSettings,
} from '../lib/aiApi';
import type {
  AiConfig,
  AiFeedback,
  AiUsageLog,
  KnowledgeArticle,
  KnowledgeCategory,
  PreferredLanguage,
} from '../lib/types';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';

type Tab = 'overview' | 'knowledge' | 'usage' | 'feedback' | 'config';

const KB_CATEGORIES: KnowledgeCategory[] = [
  'coconut',
  'crops',
  'multi_cropping',
  'pest_disease',
  'soil_water',
  'business',
  'faq',
];

export const AdminAiPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { firebaseUser, isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [serviceStatus, setServiceStatus] = useState<{
    configured: boolean;
    enabled: boolean;
    model: string;
    allowedModels: string[];
    provider: string;
  } | null>(null);
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [usageSummary, setUsageSummary] = useState<{
    totalConversations: number;
    recentRequests: number;
    okCount: number;
    errorCount: number;
    rateLimitedCount: number;
    averageLatencyMs: number | null;
    byMode: Record<string, number>;
  } | null>(null);
  const [recentLogs, setRecentLogs] = useState<AiUsageLog[]>([]);
  const [errorLogs, setErrorLogs] = useState<AiUsageLog[]>([]);
  const [feedback, setFeedback] = useState<AiFeedback[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeArticle[]>([]);

  // KB editor
  const [editingId, setEditingId] = useState<string | undefined>();
  const [kbTitle, setKbTitle] = useState('');
  const [kbCategory, setKbCategory] = useState<KnowledgeCategory>('coconut');
  const [kbLang, setKbLang] = useState<PreferredLanguage>('fil');
  const [kbSummary, setKbSummary] = useState('');
  const [kbContent, setKbContent] = useState('');
  const [kbTags, setKbTags] = useState('');
  const [kbSource, setKbSource] = useState('');
  const [kbStatus, setKbStatus] = useState<'draft' | 'published'>('draft');

  const loadOverview = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminAiOverview();
      setServiceStatus(data.serviceStatus);
      setConfig(data.config);
      setUsageSummary(data.usageSummary);
      setRecentLogs(data.recentLogs || []);
      setErrorLogs(data.errorLogs || []);
      setFeedback(data.feedback || []);
      setKnowledge(data.knowledge || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load AI admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [isAdmin, firebaseUser?.uid]);

  if (!firebaseUser || !isAdmin) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="Administrator access required"
          description="AI configuration, knowledge base approval, usage monitoring, and feedback reports are restricted to verified AgriGo administrators."
          actionLabel="Back to Home"
          onAction={() => onNavigate('/')}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12">
        <LoadingState label="Loading AI Management Console..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1000px] px-5 py-12">
        <ErrorState message={error} onRetry={loadOverview} />
      </div>
    );
  }

  const resetKbForm = () => {
    setEditingId(undefined);
    setKbTitle('');
    setKbCategory('coconut');
    setKbLang('fil');
    setKbSummary('');
    setKbContent('');
    setKbTags('');
    setKbSource('');
    setKbStatus('draft');
  };

  const handleSaveKb = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      await adminSaveKnowledgeArticle(
        {
          title: kbTitle.trim(),
          category: kbCategory,
          language: kbLang,
          summary: kbSummary.trim(),
          content: kbContent.trim(),
          tags: kbTags.split(',').map((s) => s.trim()).filter(Boolean),
          source: kbSource.trim(),
          status: kbStatus,
        },
        editingId
      );
      setMsg(editingId ? 'Knowledge article updated.' : 'Knowledge article saved.');
      resetKbForm();
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save article.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      await updateAdminAiSettings({
        enabled: config.enabled,
        model: config.model,
        allowImageInput: config.allowImageInput,
        maxRequestsPerMinute: Number(config.maxRequestsPerMinute),
        maxDailyRequestsPerUser: Number(config.maxDailyRequestsPerUser),
      });
      setMsg('AI model and rate-limit settings updated.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update AI configuration.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1220px] space-y-6 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E5DC] pb-5">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard/ai-assistant')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to AI Assistant
          </button>
          <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight text-[#142119]">
            <ShieldCheck className="h-7 w-7 text-[#14532D]" />
            Admin AI Management
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Monitor Google Gemini status, manage the agricultural knowledge base, review feedback,
            and configure rate limits and model selection.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-xs font-medium text-[#142119]"
        >
          Refresh
        </button>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-3 text-sm text-[#14532D]">
          {msg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E0E5DC] pb-3">
        {[
          { id: 'overview' as Tab, label: 'Status & Metrics', icon: Activity },
          { id: 'knowledge' as Tab, label: `Knowledge Base (${knowledge.length})`, icon: BookOpen },
          { id: 'usage' as Tab, label: `Usage & Errors (${recentLogs.length})`, icon: Activity },
          { id: 'feedback' as Tab, label: `Feedback (${feedback.length})`, icon: MessageSquareWarning },
          { id: 'config' as Tab, label: 'Model & Limits', icon: Settings2 },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium ${
              tab === t.id
                ? 'bg-[#14532D] text-white'
                : 'border border-[#E0E5DC] bg-white text-[#4E5D53]'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && usageSummary && serviceStatus && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">Provider Key</p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#14532D]">
                {serviceStatus.configured ? 'Configured' : 'Missing'}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">Active Model</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#142119]">
                {serviceStatus.model}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">Conversations</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {usageSummary.totalConversations}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">OK / Errors / 429</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {usageSummary.okCount} / {usageSummary.errorCount} / {usageSummary.rateLimitedCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">Avg Latency</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {usageSummary.averageLatencyMs != null ? `${usageSummary.averageLatencyMs}ms` : '—'}
              </p>
            </div>
          </div>
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5 text-xs text-[#4E5D53]">
            <p className="font-semibold text-[#142119]">Requests by Mode</p>
            <div className="mt-2 flex flex-wrap gap-4 font-mono tabular-nums">
              {Object.entries(usageSummary.byMode).length === 0
                ? 'No logged requests yet.'
                : Object.entries(usageSummary.byMode).map(([k, v]) => (
                    <span key={k}>
                      {k}: <strong className="text-[#14532D]">{v}</strong>
                    </span>
                  ))}
            </div>
          </div>
        </div>
      )}

      {/* KNOWLEDGE BASE */}
      {tab === 'knowledge' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveKb} className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-white p-6 text-xs lg:col-span-5">
            <h2 className="text-base font-semibold text-[#142119]">
              {editingId ? 'Edit Knowledge Article' : 'Add Knowledge Article'}
            </h2>
            <input type="text" required value={kbTitle} onChange={(e) => setKbTitle(e.target.value)} placeholder="Article title *" className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={kbCategory} onChange={(e) => setKbCategory(e.target.value as KnowledgeCategory)} className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                {KB_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
              </select>
              <select value={kbLang} onChange={(e) => setKbLang(e.target.value as PreferredLanguage)} className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                <option value="fil">Filipino</option>
                <option value="en">English</option>
              </select>
            </div>
            <input type="text" required value={kbSource} onChange={(e) => setKbSource(e.target.value)} placeholder="Source attribution (e.g. DA-PCA Guide) *" className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
            <input type="text" value={kbTags} onChange={(e) => setKbTags(e.target.value)} placeholder="Tags (comma-separated)" className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
            <input type="text" value={kbSummary} onChange={(e) => setKbSummary(e.target.value)} placeholder="Short summary" className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
            <textarea rows={5} required value={kbContent} onChange={(e) => setKbContent(e.target.value)} placeholder="Verified agricultural reference content *" className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
            <div className="flex items-center gap-3">
              <select value={kbStatus} onChange={(e) => setKbStatus(e.target.value as 'draft' | 'published')} className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                <option value="draft">Draft</option>
                <option value="published">Published (Approved)</option>
              </select>
              <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-[#14532D] py-2 text-sm font-medium text-white disabled:opacity-50">
                {editingId ? 'Update' : 'Save'}
              </button>
              {editingId && (
                <button type="button" onClick={resetKbForm} className="rounded-lg border border-[#E0E5DC] px-3 py-2">
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-7">
            <h2 className="text-base font-semibold text-[#142119]">Articles ({knowledge.length})</h2>
            {knowledge.length === 0 ? (
              <p className="text-xs text-[#4E5D53]">No knowledge base articles created yet.</p>
            ) : (
              <ul className="divide-y divide-[#E0E5DC] text-xs">
                {knowledge.map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <p className="font-semibold text-[#142119]">
                        {a.title}{' '}
                        <span className="font-mono text-[10px] uppercase text-[#14532D]">
                          [{a.status} · {a.language}]
                        </span>
                      </p>
                      <p className="text-[#4E5D53]">{a.category.replace(/_/g, ' ')} · Source: {a.source}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(a.id);
                          setKbTitle(a.title);
                          setKbCategory(a.category);
                          setKbLang(a.language);
                          setKbSummary(a.summary || '');
                          setKbContent(a.content);
                          setKbTags((a.tags || []).join(', '));
                          setKbSource(a.source);
                          setKbStatus(a.status);
                        }}
                        className="rounded border border-[#14532D]/30 px-2.5 py-1 text-[#14532D]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminDeleteKnowledgeArticle(a.id);
                          await loadOverview();
                        }}
                        className="rounded border border-[#9B2C2C]/30 p-1 text-[#9B2C2C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* USAGE & ERRORS */}
      {tab === 'usage' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#142119]">Recent Usage Logs</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E0E5DC] text-[#4E5D53]">
                  <tr>
                    <th className="py-2 pr-2">Mode</th>
                    <th className="py-2 pr-2">Model</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2 text-right">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E5DC]">
                  {recentLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-2 font-mono">{l.mode}</td>
                      <td className="py-2 pr-2 font-mono">{l.model}</td>
                      <td className="py-2 pr-2 font-mono">{l.status}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{l.latencyMs ?? 0}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#142119]">Error Monitoring ({errorLogs.length})</h2>
            {errorLogs.length === 0 ? (
              <p className="text-xs text-[#4E5D53]">No AI errors logged.</p>
            ) : (
              <ul className="divide-y divide-[#E0E5DC] text-xs">
                {errorLogs.map((e) => (
                  <li key={e.id} className="py-2.5">
                    <p className="font-mono font-semibold text-[#9B2C2C]">{e.errorCode || e.status}</p>
                    <p className="text-[#4E5D53]">{e.errorMessage || '—'}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* FEEDBACK */}
      {tab === 'feedback' && (
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#142119]">User Feedback Reports</h2>
          {feedback.length === 0 ? (
            <p className="text-xs text-[#4E5D53]">No user feedback submitted yet.</p>
          ) : (
            <ul className="divide-y divide-[#E0E5DC] text-xs">
              {feedback.map((f) => (
                <li key={f.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-mono font-semibold capitalize text-[#14532D]">{f.rating.replace(/_/g, ' ')}</p>
                    {f.comment && <p className="text-[#4E5D53]">{f.comment}</p>}
                  </div>
                  <span className="font-mono text-[11px] text-[#4E5D53]">{f.messageId}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* CONFIG */}
      {tab === 'config' && config && serviceStatus && (
        <form onSubmit={handleSaveConfig} className="max-w-xl space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 text-xs">
          <h2 className="text-base font-semibold text-[#142119]">Model &amp; Rate-Limit Configuration</h2>
          <p className="text-[#4E5D53]">
            The server secret <code className="font-mono">GEMINI_API_KEY</code> is managed externally in Settings &gt; Secrets and is never displayed or entered here.
          </p>
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={config.enabled} onChange={(e) => setConfig({ ...config, enabled: e.target.checked })} />
            AI Assistant Enabled
          </label>
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={config.allowImageInput} onChange={(e) => setConfig({ ...config, allowImageInput: e.target.checked })} />
            Allow Crop Image Input
          </label>
          <label className="block">
            <span className="font-medium">Gemini Model</span>
            <select value={config.model} onChange={(e) => setConfig({ ...config, model: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm font-mono">
              {serviceStatus.allowedModels.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-medium">Max requests / minute / user</span>
              <input type="number" min={1} max={120} value={config.maxRequestsPerMinute} onChange={(e) => setConfig({ ...config, maxRequestsPerMinute: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums" />
            </label>
            <label className="block">
              <span className="font-medium">Max requests / day / user</span>
              <input type="number" min={1} max={1000} value={config.maxDailyRequestsPerUser} onChange={(e) => setConfig({ ...config, maxDailyRequestsPerUser: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums" />
            </label>
          </div>
          <button type="submit" disabled={busy} className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">
            Save AI Configuration
          </button>
        </form>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bug,
  Camera,
  CloudSun,
  Layers,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sprout,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Trees,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatPHP, MARINDUQUE_MUNICIPALITIES } from '../lib/constants';
import { compressImageFile } from '../lib/media';
import {
  deleteAiConversation,
  fetchAiConversations,
  fetchAiStatus,
  fetchConversationDetail,
  fetchExternalIntelligence,
  fetchFarmIntelligence,
  fetchKnowledgeBase,
  sendAiChatTurn,
  submitMessageFeedback,
  type AiStatusResponse,
  type ExternalIntelligenceStatus,
  type FarmIntelligenceSummary,
} from '../lib/aiApi';
import type {
  AiAssistantMode,
  AiConversation,
  AiMessage,
  KnowledgeArticle,
  PreferredLanguage,
} from '../lib/types';
import { Modal } from './ui/Primitives';
import { EmptyState } from './shared/States';

type PanelTab =
  | 'chat'
  | 'crop_rec'
  | 'multi_crop'
  | 'coconut'
  | 'pest_photo'
  | 'farm_data'
  | 'weather_market'
  | 'knowledge';

const SUGGESTED_FIL = [
  'Ano ang magandang pananim sa aking lupa?',
  'Paano magsimula ng multi-cropping?',
  'Paano mapangalagaan ang puno ng niyog?',
  'Ano ang posibleng dahilan ng paninilaw ng dahon?',
  'Paano ko makukuwenta ang kita ng aking sakahan?',
];

const SUGGESTED_EN = [
  'What crops grow well in my soil and municipality?',
  'How do I start multi-cropping between coconut trees?',
  'How can I properly maintain mature coconut trees?',
  'What are possible causes of yellowing leaves?',
  'How do I calculate net income for my farm?',
];

const COCONUT_TOPICS = {
  fil: [
    'Tamang pagpapanatili at paglilinis ng niyugan',
    'Intercropping ng kamote, saging, at gulay sa ilalim ng niyog',
    'Pamamahala ng tubig at kalusugan ng lupa sa niyugan',
    'Mga karaniwang peste at sakit ng niyog (IPM na gabay)',
  ],
  en: [
    'Coconut farm maintenance and sanitation practices',
    'Coconut-based intercropping with root crops, banana, and vegetables',
    'Soil health and moisture management for coconut farms',
    'Harvest planning and common coconut pest/disease awareness',
  ],
};

function normalizeMsg(m: AiMessage): AiMessage {
  return {
    ...m,
    citations: Array.isArray(m.citations) ? m.citations : [],
  };
}

export const AssistantView: React.FC<{
  onSignIn?: () => void;
  onNavigate?: (path: string) => void;
}> = ({ onSignIn, onNavigate }) => {
  const { firebaseUser, publicProfile, isAdmin } = useAuth();
  const [tab, setTab] = useState<PanelTab>('chat');
  const [language, setLanguage] = useState<PreferredLanguage>('fil');
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [extIntel, setExtIntel] = useState<ExternalIntelligenceStatus | null>(null);
  const [farmSummary, setFarmSummary] = useState<FarmIntelligenceSummary | null>(null);
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);

  // Conversations & chat state
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | undefined>();
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [lastFailedPayload, setLastFailedPayload] = useState<Parameters<typeof sendAiChatTurn>[0] | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AiConversation | null>(null);
  const [feedbackSent, setFeedbackSent] = useState<Record<string, 'helpful' | 'not_helpful'>>({});
  const [notice, setNotice] = useState<string | null>(null);

  // Specialized result state
  const [specialResult, setSpecialResult] = useState<{
    reply: string;
    disclaimer?: string;
    citations?: { id: string; title: string; source: string }[];
    model?: string;
  } | null>(null);

  // Crop Recommendation form
  const [crMuni, setCrMuni] = useState(publicProfile?.municipality || 'Boac');
  const [crArea, setCrArea] = useState('');
  const [crSoil, setCrSoil] = useState('');
  const [crWater, setCrWater] = useState('Rainfed');
  const [crExisting, setCrExisting] = useState('');
  const [crCapital, setCrCapital] = useState('');
  const [crExp, setCrExp] = useState('Beginner');
  const [crHarvest, setCrHarvest] = useState('');

  // Multi-cropping form
  const [mcGoal, setMcGoal] = useState('');

  // Coconut Q&A
  const [cocoPrompt, setCocoPrompt] = useState('');

  // Pest & Disease + Image Analysis
  const [pdSymptoms, setPdSymptoms] = useState('');
  const [pdPart, setPdPart] = useState('Leaves');
  const [pdDuration, setPdDuration] = useState('');
  const [pdCount, setPdCount] = useState('');
  const [pdEnv, setPdEnv] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');

  useEffect(() => {
    fetchAiStatus().then(setStatus).catch(() => null);
    fetchExternalIntelligence().then(setExtIntel).catch(() => null);
    fetchKnowledgeBase().then((r) => setArticles(r.articles || [])).catch(() => null);
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    fetchAiConversations()
      .then((r) => setConversations(r.conversations || []))
      .catch(() => null);
    fetchFarmIntelligence()
      .then(setFarmSummary)
      .catch(() => null);
  }, [firebaseUser?.uid]);

  if (!firebaseUser) {
    return (
      <EmptyState
        title="Sign in to use the AgriGo AI Assistant"
        description="Conversations, crop recommendations, photo checks, and personalized farm insights are private to your authenticated AgriGo account."
        actionLabel="Sign in"
        onAction={onSignIn || (() => onNavigate?.('/login'))}
      />
    );
  }

  const refreshConversations = async () => {
    const r = await fetchAiConversations();
    setConversations(r.conversations || []);
  };

  const openConversation = async (conv: AiConversation) => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const detail = await fetchConversationDetail(conv.id);
      setActiveConvId(conv.id);
      setMessages((detail.messages || []).map(normalizeMsg));
      setTab('chat');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load conversation.');
    } finally {
      setLoading(false);
    }
  };

  const startNewConversation = () => {
    setActiveConvId(undefined);
    setMessages([]);
    setError(null);
    setErrorCode(null);
    setNotice(null);
    setLastFailedPayload(null);
    setTab('chat');
  };

  const executeAiCall = async (
    payload: Parameters<typeof sendAiChatTurn>[0],
    options?: { appendToChat?: boolean }
  ) => {
    setLoading(true);
    setError(null);
    setErrorCode(null);
    setNotice(null);
    setLastFailedPayload(payload);

    if (options?.appendToChat) {
      setMessages((prev) => [
        ...prev,
        {
          id: `tmp_u_${Date.now()}`,
          conversationId: activeConvId || '',
          ownerId: firebaseUser.uid,
          role: 'user',
          text: payload.prompt,
          mode: payload.mode,
          language: payload.language,
          createdAt: new Date().toISOString(),
        },
      ]);
    } else {
      setSpecialResult(null);
    }

    try {
      const res = await sendAiChatTurn(payload);
      setLastFailedPayload(null);
      setActiveConvId(res.conversationId);
      if (options?.appendToChat) {
        setMessages((prev) => [
          ...prev,
          {
            id: res.messageId,
            conversationId: res.conversationId,
            ownerId: firebaseUser.uid,
            role: 'assistant',
            text: res.reply,
            mode: res.mode,
            language: res.language,
            disclaimer: res.disclaimer,
            citations: res.citations,
            model: res.model,
            createdAt: new Date().toISOString(),
          },
        ]);
      } else {
        setSpecialResult({
          reply: res.reply,
          disclaimer: res.disclaimer,
          citations: res.citations,
          model: res.model,
        });
      }
      await refreshConversations();
    } catch (err) {
      const e = err as Error & { status?: number; code?: string };
      setError(e.message || 'Unable to reach AI assistant.');
      setErrorCode(e.code || (e.status === 429 ? 'RATE_LIMITED' : null));
    } finally {
      setLoading(false);
    }
  };

  const handleChatSend = (override?: string) => {
    const text = (override ?? prompt).trim();
    if (!text) return;
    if (!override) setPrompt('');
    const ctx = publicProfile
      ? `Location: ${publicProfile.municipality || 'Marinduque'}, Marinduque. Crops: ${(publicProfile.primaryCrops || []).join(', ') || 'Not specified'}.`
      : 'Location: Marinduque, Philippines.';
    executeAiCall(
      { conversationId: activeConvId, mode: 'chat', language, prompt: text, context: ctx },
      { appendToChat: true }
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAiConversation(deleteTarget.id);
      if (activeConvId === deleteTarget.id) {
        setActiveConvId(undefined);
        setMessages([]);
      }
      setDeleteTarget(null);
      setNotice('Conversation deleted.');
      await refreshConversations();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to delete conversation.');
    }
  };

  const handleFeedback = async (msgId: string, convId: string, rating: 'helpful' | 'not_helpful') => {
    try {
      await submitMessageFeedback({ conversationId: convId, messageId: msgId, rating });
      setFeedbackSent((prev) => ({ ...prev, [msgId]: rating }));
      setNotice(language === 'fil' ? 'Salamat sa iyong feedback!' : 'Feedback saved. Thank you!');
    } catch {
      // keep silent
    }
  };

  const handlePhotoFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Unsupported file type. Upload JPEG, PNG, or WebP only.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image is larger than 10MB. Choose a smaller photo.');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 960, 0.8);
      setPhotoPreview(compressed.dataUrl);
      setPhotoMime(compressed.mimeType);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to process image.');
    }
  };

  const navItems: { id: PanelTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'chat', label: 'AI Chat', icon: MessageSquare },
    { id: 'crop_rec', label: 'Crop Advice', icon: Sprout },
    { id: 'multi_crop', label: 'Multi-Cropping', icon: Layers },
    { id: 'coconut', label: 'Coconut AI', icon: Trees },
    { id: 'pest_photo', label: 'Pest & Photo', icon: Bug },
    { id: 'farm_data', label: 'Farm Insights', icon: BarChart3 },
    { id: 'weather_market', label: 'Weather & Market', icon: CloudSun },
    { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  ];

  const samples = language === 'fil' ? SUGGESTED_FIL : SUGGESTED_EN;
  const providerUnavailable = status !== null && (!status.configured || !status.enabled);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            AgriGo AI Agricultural Assistant
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Powered by Google Gemini ({status?.model || 'gemini-helium'}). Educational guidance grounded in approved AgriGo references and your private farm records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[#E0E5DC] bg-white p-1">
            <button
              type="button"
              onClick={() => setLanguage('fil')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                language === 'fil' ? 'bg-[#14532D] text-white' : 'text-[#4E5D53]'
              }`}
            >
              Filipino
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                language === 'en' ? 'bg-[#14532D] text-white' : 'text-[#4E5D53]'
              }`}
            >
              English
            </button>
          </div>
          {isAdmin && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/admin/ai')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#14532D]/30 bg-[#ECFDF3] px-3.5 py-2 text-xs font-medium text-[#14532D]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin AI Manager
            </button>
          )}
        </div>
      </div>

      {/* Honest Provider Status Banner */}
      {providerUnavailable && (
        <div className="rounded-xl border border-[#EAB308]/60 bg-[#FEFCE8] px-4 py-3 text-xs text-[#713F12]">
          <p className="flex items-center gap-2 font-semibold text-[#422006]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#9A3412]" />
            {!status?.configured
              ? 'AI Provider Not Configured — GEMINI_API_KEY is missing on the server.'
              : 'AI Assistant is temporarily paused by an administrator.'}
          </p>
          <p className="mt-1">
            AgriGo never simulates or fakes AI replies. Configure <code className="font-mono">GEMINI_API_KEY</code> in Settings &gt; Secrets to enable live Gemini responses.
          </p>
        </div>
      )}

      {/* Safety Notice */}
      <div className="rounded-xl border border-[#EAB308]/40 bg-[#FEFCE8]/70 px-4 py-2.5 text-xs text-[#713F12]">
        {language === 'fil'
          ? 'Paalala sa Kaligtasan: Ang mga sagot ay gabay at tantiyang pang-edukasyon lamang — hindi kumpirmadong diagnosis, garantiya ng kita, o reseta ng delikadong kemikal. Kumunsulta sa agricultural technician o MAO para sa malubhang problema sa pananim.'
          : 'Safety Notice: Responses are educational estimates only — not guaranteed yields, live market/weather feeds, confirmed disease diagnoses, or unsafe pesticide instructions. Consult your Municipal Agriculture Office (MAO) for severe crop issues.'}
      </div>

      {/* Quick Action Cards / Tabs */}
      <div className="flex flex-wrap gap-2">
        {navItems.map((it) => {
          const active = tab === it.id;
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => {
                setTab(it.id);
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#14532D] text-white'
                  : 'border border-[#E0E5DC] bg-white text-[#4E5D53] hover:text-[#142119]'
              }`}
            >
              <it.icon className="h-3.5 w-3.5" />
              {it.label}
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="rounded-xl border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2.5 text-xs text-[#14532D]">
          {notice}
        </div>
      )}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-3 text-xs text-[#9B2C2C]">
          <div>
            <p className="font-semibold">
              {errorCode === 'RATE_LIMITED' || errorCode === 'PROVIDER_QUOTA_EXCEEDED'
                ? 'Rate / Quota Limit Reached'
                : 'AI Request Failed'}
            </p>
            <p className="mt-0.5">{error}</p>
          </div>
          {lastFailedPayload && (
            <button
              type="button"
              onClick={() => executeAiCall(lastFailedPayload, { appendToChat: tab === 'chat' })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#9B2C2C]/40 bg-white px-3 py-1.5 font-medium text-[#9B2C2C]"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* TAB 1: CONVERSATIONAL AI CHAT */}
      {tab === 'chat' && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Conversation History Sidebar */}
          <aside className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-white p-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#142119]">
                {language === 'fil' ? 'Mga Usapan' : 'Conversations'}
              </h2>
              <button
                type="button"
                onClick={startNewConversation}
                className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-2.5 py-1.5 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                New
              </button>
            </div>
            {conversations.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#4E5D53]">
                {language === 'fil'
                  ? 'Wala pang naka-save na usapan.'
                  : 'No saved conversations yet.'}
              </p>
            ) : (
              <ul className="max-h-[430px] space-y-1.5 overflow-y-auto pr-1">
                {conversations.map((c) => (
                  <li
                    key={c.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                      activeConvId === c.id
                        ? 'border-[#14532D] bg-[#ECFDF3]'
                        : 'border-[#E0E5DC] bg-[#FAFAF5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openConversation(c)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate font-semibold text-[#142119]">{c.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[#4E5D53]">
                        {c.mode.replace(/_/g, ' ')} · {c.messageCount} msgs
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${c.title}`}
                      onClick={() => setDeleteTarget(c)}
                      className="rounded p-1 text-[#4E5D53] hover:bg-white hover:text-[#9B2C2C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          {/* Chat Thread */}
          <section className="flex flex-col rounded-2xl border border-[#E0E5DC] bg-white p-5 lg:col-span-8">
            {messages.length === 0 ? (
              <div className="flex-1 space-y-4 py-4">
                <p className="text-sm font-semibold text-[#142119]">
                  {language === 'fil' ? 'Mga iminungkahing tanong:' : 'Suggested agricultural questions:'}
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {samples.map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={loading}
                      onClick={() => handleChatSend(s)}
                      className="agrigo-card-lift rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-3.5 text-left text-xs leading-relaxed text-[#142119] hover:border-[#14532D] hover:bg-white"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="max-h-[460px] flex-1 space-y-4 overflow-y-auto pr-1">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`agrigo-enter rounded-xl p-4 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-[#14532D] text-white shadow-xs'
                        : 'max-w-[94%] border border-[#E0E5DC] bg-[#FAFAF5] text-[#142119]'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.text}</div>
                    {m.role === 'assistant' && m.citations && m.citations.length > 0 && (
                      <details className="mt-3 border-t border-[#E0E5DC] pt-2 text-[11px] text-[#4E5D53] group">
                        <summary className="cursor-pointer select-none font-semibold text-[#14532D] hover:underline">
                          References ({m.citations.length})
                        </summary>
                        <ul className="mt-2 space-y-1 pl-3 list-disc">
                          {m.citations.map((ct) => (
                            <li key={ct.id || ct.title}>
                              <span className="font-medium text-[#142119]">{ct.title}</span>
                              {ct.source ? ` (${ct.source})` : ''}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {m.role === 'assistant' && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E0E5DC] pt-2 text-[11px] text-[#4E5D53]">
                        <span>{m.disclaimer}</span>
                        {activeConvId && !m.id.startsWith('tmp_') && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Helpful"
                              onClick={() => handleFeedback(m.id, activeConvId, 'helpful')}
                              className={`rounded p-1 transition-all hover:bg-white active:scale-90 ${
                                feedbackSent[m.id] === 'helpful' ? 'text-[#14532D]' : ''
                              }`}
                            >
                              <ThumbsUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Not helpful"
                              onClick={() => handleFeedback(m.id, activeConvId, 'not_helpful')}
                              className={`rounded p-1 transition-all hover:bg-white active:scale-90 ${
                                feedbackSent[m.id] === 'not_helpful' ? 'text-[#9B2C2C]' : ''
                              }`}
                            >
                              <ThumbsDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {loading && (
                  <div className="agrigo-enter inline-flex items-center gap-2.5 rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] px-4 py-3 text-xs text-[#4E5D53]" role="status" aria-live="polite">
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span className="agrigo-typing-dot h-1.5 w-1.5 rounded-full bg-[#14532D]" style={{ animationDelay: '0ms' }} />
                      <span className="agrigo-typing-dot h-1.5 w-1.5 rounded-full bg-[#22C55E]" style={{ animationDelay: '160ms' }} />
                      <span className="agrigo-typing-dot h-1.5 w-1.5 rounded-full bg-[#EAB308]" style={{ animationDelay: '320ms' }} />
                    </span>
                    <span>
                      {language === 'fil' ? 'Kumukuha ng gabay mula sa Gemini...' : 'Generating guidance from Gemini...'}
                    </span>
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleChatSend();
              }}
              className="mt-4 flex gap-2 border-t border-[#E0E5DC] pt-4"
            >
              <input
                type="text"
                maxLength={2000}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  language === 'fil'
                    ? 'Magtanong tungkol sa pananim, niyog, lupa, o kita...'
                    : 'Ask about crops, coconut care, soil, pests, or farm budgeting...'
                }
                className="flex-1 rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={loading || !prompt.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {language === 'fil' ? 'Ipadala' : 'Send'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: CROP RECOMMENDATION */}
      {tab === 'crop_rec' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const structuredPrompt = `Provide crop recommendation estimates (NOT guarantees) for this Marinduque farm:\n- Municipality: ${crMuni}\n- Farm area: ${crArea || 'Not specified'}\n- Soil type: ${crSoil || 'Unknown'}\n- Water availability: ${crWater}\n- Existing crops: ${crExisting || 'None specified'}\n- Available capital: ${crCapital || 'Not specified'}\n- Farming experience: ${crExp}\n- Preferred harvest period: ${crHarvest || 'Flexible'}\nInclude: possible crop recommendations, suitability considerations, planting guidance, estimated growing periods, resource needs, risks/limitations, and diversification options.`;
              executeAiCall({ mode: 'crop_recommendation', language, prompt: structuredPrompt });
            }}
            className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-white p-6 text-xs lg:col-span-5"
          >
            <h2 className="text-base font-semibold text-[#142119]">Crop Recommendation Inputs</h2>
            <p className="text-[#4E5D53]">All recommendations are educational estimates, not guarantees.</p>
            <label className="block">
              <span className="font-medium">Municipality</span>
              <select value={crMuni} onChange={(e) => setCrMuni(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                {MARINDUQUE_MUNICIPALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium">Farm area</span>
                <input type="text" value={crArea} onChange={(e) => setCrArea(e.target.value)} placeholder="e.g. 0.5 ha / 500 sqm" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="font-medium">Soil type (if known)</span>
                <input type="text" value={crSoil} onChange={(e) => setCrSoil(e.target.value)} placeholder="e.g. Loam, clay" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium">Water availability</span>
                <select value={crWater} onChange={(e) => setCrWater(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                  <option value="Rainfed">Rainfed</option>
                  <option value="Partial irrigation">Partial irrigation</option>
                  <option value="Year-round irrigation">Year-round irrigation</option>
                </select>
              </label>
              <label className="block">
                <span className="font-medium">Experience</span>
                <select value={crExp} onChange={(e) => setCrExp(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Experienced">Experienced</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="font-medium">Existing crops</span>
              <input type="text" value={crExisting} onChange={(e) => setCrExisting(e.target.value)} placeholder="e.g. Coconut, banana" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium">Available capital (₱)</span>
                <input type="text" value={crCapital} onChange={(e) => setCrCapital(e.target.value)} placeholder="e.g. 5,000" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="font-medium">Preferred harvest</span>
                <input type="text" value={crHarvest} onChange={(e) => setCrHarvest(e.target.value)} placeholder="e.g. 3-4 months" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
              </label>
            </div>
            <button type="submit" disabled={loading} className="w-full rounded-lg bg-[#14532D] py-2.5 text-sm font-medium text-white disabled:opacity-50">
              {loading ? 'Generating estimates...' : 'Get Crop Recommendations'}
            </button>
          </form>
          <ResultCard result={specialResult} loading={loading} emptyText="Fill in your farm conditions to receive educational crop recommendations and diversification estimates." />
        </div>
      )}

      {/* TAB 3: MULTI-CROPPING AI */}
      {tab === 'multi_crop' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 text-xs lg:col-span-5">
            <h2 className="text-base font-semibold text-[#142119]">Multi-Cropping Planner AI</h2>
            <p className="text-[#4E5D53]">
              Reads your saved Phase 5 crop plans securely ({farmSummary?.activePlans ?? 0} active plan(s)). AI never overwrites or modifies your farm plans automatically.
            </p>
            {farmSummary && farmSummary.plansPreview.length > 0 && (
              <ul className="space-y-1.5 rounded-xl bg-[#FAFAF5] p-3">
                {farmSummary.plansPreview.slice(0, 5).map((p, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span className="font-medium text-[#142119]">{p.crop} ({p.plotName})</span>
                    <span className="text-[#4E5D53]">{p.intercrop || p.status}</span>
                  </li>
                ))}
              </ul>
            )}
            <textarea
              rows={3}
              value={mcGoal}
              onChange={(e) => setMcGoal(e.target.value)}
              placeholder="Optional goal (e.g. maximize shade space under mature coconut trees, add short-term cash crops)..."
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                executeAiCall({
                  mode: 'multi_cropping',
                  language,
                  prompt:
                    mcGoal.trim() ||
                    'Suggest compatible intercrops, coconut-based intercropping ideas, crop rotation guidance, land allocation estimates, and planting schedules based on my saved farm plans.',
                })
              }
              className="w-full rounded-lg bg-[#14532D] py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {loading ? 'Analyzing plans...' : 'Generate Multi-Cropping Ideas'}
            </button>
          </div>
          <ResultCard result={specialResult} loading={loading} emptyText="Generate coconut-based intercropping, rotation, and diversification suggestions grounded in your saved Phase 5 plans." />
        </div>
      )}

      {/* TAB 4: COCONUT FARMING AI */}
      {tab === 'coconut' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 text-xs lg:col-span-5">
            <h2 className="text-base font-semibold text-[#142119]">Coconut Farming AI</h2>
            <p className="text-[#4E5D53]">Prioritizes published AgriGo coconut knowledge base guides when available.</p>
            <div className="space-y-2">
              {COCONUT_TOPICS[language].map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={loading}
                  onClick={() => executeAiCall({ mode: 'coconut', language, prompt: t })}
                  className="w-full rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-3 text-left text-[#142119] hover:border-[#14532D]"
                >
                  {t}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={cocoPrompt}
              onChange={(e) => setCocoPrompt(e.target.value)}
              placeholder="Ask a specific coconut farming question..."
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={loading || !cocoPrompt.trim()}
              onClick={() => executeAiCall({ mode: 'coconut', language, prompt: cocoPrompt.trim() })}
              className="w-full rounded-lg bg-[#14532D] py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              Ask Coconut Specialist
            </button>
          </div>
          <ResultCard result={specialResult} loading={loading} emptyText="Select a coconut topic or ask a custom question for educational management guidance." />
        </div>
      )}

      {/* TAB 5: PEST, DISEASE & PHOTO CHECK */}
      {tab === 'pest_photo' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-white p-6 text-xs lg:col-span-5">
            <h2 className="text-base font-semibold text-[#142119]">Pest, Disease &amp; Photo Observation</h2>
            <p className="text-[#4E5D53]">
              Never a definitive diagnosis. No unsafe chemical dosages or banned pesticide mixes.
            </p>
            <textarea
              rows={2}
              value={pdSymptoms}
              onChange={(e) => setPdSymptoms(e.target.value)}
              placeholder="Describe visible symptoms (e.g. yellowing lower leaves, brown spots, wilting)..."
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium">Affected part</span>
                <select value={pdPart} onChange={(e) => setPdPart(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-sm">
                  <option>Leaves</option>
                  <option>Stem / Trunk</option>
                  <option>Roots</option>
                  <option>Fruit / Flower</option>
                  <option>Whole plant</option>
                </select>
              </label>
              <label className="block">
                <span className="font-medium">Duration</span>
                <input type="text" value={pdDuration} onChange={(e) => setPdDuration(e.target.value)} placeholder="e.g. 5 days" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-sm" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium">Plants affected</span>
                <input type="text" value={pdCount} onChange={(e) => setPdCount(e.target.value)} placeholder="e.g. 3 trees" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="font-medium">Conditions</span>
                <input type="text" value={pdEnv} onChange={(e) => setPdEnv(e.target.value)} placeholder="e.g. Heavy rain" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-sm" />
              </label>
            </div>
            {status?.allowImageInput !== false && (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#C7D2C9] bg-[#FAFAF5] px-4 py-4 text-center">
                <Camera className="h-5 w-5 text-[#14532D]" />
                <span className="mt-1 font-medium text-[#142119]">
                  {photoPreview ? 'Replace crop photo' : 'Optional crop photo (JPEG/PNG/WebP)'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                />
              </label>
            )}
            {photoPreview && (
              <div className="space-y-1">
                <img src={photoPreview} alt="Crop preview" className="max-h-40 w-full rounded-lg border border-[#E0E5DC] object-cover" />
                <button type="button" onClick={() => setPhotoPreview(null)} className="text-[11px] text-[#9B2C2C] hover:underline">
                  Remove photo
                </button>
              </div>
            )}
            <button
              type="button"
              disabled={loading || (!pdSymptoms.trim() && !photoPreview)}
              onClick={() => {
                const desc = `Symptoms: ${pdSymptoms || 'See uploaded photo'}. Affected part: ${pdPart}. Duration: ${pdDuration || 'Unknown'}. Plants affected: ${pdCount || 'Unknown'}. Environment: ${pdEnv || 'Unknown'}.`;
                executeAiCall({
                  mode: photoPreview ? 'image_analysis' : 'pest_disease',
                  language,
                  prompt: desc,
                  ...(photoPreview ? { imageBase64: photoPreview, mimeType: photoMime } : {}),
                });
              }}
              className="w-full rounded-lg bg-[#14532D] py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {loading ? 'Analyzing safely...' : 'Request Preliminary Observation'}
            </button>
          </div>
          <ResultCard result={specialResult} loading={loading} emptyText="Describe crop symptoms and optionally attach a clear photograph to get uncertainty-aware IPM observations and MAO referral guidance." />
        </div>
      )}

      {/* TAB 6: FARM DATA INTELLIGENCE */}
      {tab === 'farm_data' && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-xs text-[#4E5D53]">Farms / Active Plans</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {farmSummary?.farmCount ?? 0} / {farmSummary?.activePlans ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-xs text-[#4E5D53]">Recorded Expenses</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#9B2C2C] tabular-nums">
                {formatPHP(farmSummary?.totalExpenses ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-xs text-[#4E5D53]">Recorded Income</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
                {formatPHP(farmSummary?.recordedIncome ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-xs text-[#4E5D53]">Harvest Logs / Activities</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {farmSummary?.harvestCount ?? 0} / {farmSummary?.activityCount ?? 0}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-white p-6 text-xs lg:col-span-5">
              <h2 className="text-base font-semibold text-[#142119]">Analyze My Farm Records</h2>
              <p className="text-[#4E5D53]">
                {farmSummary?.disclaimer || 'Ownership-verified read-only summary from your saved AgriGo records.'}
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  executeAiCall({
                    mode: 'farm_insights',
                    language,
                    prompt: 'Summarize my saved farm records, expense breakdown, harvest progress, estimated vs actual income, activity observations, and recordkeeping suggestions.',
                  })
                }
                className="w-full rounded-lg bg-[#14532D] py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {loading ? 'Generating insights...' : 'Generate Farm Data Insights'}
              </button>
            </div>
            <ResultCard result={specialResult} loading={loading} emptyText="Click Generate Farm Data Insights to review factual summaries and recordkeeping recommendations from your own saved farm data." />
          </div>
        </div>
      )}

      {/* TAB 7: WEATHER & MARKET INTELLIGENCE */}
      {tab === 'weather_market' && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-2">
            <h2 className="text-base font-semibold text-[#142119]">Weather Intelligence</h2>
            <p className="font-mono text-xs uppercase text-[#9A3412]">
              Status: {extIntel?.weather.status || 'Unavailable'}
            </p>
            <p className="text-xs text-[#4E5D53]">
              <strong>Source:</strong> {extIntel?.weather.source || 'Not connected'}
            </p>
            <p className="text-xs leading-relaxed text-[#4E5D53]">
              {extIntel?.weather.limitation || 'No verified live weather feed is integrated.'}
            </p>
            <p className="font-mono text-[11px] text-[#4E5D53]">
              Checked: {extIntel?.checkedAt || '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-2">
            <h2 className="text-base font-semibold text-[#142119]">Market Price Intelligence</h2>
            <p className="font-mono text-xs uppercase text-[#9A3412]">
              Status: {extIntel?.marketPrices.status || 'Unavailable'}
            </p>
            <p className="text-xs text-[#4E5D53]">
              <strong>Source:</strong> {extIntel?.marketPrices.source || 'Not connected'}
            </p>
            <p className="text-xs leading-relaxed text-[#4E5D53]">
              {extIntel?.marketPrices.limitation || 'No verified live market price feed is integrated.'}
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/marketplace')}
                className="mt-2 rounded-lg border border-[#14532D]/30 px-3.5 py-2 text-xs font-medium text-[#14532D]"
              >
                View Live Marketplace Listings
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: KNOWLEDGE BASE */}
      {tab === 'knowledge' && (
        <div className="space-y-4">
          {articles.length === 0 ? (
            <div className="rounded-2xl border border-[#E0E5DC] bg-white p-8 text-center text-sm text-[#4E5D53]">
              No published knowledge base articles yet. Administrators can publish Filipino and English agricultural references in Admin AI Management.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {articles.map((a) => (
                <article key={a.id} className="rounded-2xl border border-[#E0E5DC] bg-white p-5 space-y-2">
                  <p className="font-mono text-[11px] uppercase text-[#14532D]">
                    {a.category.replace(/_/g, ' ')} · {a.language === 'fil' ? 'Filipino' : 'English'}
                  </p>
                  <h3 className="text-base font-semibold text-[#142119]">{a.title}</h3>
                  <p className="text-xs text-[#4E5D53]">{a.summary}</p>
                  <p className="whitespace-pre-wrap border-t border-[#E0E5DC] pt-2 text-xs leading-relaxed text-[#142119]">
                    {a.content}
                  </p>
                  <p className="text-[11px] text-[#795548]">Source: {a.source}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        title="Delete Conversation"
        onClose={() => setDeleteTarget(null)}
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#4E5D53]">
            Are you sure you want to permanently delete{' '}
            <strong className="text-[#142119]">{deleteTarget?.title}</strong> and its messages?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-lg border border-[#E0E5DC] px-4 py-2 font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="rounded-lg bg-[#9B2C2C] px-4 py-2 font-medium text-white"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const ResultCard: React.FC<{
  result: {
    reply: string;
    disclaimer?: string;
    citations?: { id: string; title: string; source: string }[];
    model?: string;
  } | null;
  loading: boolean;
  emptyText: string;
}> = ({ result, loading, emptyText }) => (
  <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-7">
    <h2 className="text-base font-semibold text-[#142119]">AI Guidance Output</h2>
    {loading ? (
      <p className="mt-4 text-sm text-[#4E5D53]">Requesting guidance from Google Gemini...</p>
    ) : !result ? (
      <p className="mt-4 text-sm text-[#4E5D53]">{emptyText}</p>
    ) : (
      <div className="mt-4 space-y-4">
        <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#142119]">
          {result.reply}
        </div>
        {result.citations && result.citations.length > 0 && (
          <div className="border-t border-[#E0E5DC] pt-3 text-xs text-[#4E5D53]">
            <strong className="text-[#14532D]">Knowledge Base Sources: </strong>
            {result.citations.map((c) => `${c.title} (${c.source})`).join(' · ')}
          </div>
        )}
        {result.disclaimer && (
          <p className="border-t border-[#E0E5DC] pt-3 text-xs text-[#713F12]">{result.disclaimer}</p>
        )}
      </div>
    )}
  </div>
);

import React, { useState } from 'react';
import { Camera, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { compressImageFile } from '../lib/media';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  disclaimer?: string;
}

const SAMPLE_PROMPTS_EN = [
  'What root crops grow best between mature coconut trees in Marinduque?',
  'How do I calculate a fair farm-gate price for Saba bananas?',
  'Suggest a simple 1-year crop rotation with kamote and vegetables.',
  'How can a small farm start value-added coconut products?',
];

const SAMPLE_PROMPTS_FIL = [
  'Anong mga root crop ang magandang itanim sa pagitan ng mga niyog?',
  'Paano ko malalaman ang tamang presyo ng aking ani para hindi malugi?',
  'Magbigay ng simpleng gabay sa multi-cropping ng saging at gulay.',
  'Ano ang mga ligtas na paraan para maiwasan ang peste nang walang delikadong kemikal?',
];

export const AssistantView: React.FC = () => {
  const { publicProfile } = useAuth();
  const [language, setLanguage] = useState<'en' | 'fil'>('en');
  const [mode, setMode] = useState<'chat' | 'photo'>('chat');
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Photo crop check state
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [photoNote, setPhotoNote] = useState('');
  const [photoResult, setPhotoResult] = useState<{ reply: string; disclaimer?: string } | null>(null);

  const askAssistant = async (textOverride?: string) => {
    const queryText = (textOverride ?? prompt).trim();
    if (!queryText) return;
    setLoading(true);
    setError(null);
    setMessages((prev) => [...prev, { role: 'user', text: queryText }]);
    if (!textOverride) setPrompt('');

    try {
      const ctx = publicProfile
        ? `Location: ${publicProfile.municipality || 'Marinduque'}, ${publicProfile.province || 'Philippines'}. Primary crops: ${(publicProfile.primaryCrops || []).join(', ') || 'Not specified'}.`
        : 'Location: Marinduque, Philippines.';

      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: queryText, language, context: ctx }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant request failed.');
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.reply, disclaimer: data.disclaimer },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setPhotoResult(null);
    try {
      const compressed = await compressImageFile(file, 960, 0.8);
      setPhotoPreview(compressed.dataUrl);
      setPhotoMime(compressed.mimeType);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read photo.');
    }
  };

  const submitPhotoCheck = async () => {
    if (!photoPreview) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/crop-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: photoPreview,
          mimeType: photoMime,
          note: photoNote,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Photo observation failed.');
      setPhotoResult({ reply: data.reply, disclaimer: data.disclaimer });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze crop photograph.');
    } finally {
      setLoading(false);
    }
  };

  const samples = language === 'fil' ? SAMPLE_PROMPTS_FIL : SAMPLE_PROMPTS_EN;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E6E1] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            AgriGo Agricultural Assistant
          </h1>
          <p className="mt-1 text-sm text-[#526056]">
            Educational Q&A, coconut intercropping suggestions, business planning, and preliminary photo checks.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-[#F2F5F2] p-1 w-fit">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              language === 'en' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#526056]'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLanguage('fil')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              language === 'fil' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#526056]'
            }`}
          >
            Filipino
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#B86B11]/30 bg-[#FBF4EA] px-4 py-3 text-xs leading-relaxed text-[#B86B11]">
        {language === 'fil'
          ? 'Paalala sa Kaligtasan: Ang gabay dito ay pang-edukasyon lamang. Hindi ito kumpirmadong diagnosis ng sakit ng halaman, at hindi kami nagmumungkahi ng delikadong kemikal o pestisidyo. Kumunsulta sa lisensyadong agricultural technician o Municipal Agriculture Office para sa malulubhang pinsala.'
          : 'Safety Notice: All answers are educational estimates—not confirmed crop disease diagnoses or pesticide prescriptions. Always consult a qualified agricultural technician or Municipal Agriculture Office for serious plant damage.'}
      </div>

      <div className="flex gap-1 rounded-lg bg-[#F2F5F2] p-1 w-fit">
        <button
          type="button"
          onClick={() => setMode('chat')}
          className={`rounded-md px-4 py-2 text-xs font-medium ${
            mode === 'chat' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#526056]'
          }`}
        >
          {language === 'fil' ? 'Tanong sa Pagsasaka' : 'Farming Q&A'}
        </button>
        <button
          type="button"
          onClick={() => setMode('photo')}
          className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-medium ${
            mode === 'photo' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#526056]'
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          {language === 'fil' ? 'Suriin ang Larawan ng Pananim' : 'Photo Crop Check'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">
          {error}
        </div>
      )}

      {mode === 'chat' ? (
        <div className="space-y-4 rounded-2xl border border-[#E0E6E1] bg-white p-5">
          {messages.length === 0 ? (
            <div className="space-y-3 py-4">
              <p className="text-sm font-medium text-[#142119]">
                {language === 'fil' ? 'Mga halimbawang tanong:' : 'Try asking:'}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {samples.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => askAssistant(s)}
                    className="rounded-lg border border-[#E0E6E1] bg-[#FAFBF9] p-3 text-left text-xs leading-relaxed text-[#142119] transition-colors hover:border-[#1B4D3E]/50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`rounded-xl p-4 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-auto max-w-[85%] bg-[#1B4D3E] text-white'
                      : 'max-w-[92%] border border-[#E0E6E1] bg-[#FAFBF9] text-[#142119]'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.text}</div>
                  {m.disclaimer && (
                    <p className="mt-3 border-t border-[#E0E6E1] pt-2 text-[11px] text-[#526056]">
                      {m.disclaimer}
                    </p>
                  )}
                </div>
              ))}
              {loading && (
                <p className="text-xs text-[#526056]">
                  {language === 'fil' ? 'Naghahanda ng gabay...' : 'Preparing educational guidance...'}
                </p>
              )}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askAssistant();
            }}
            className="flex gap-2 border-t border-[#E0E6E1] pt-4"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                language === 'fil'
                  ? 'Magtanong tungkol sa niyog, gulay, gastos, o pagpepresyo...'
                  : 'Ask about coconut intercropping, planting calendar, pricing, or soil care...'
              }
              className="flex-1 rounded-lg border border-[#E0E6E1] px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#13382D] disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              {language === 'fil' ? 'Ipadala' : 'Ask'}
            </button>
          </form>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E0E6E1] bg-white p-6 lg:col-span-5">
            <h2 className="text-base font-semibold text-[#142119]">
              {language === 'fil' ? 'Mag-upload ng malinaw na larawan' : 'Upload a crop photograph'}
            </h2>
            <p className="text-xs text-[#526056]">
              {language === 'fil'
                ? 'Ang larawan ay ginagamit lamang para sa paunang obserbasyon at hindi itinatago sa AI server.'
                : 'Photos are processed transiently for an educational visual check and are not retained on AI servers.'}
            </p>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#C7D2C9] bg-[#FAFBF9] px-4 py-8 text-center hover:bg-[#F2F5F2]">
              <Camera className="h-7 w-7 text-[#1B4D3E]" />
              <span className="mt-2 text-xs font-medium text-[#142119]">
                {photoPreview ? 'Choose a different photo' : 'Select JPEG, PNG, or WebP photo'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handlePhotoFile(e.target.files?.[0])}
              />
            </label>
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Crop issue preview"
                className="max-h-56 w-full rounded-xl border border-[#E0E6E1] object-cover"
              />
            )}
            <textarea
              rows={2}
              value={photoNote}
              onChange={(e) => setPhotoNote(e.target.value)}
              placeholder={
                language === 'fil'
                  ? 'Ilarawan ang tanim, edad, at patubig (opsyonal)...'
                  : 'Optional note: crop type, age, weather, watering...'
              }
              className="w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={!photoPreview || loading}
              onClick={submitPhotoCheck}
              className="w-full rounded-lg bg-[#1B4D3E] py-2.5 text-sm font-medium text-white hover:bg-[#13382D] disabled:opacity-50"
            >
              {loading
                ? language === 'fil' ? 'Sinusuri...' : 'Checking photo...'
                : language === 'fil' ? 'Humiling ng Paunang Obserbasyon' : 'Request Preliminary Observation'}
            </button>
          </div>

          <div className="rounded-2xl border border-[#E0E6E1] bg-white p-6 lg:col-span-7">
            <h2 className="text-base font-semibold text-[#142119]">
              {language === 'fil' ? 'Paunang Obserbasyon' : 'Preliminary Observation'}
            </h2>
            {!photoResult ? (
              <p className="mt-4 text-sm text-[#526056]">
                {language === 'fil'
                  ? 'Mag-upload ng larawan ng dahon o halaman upang makatanggap ng posibleng obserbasyon at ligtas na hakbang.'
                  : 'Upload a clear photo of affected leaves or stems to review possible contributing factors and safe monitoring steps.'}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#142119]">
                  {photoResult.reply}
                </div>
                {photoResult.disclaimer && (
                  <p className="border-t border-[#E0E6E1] pt-3 text-xs text-[#B86B11]">
                    {photoResult.disclaimer}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

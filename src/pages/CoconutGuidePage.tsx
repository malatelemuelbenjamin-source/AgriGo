import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { COCONUT_MODULES } from '../lib/farmData';
import type { FarmLearningProgress, PreferredLanguage } from '../lib/types';

interface Props {
  onBack: () => void;
}

export const CoconutGuidePage: React.FC<Props> = ({ onBack }) => {
  const { firebaseUser } = useAuth();
  const [lang, setLang] = useState<PreferredLanguage>('en');
  const [levelFilter, setLevelFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');
  const [activeId, setActiveId] = useState<string>(COCONUT_MODULES[0].id);
  const [progress, setProgress] = useState<FarmLearningProgress | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizChecked, setQuizChecked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    getDoc(doc(db, 'farmLearningProgress', firebaseUser.uid))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data() as FarmLearningProgress;
          setProgress(data);
          if (data.preferredLang === 'en' || data.preferredLang === 'fil') {
            setLang(data.preferredLang);
          }
        }
      })
      .catch(() => {});
  }, [firebaseUser]);

  const filteredModules = useMemo(() => {
    return COCONUT_MODULES.filter((m) => levelFilter === 'all' || m.level === levelFilter);
  }, [levelFilter]);

  const activeModule = filteredModules.find((m) => m.id === activeId) || filteredModules[0] || COCONUT_MODULES[0];
  const completedIds = progress?.completedModuleIds || [];
  const quizScores = progress?.quizScores || {};
  const isCompleted = completedIds.includes(activeModule.id);
  const completionPct = Math.round((completedIds.length / COCONUT_MODULES.length) * 100);

  const persistProgress = async (next: {
    completedModuleIds?: string[];
    quizScores?: Record<string, number>;
    preferredLang?: PreferredLanguage;
  }) => {
    if (!firebaseUser) return;
    setSaving(true);
    try {
      const payload: Omit<FarmLearningProgress, 'updatedAt'> & { updatedAt: ReturnType<typeof serverTimestamp> } = {
        userId: firebaseUser.uid,
        completedModuleIds: next.completedModuleIds ?? completedIds,
        savedLessonIds: progress?.savedLessonIds || [],
        quizScores: next.quizScores ?? quizScores,
        preferredLang: next.preferredLang ?? lang,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'farmLearningProgress', firebaseUser.uid), payload, { merge: true });
      setProgress({
        userId: firebaseUser.uid,
        completedModuleIds: payload.completedModuleIds,
        savedLessonIds: payload.savedLessonIds,
        quizScores: payload.quizScores,
        preferredLang: payload.preferredLang,
        updatedAt: progress?.updatedAt as FarmLearningProgress['updatedAt'],
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `farmLearningProgress/${firebaseUser.uid}`);
    } finally {
      setSaving(false);
    }
  };

  const handleLanguageChange = async (nextLang: PreferredLanguage) => {
    setLang(nextLang);
    if (firebaseUser) await persistProgress({ preferredLang: nextLang });
  };

  const handleToggleComplete = async () => {
    const nextCompleted = isCompleted
      ? completedIds.filter((id) => id !== activeModule.id)
      : [...completedIds, activeModule.id];
    await persistProgress({ completedModuleIds: nextCompleted });
    setNotice(isCompleted ? 'Module marked incomplete.' : `Marked Module ${activeModule.number} complete.`);
  };

  const handleCheckQuiz = async () => {
    if (selectedOption === null) return;
    setQuizChecked(true);
    const correct = selectedOption === activeModule.quiz.correctIndex;
    const score = correct ? 100 : 0;
    const nextScores = { ...quizScores, [activeModule.id]: score };
    const nextCompleted =
      correct && !completedIds.includes(activeModule.id)
        ? [...completedIds, activeModule.id]
        : completedIds;
    if (firebaseUser) {
      await persistProgress({ quizScores: nextScores, completedModuleIds: nextCompleted });
    }
    setNotice(correct ? 'Correct answer — module progress saved.' : 'Review the explanation below and try again.');
  };

  const selectModule = (id: string) => {
    setActiveId(id);
    setSelectedOption(null);
    setQuizChecked(false);
    setNotice(null);
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end print:border-b-2">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline print:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Farm Management
          </button>
          <p className="text-xs text-[#4E5D53]">
            12-Module Educational Guide · Marinduque &amp; Philippine Smallholders
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142119] sm:text-3xl">
            {lang === 'fil' ? 'Sentro ng Kaalaman sa Niyugan' : 'Coconut Farming Education Center'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="flex rounded-lg border border-[#E0E5DC] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => handleLanguageChange('en')}
              className={`rounded-md px-3 py-1.5 font-medium ${lang === 'en' ? 'bg-[#14532D] text-white' : 'text-[#4E5D53]'}`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => handleLanguageChange('fil')}
              className={`rounded-md px-3 py-1.5 font-medium ${lang === 'fil' ? 'bg-[#14532D] text-white' : 'text-[#4E5D53]'}`}
            >
              Filipino
            </button>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <Printer className="h-3.5 w-3.5 text-[#14532D]" />
            Print Summary
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#142119]">
            {lang === 'fil' ? 'Progreso sa Pag-aaral' : 'Learning Progress'}:{' '}
            <span className="font-mono tabular-nums text-[#14532D]">
              {completedIds.length} / {COCONUT_MODULES.length}
            </span>{' '}
            ({completionPct}%)
          </span>
          <div className="flex flex-wrap gap-1.5 print:hidden">
            {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize ${
                  levelFilter === lvl
                    ? 'bg-[#14532D] text-white'
                    : 'bg-[#FAFAF5] text-[#4E5D53] hover:text-[#142119]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E6ECE2]">
          <div
            className="h-full rounded-full bg-[#22C55E] transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-[#22C55E]/40 bg-[#ECFDF3] px-4 py-2 text-xs text-[#14532D] print:hidden">
          {notice}
        </div>
      )}

      {/* Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar list of 12 modules */}
        <aside className="space-y-2 lg:col-span-4 print:hidden">
          {filteredModules.map((m) => {
            const done = completedIds.includes(m.id);
            const active = activeModule.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => selectModule(m.id)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[#14532D] bg-[#ECFDF3]'
                    : 'border-[#E0E5DC] bg-white hover:bg-[#FAFAF5]'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#A3B0A5]" />
                )}
                <div className="min-w-0">
                  <p className="text-[11px] text-[#4E5D53]">
                    Module {m.number} · <span className="capitalize">{m.level}</span> · {m.readTime}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-[#142119]">
                    {lang === 'fil' ? m.titleFil : m.titleEn}
                  </p>
                  {quizScores[m.id] === 100 && (
                    <p className="mt-0.5 text-[10px] font-medium text-[#14532D]">Quiz passed</p>
                  )}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Active Module Reader */}
        <article className="overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white lg:col-span-8 print:col-span-12">
          <img
            src={activeModule.image}
            alt={lang === 'fil' ? activeModule.titleFil : activeModule.titleEn}
            className="h-56 w-full object-cover"
          />
          <div className="space-y-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#14532D]">
                  Module {activeModule.number} · <span className="capitalize">{activeModule.level}</span> · {activeModule.readTime}
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-[#142119]">
                  {lang === 'fil' ? activeModule.titleFil : activeModule.titleEn}
                </h2>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleToggleComplete}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium print:hidden ${
                  isCompleted
                    ? 'border border-[#14532D] bg-[#ECFDF3] text-[#14532D]'
                    : 'bg-[#14532D] text-white hover:bg-[#0F3F22]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isCompleted
                  ? lang === 'fil' ? 'Tapos Na' : 'Completed'
                  : lang === 'fil' ? 'Markahang Tapos' : 'Mark Complete'}
              </button>
            </div>

            <p className="text-sm leading-relaxed text-[#4E5D53]">
              {lang === 'fil' ? activeModule.summaryFil : activeModule.summaryEn}
            </p>

            {/* Step-by-step */}
            <div className="border-t border-[#E0E5DC] pt-4">
              <h3 className="text-sm font-semibold text-[#142119]">
                {lang === 'fil' ? 'Mga Hakbang' : 'Step-by-Step Guide'}
              </h3>
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#142119]">
                {(lang === 'fil' ? activeModule.stepsFil : activeModule.stepsEn).map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono text-xs font-semibold text-[#14532D]">
                      0{i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Safety disclaimer */}
            <div className="flex gap-2.5 rounded-xl border border-[#EAB308]/40 bg-[#FEFCE8] p-4 text-xs leading-relaxed text-[#713F12]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <span>{lang === 'fil' ? activeModule.safetyNoteFil : activeModule.safetyNoteEn}</span>
            </div>

            {/* Knowledge check quiz */}
            <div className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-5 print:hidden">
              <p className="text-xs font-medium text-[#14532D]">
                {lang === 'fil' ? 'Maikling Pagsusulit' : 'Knowledge Check'}
              </p>
              <h4 className="mt-1 text-sm font-semibold text-[#142119]">
                {lang === 'fil' ? activeModule.quiz.questionFil : activeModule.quiz.question}
              </h4>
              <div className="mt-3 space-y-2">
                {activeModule.quiz.options.map((opt, idx) => (
                  <label
                    key={idx}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs ${
                      selectedOption === idx
                        ? 'border-[#14532D] bg-[#ECFDF3] text-[#142119]'
                        : 'border-[#E0E5DC] bg-white text-[#4E5D53]'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`quiz-${activeModule.id}`}
                      checked={selectedOption === idx}
                      onChange={() => {
                        setSelectedOption(idx);
                        setQuizChecked(false);
                      }}
                      className="mt-0.5"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={selectedOption === null || saving}
                  onClick={handleCheckQuiz}
                  className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
                >
                  {lang === 'fil' ? 'Suriin ang Sagot' : 'Check Answer'}
                </button>
                {quizChecked && (
                  <p
                    className={`text-xs ${
                      selectedOption === activeModule.quiz.correctIndex
                        ? 'text-[#14532D]'
                        : 'text-[#9B2C2C]'
                    }`}
                  >
                    {lang === 'fil' ? activeModule.quiz.explanationFil : activeModule.quiz.explanation}
                  </p>
                )}
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};

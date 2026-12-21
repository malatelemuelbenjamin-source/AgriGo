import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ArrowRight, Bookmark, BookmarkCheck, BookOpen, Search } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  DIVERSIFIED_BEDS_IMAGE,
  KNOWLEDGE_CENTER_CATEGORIES,
  KNOWLEDGE_LESSONS,
} from '../../lib/farmData';
import type { FarmLearningProgress, PreferredLanguage } from '../../lib/types';

interface Props {
  uid: string;
  progress: FarmLearningProgress | null;
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
  onOpenCoconutGuide: () => void;
}

export const KnowledgeCenterPanel: React.FC<Props> = ({
  uid,
  progress,
  onChanged,
  onNotice,
  onOpenCoconutGuide,
}) => {
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const [lang, setLang] = useState<PreferredLanguage>(progress?.preferredLang || 'en');
  const [activeId, setActiveId] = useState<string>(KNOWLEDGE_LESSONS[0].id);

  const savedIds = progress?.savedLessonIds || [];
  const completedModules = progress?.completedModuleIds || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return KNOWLEDGE_LESSONS.filter((l) => {
      if (category !== 'All' && l.category !== category) return false;
      if (onlySaved && !savedIds.includes(l.id)) return false;
      if (!q) return true;
      return (
        l.titleEn.toLowerCase().includes(q) ||
        l.titleFil.toLowerCase().includes(q) ||
        l.summaryEn.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q)
      );
    });
  }, [category, search, onlySaved, savedIds]);

  const activeLesson = filtered.find((l) => l.id === activeId) || filtered[0] || null;

  const toggleSaveLesson = async (lessonId: string) => {
    const nextSaved = savedIds.includes(lessonId)
      ? savedIds.filter((id) => id !== lessonId)
      : [...savedIds, lessonId];
    try {
      await setDoc(
        doc(db, 'farmLearningProgress', uid),
        {
          userId: uid,
          completedModuleIds: completedModules,
          savedLessonIds: nextSaved,
          quizScores: progress?.quizScores || {},
          preferredLang: lang,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      onNotice(nextSaved.includes(lessonId) ? 'Lesson saved to your reading list.' : 'Lesson removed from saved list.');
      await onChanged();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `farmLearningProgress/${uid}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Coconut Education Center Promo Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E0E5DC] bg-[#ECFDF3] p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-[#14532D]">
            12-Module Bilingual Program · {completedModules.length} / 12 completed
          </p>
          <h2 className="mt-1 text-xl font-semibold text-[#142119]">
            Coconut Farming Education Center
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#4E5D53]">
            Step-by-step guides in English and Filipino covering seedling selection, spacing, nutrition, intercropping, safe pest awareness, harvesting, and farm business planning—with quizzes and printable summaries.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCoconutGuide}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
        >
          <BookOpen className="h-4 w-4" />
          Open Coconut Guide
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#4E5D53]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lessons..."
              className="w-48 rounded-lg border border-[#E0E5DC] bg-white py-2 pr-3 pl-8 text-xs"
            />
          </div>
          <select
            aria-label="Filter lesson category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs"
          >
            {KNOWLEDGE_CENTER_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs text-[#142119] cursor-pointer">
            <input
              type="checkbox"
              checked={onlySaved}
              onChange={(e) => setOnlySaved(e.target.checked)}
            />
            Saved ({savedIds.length})
          </label>
        </div>

        <div className="flex rounded-lg border border-[#E0E5DC] bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`rounded-md px-3 py-1 font-medium ${lang === 'en' ? 'bg-[#14532D] text-white' : 'text-[#4E5D53]'}`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang('fil')}
            className={`rounded-md px-3 py-1 font-medium ${lang === 'fil' ? 'bg-[#14532D] text-white' : 'text-[#4E5D53]'}`}
          >
            Filipino
          </button>
        </div>
      </div>

      {/* Lesson List & Reader */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-6 text-center text-xs text-[#4E5D53]">
              No lessons match your current filter.
            </div>
          ) : (
            filtered.map((lesson) => {
              const isSelected = activeLesson?.id === lesson.id;
              const isSaved = savedIds.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setActiveId(lesson.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-[#14532D] bg-[#ECFDF3]'
                      : 'border-[#E0E5DC] bg-white hover:bg-[#FAFAF5]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] text-[#14532D]">
                      {lesson.category} · {lesson.level} · {lesson.readTime}
                    </p>
                    {isSaved && <BookmarkCheck className="h-3.5 w-3.5 shrink-0 text-[#14532D]" />}
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-[#142119]">
                    {lang === 'fil' ? lesson.titleFil : lesson.titleEn}
                  </h3>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {activeLesson && (
            <article className="overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white">
              <img
                src={DIVERSIFIED_BEDS_IMAGE}
                alt="Diversified smallholder farm beds"
                className="h-44 w-full object-cover"
              />
              <div className="space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#14532D]">
                      {activeLesson.category} · {activeLesson.level} · {activeLesson.readTime}
                    </p>
                    <h3 className="mt-1 text-2xl font-semibold text-[#142119]">
                      {lang === 'fil' ? activeLesson.titleFil : activeLesson.titleEn}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSaveLesson(activeLesson.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3] whitespace-nowrap"
                  >
                    {savedIds.includes(activeLesson.id) ? (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" />
                        Save Lesson
                      </>
                    )}
                  </button>
                </div>

                <p className="text-sm leading-relaxed text-[#4E5D53]">
                  {lang === 'fil' ? activeLesson.summaryFil : activeLesson.summaryEn}
                </p>

                <ol className="space-y-2.5 border-t border-[#E0E5DC] pt-4 text-sm leading-relaxed text-[#142119]">
                  {(lang === 'fil' ? activeLesson.pointsFil : activeLesson.pointsEn).map((pt, idx) => (
                    <li key={idx} className="flex gap-3">
                      <span className="font-mono text-xs font-semibold text-[#14532D]">
                        0{idx + 1}
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ol>

                <p className="border-t border-[#E0E5DC] pt-3 text-[11px] text-[#4E5D53]">
                  Educational reference only. Always verify local field conditions, soil needs, and pest management options with your Municipal Agriculture Office or licensed agricultural technicians.
                </p>
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
};

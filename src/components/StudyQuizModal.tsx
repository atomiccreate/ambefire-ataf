import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Layers,
  Loader2,
  RotateCcw,
  Square,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import type { AccountMode, AppLanguage, ThemeDefinition } from '../types';
import { getLanguageOption } from '../i18n';
import { getThemeVoiceProfile, pickBrowserVoiceForLanguage } from '../themeVoices';
import { getAiUserHeaders } from '../utils/userRateKey';
import { MascotAvatar, VenexThunderboltLogo } from './Branding';

interface FlashcardItem {
  front: string;
  back: string;
}

interface QuizQuestionItem {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface StudyPack {
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  flashcards: FlashcardItem[];
  questions: QuizQuestionItem[];
}

interface StudyQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTopic?: string;
  theme: ThemeDefinition;
  mode: AccountMode;
  language: AppLanguage;
  storageKey: string;
}

export function StudyQuizModal({
  isOpen,
  onClose,
  initialTopic = '',
  theme,
  mode,
  language,
  storageKey,
}: StudyQuizModalProps) {
  const langOpt = getLanguageOption(language);
  const voiceProfile = getThemeVoiceProfile(theme.id, mode);

  const [topicInput, setTopicInput] = useState(initialTopic);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>(
    mode === 'child' ? 'easy' : 'medium'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pack, setPack] = useState<StudyPack | null>(null);
  const [activeTab, setActiveTab] = useState<'flashcards' | 'quiz'>('flashcards');

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz state
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopAudio();
    }
  }, [isOpen, stopAudio]);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const generateStudyPack = useCallback(
    async (requestedTopic: string, diff: 'easy' | 'medium' | 'hard') => {
      const clean = requestedTopic.trim();
      if (!clean) return;
      stopAudio();
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/ai/quiz', {
          method: 'POST',
          headers: getAiUserHeaders(storageKey),
          body: JSON.stringify({
            topic: clean,
            difficulty: diff,
            mode,
            language: langOpt.aiLanguageName,
          }),
        });
        const data = (await res.json()) as StudyPack & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Could not create study deck.');
        }
        setPack(data);
        setCardIndex(0);
        setFlipped(false);
        setAnswers({});
        setActiveTab(data.flashcards.length > 0 ? 'flashcards' : 'quiz');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to build study deck.');
      } finally {
        setLoading(false);
      }
    },
    [langOpt.aiLanguageName, mode, stopAudio, storageKey]
  );

  useEffect(() => {
    if (isOpen && initialTopic.trim()) {
      setTopicInput(initialTopic.trim());
      void generateStudyPack(initialTopic.trim(), difficulty);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTopic]);

  const speakCardText = async (text: string) => {
    if (speaking) {
      stopAudio();
      return;
    }
    stopAudio();
    setSpeaking(true);
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: getAiUserHeaders(storageKey),
        body: JSON.stringify({
          text,
          mode,
          themeId: theme.id,
          language: langOpt.aiLanguageName,
          locale: langOpt.locale,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.audioBase64 === 'string' && data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          audioRef.current = audio;
          audio.onended = () => setSpeaking(false);
          audio.onerror = () => setSpeaking(false);
          await audio.play();
          return;
        }
      }
      throw new Error('fallback');
    } catch {
      if ('speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = langOpt.locale;
        utter.pitch = voiceProfile.fallbackPitch;
        utter.rate = voiceProfile.fallbackRate;
        const picked = pickBrowserVoiceForLanguage(
          window.speechSynthesis.getVoices(),
          langOpt.locale,
          voiceProfile
        );
        if (picked) utter.voice = picked;
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
      } else {
        setSpeaking(false);
      }
    }
  };

  if (!isOpen) return null;

  const suggestedTopics =
    mode === 'child'
      ? ['Solar System Planets', 'Dinosaurs & Fossils', 'Fractions & Multiplication', 'Ocean Creatures']
      : mode === 'work'
      ? ['TypeScript Generics', 'System Design Scaling', 'SQL Query Optimization', 'REST API Security']
      : ['Space Exploration', 'Quantum Basics', 'World History', 'Python Asyncio'];

  const totalQuestions = pack?.questions.length || 0;
  const answeredCount = Object.keys(answers).length;
  const correctCount = pack
    ? pack.questions.reduce(
        (acc, q, idx) => (answers[idx] === q.correctIndex ? acc + 1 : acc),
        0
      )
    : 0;

  const currentCard = pack?.flashcards[cardIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Study Quiz and Flashcards"
      onClick={onClose}
    >
      <div
        className={`amber-modal-enter w-full max-w-3xl rounded-xl border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden max-h-[92vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`flex items-center justify-between gap-4 px-6 py-4 border-b ${theme.border}`}>
          <div className="flex items-center gap-3 min-w-0">
            {mode === 'child' ? (
              <MascotAvatar theme={theme} sizeClass="w-9 h-9" />
            ) : (
              <VenexThunderboltLogo className="w-9 h-9" />
            )}
            <div className="min-w-0">
              <div className={`text-xs font-medium ${theme.textSecondary}`}>
                {theme.name} · {voiceProfile.voiceBadge}
              </div>
              <h2 className="text-base font-bold font-display truncate">
                Study Quiz &amp; Flashcards
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Study Quiz"
            className={`p-2 rounded-lg border ${theme.border} ${theme.textSecondary} hover:opacity-100 shrink-0`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Topic Generator Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void generateStudyPack(topicInput, difficulty);
          }}
          className={`px-6 py-3.5 border-b ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center gap-2`}
        >
          <input
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="Enter any topic (e.g. Solar System, React Hooks, World War II)..."
            className={`flex-1 min-w-[200px] px-3.5 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-amber-500`}
          />
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
            className={`px-3 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary}`}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <button
            type="submit"
            disabled={loading || !topicInput.trim()}
            className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap`}
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GraduationCap className="w-3.5 h-3.5" />}
            {loading ? 'Building...' : 'Generate Deck'}
          </button>
        </form>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {error}
            </div>
          )}

          {!pack && !loading && (
            <div className="py-6 text-center space-y-4">
              <p className={`text-sm ${theme.textSecondary}`}>
                Pick a starter topic or type your own above to generate interactive flashcards and a graded quiz.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {suggestedTopics.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setTopicInput(sample);
                      void generateStudyPack(sample, difficulty);
                    }}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} hover:opacity-90`}
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs">
              <Loader2 className={`w-7 h-7 animate-spin ${theme.accentText}`} />
              <span className={theme.textSecondary}>
                Creating flashcards and quiz questions...
              </span>
            </div>
          )}

          {pack && !loading && (
            <div className="space-y-5">
              {/* Deck Switcher & Live Score */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className={`inline-flex rounded-lg border ${theme.border} ${theme.bgSubtle} p-1 text-xs font-semibold`}>
                  <button
                    type="button"
                    onClick={() => setActiveTab('flashcards')}
                    className={`px-3.5 py-1.5 rounded-md inline-flex items-center gap-1.5 ${
                      activeTab === 'flashcards' ? `${theme.accentBg} text-white` : theme.textSecondary
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Flashcards ({pack.flashcards.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('quiz')}
                    className={`px-3.5 py-1.5 rounded-md inline-flex items-center gap-1.5 ${
                      activeTab === 'quiz' ? `${theme.accentBg} text-white` : theme.textSecondary
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    Quiz ({totalQuestions})
                  </button>
                </div>

                <div className={`text-xs font-mono tabular-nums ${theme.textSecondary}`}>
                  {pack.topic} · Score: {correctCount}/{totalQuestions}
                </div>
              </div>

              {activeTab === 'flashcards' && currentCard && (
                <div className="space-y-4">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setFlipped((f) => !f)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setFlipped((f) => !f);
                      }
                    }}
                    className={`min-h-[200px] p-6 rounded-xl border ${theme.border} ${theme.bgSubtle} flex flex-col items-center justify-center text-center gap-3 cursor-pointer select-none transition-all hover:border-amber-500/60`}
                  >
                    <span className={`text-[11px] font-semibold uppercase tracking-wide ${theme.accentText}`}>
                      {flipped ? 'Answer' : 'Prompt'} · Card {cardIndex + 1} of {pack.flashcards.length}
                    </span>
                    <p className="text-base sm:text-lg font-semibold leading-relaxed max-w-xl">
                      {flipped ? currentCard.back : currentCard.front}
                    </p>
                    <span className={`text-[11px] ${theme.textSecondary}`}>
                      Click card to flip
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={cardIndex === 0}
                        onClick={() => {
                          stopAudio();
                          setCardIndex((i) => Math.max(0, i - 1));
                          setFlipped(false);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} disabled:opacity-40 inline-flex items-center gap-1`}
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={cardIndex >= pack.flashcards.length - 1}
                        onClick={() => {
                          stopAudio();
                          setCardIndex((i) => Math.min(pack.flashcards.length - 1, i + 1));
                          setFlipped(false);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} disabled:opacity-40 inline-flex items-center gap-1`}
                      >
                        Next
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void speakCardText(flipped ? currentCard.back : currentCard.front)
                      }
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5 ${
                        speaking ? theme.accentText : theme.textPrimary
                      }`}
                    >
                      {speaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      {speaking ? 'Stop Voice' : `Listen (${voiceProfile.label})`}
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'quiz' && (
                <div className="space-y-4">
                  {pack.questions.map((q, qIdx) => {
                    const picked = answers[qIdx];
                    const hasAnswered = picked !== undefined;
                    return (
                      <div
                        key={qIdx}
                        className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} space-y-3`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-sm font-semibold">
                            {qIdx + 1}. {q.prompt}
                          </h3>
                          {hasAnswered && (
                            picked === q.correctIndex ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                            )
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, oIdx) => {
                            const isPicked = picked === oIdx;
                            const isRight = q.correctIndex === oIdx;
                            let styleClass = `${theme.border} ${theme.bgSurface} ${theme.textPrimary}`;
                            if (hasAnswered) {
                              if (isRight) {
                                styleClass = 'border-emerald-500 bg-emerald-500/15 text-emerald-400';
                              } else if (isPicked) {
                                styleClass = 'border-red-500 bg-red-500/15 text-red-400';
                              } else {
                                styleClass = `${theme.border} ${theme.bgSurface} opacity-60`;
                              }
                            }
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                disabled={hasAnswered}
                                onClick={() =>
                                  setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                }
                                className={`text-left px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${styleClass}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>

                        {hasAnswered && q.explanation && (
                          <p className={`text-xs ${theme.textSecondary}`}>
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {answeredCount === totalQuestions && totalQuestions > 0 && (
                    <div className={`p-4 rounded-xl border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}>
                      <span className="text-sm font-bold">
                        Final Score: {correctCount} / {totalQuestions}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAnswers({})}
                        className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg ${theme.accentBg} text-white inline-flex items-center gap-1.5`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Retry Quiz
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

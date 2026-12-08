import type { User } from 'firebase/auth';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  HelpCircle,
  Layers,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SummaryData } from '../types';
import { ZumbizinhoMascot } from './ZumbizinhoMascot';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface FlashcardItem {
  front: string;
  back: string;
}

interface DoubtTurn {
  role: 'user' | 'model';
  text: string;
}

interface GeminiStudyKitProps {
  user: User | null;
  summary: SummaryData;
  onOpenAuth: () => void;
}

type StudyTab = 'quiz' | 'flashcards' | 'doubt' | 'audio';

function buildSummaryContext(summary: SummaryData): string {
  return [
    `Título: ${summary.title}`,
    `Introdução:\n${summary.introduction}`,
    summary.keyPoints.length
      ? `Principais pontos:\n${summary.keyPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}`
      : '',
    `Desenvolvimento:\n${summary.development}`,
    `Conclusão:\n${summary.conclusion}`,
    summary.keywords.length ? `Palavras-chave: ${summary.keywords.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function buildAudioScript(summary: SummaryData): string {
  const parts = [
    summary.introduction,
    summary.keyPoints.length
      ? `Principais pontos: ${summary.keyPoints.join('. ')}.`
      : '',
    summary.development,
    summary.conclusion ? `Conclusão: ${summary.conclusion}` : '',
  ].filter(Boolean);
  return parts.join('\n\n').slice(0, 4400);
}

export function GeminiStudyKit({ user, summary, onOpenAuth }: GeminiStudyKitProps) {
  const [activeTab, setActiveTab] = useState<StudyTab>('quiz');
  const [kitLoading, setKitLoading] = useState(false);
  const [kitError, setKitError] = useState('');

  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  const [doubtTurns, setDoubtTurns] = useState<DoubtTurn[]>([]);
  const [doubtInput, setDoubtInput] = useState('');
  const [doubtLoading, setDoubtLoading] = useState(false);
  const [doubtError, setDoubtError] = useState('');

  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [audioUrl, setAudioUrl] = useState('');

  // Reset kit state when switching to a different summary
  useEffect(() => {
    setQuiz([]);
    setSelectedAnswers({});
    setFlashcards([]);
    setCardIndex(0);
    setCardFlipped(false);
    setDoubtTurns([]);
    setDoubtInput('');
    setDoubtError('');
    setKitError('');
    setAudioError('');
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
  }, [summary.id]);

  // Cleanup audio object URL on unmount
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const handleGenerateStudyKit = async () => {
    setKitError('');
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!user.emailVerified) {
      setKitError('Confirme seu e-mail ou entre com o Google para usar os recursos do Gemini.');
      return;
    }

    setKitLoading(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/gemini/study-kit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          title: summary.title,
          levelOption: summary.levelOption,
          content: buildSummaryContext(summary),
        }),
      });
      const data = (await res.json()) as {
        quiz?: QuizQuestion[];
        flashcards?: FlashcardItem[];
        message?: string;
      };
      if (!res.ok) {
        throw new Error(data.message || 'Erro ao gerar kit de estudos.');
      }
      setQuiz(data.quiz || []);
      setSelectedAnswers({});
      setFlashcards(data.flashcards || []);
      setCardIndex(0);
      setCardFlipped(false);
    } catch (err) {
      setKitError(
        err instanceof Error ? err.message : 'Não foi possível gerar o simulado e flashcards.'
      );
    } finally {
      setKitLoading(false);
    }
  };

  const handleAskDoubt = async (questionText?: string) => {
    const cleanQ = (questionText ?? doubtInput).trim();
    if (!cleanQ || doubtLoading) return;
    setDoubtError('');
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!user.emailVerified) {
      setDoubtError('Confirme seu e-mail ou entre com o Google para tirar dúvidas.');
      return;
    }

    const nextTurns: DoubtTurn[] = [...doubtTurns, { role: 'user', text: cleanQ }];
    setDoubtTurns(nextTurns);
    if (!questionText) setDoubtInput('');
    setDoubtLoading(true);

    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/gemini/explain-doubt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          question: cleanQ,
          levelOption: summary.levelOption,
          summaryContext: buildSummaryContext(summary),
          history: doubtTurns,
        }),
      });
      const data = (await res.json()) as { answer?: string; message?: string };
      if (!res.ok) {
        throw new Error(data.message || 'Erro ao responder dúvida.');
      }
      setDoubtTurns([...nextTurns, { role: 'model', text: data.answer || '' }]);
    } catch (err) {
      setDoubtError(
        err instanceof Error ? err.message : 'Não foi possível responder agora.'
      );
    } finally {
      setDoubtLoading(false);
    }
  };

  const handleGenerateAudio = async () => {
    setAudioError('');
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!user.emailVerified) {
      setAudioError('Confirme seu e-mail ou entre com o Google para ouvir o resumo.');
      return;
    }

    setAudioLoading(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/gemini/audio-summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          title: summary.title,
          text: buildAudioScript(summary),
        }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        message?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.message || 'Erro ao gerar áudio do resumo.');
      }

      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const nextUrl = URL.createObjectURL(blob);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch (err) {
      setAudioError(
        err instanceof Error ? err.message : 'Não foi possível gerar o áudio agora.'
      );
    } finally {
      setAudioLoading(false);
    }
  };

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = quiz.reduce(
    (acc, q, idx) => (selectedAnswers[idx] === q.correctIndex ? acc + 1 : acc),
    0
  );

  return (
    <div className="pt-6 border-t border-purple-100 dark:border-purple-800/60 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#2B1450] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#A3E635]" />
          </div>
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#0F172A] dark:text-white">
              Modo Turbo com Gemini
            </h3>
            <p className="text-xs text-slate-500 dark:text-purple-200/75">
              Fixe o conteúdo com simulado, flashcards, áudio narrado ou tire dúvidas sobre este resumo.
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Ferramentas de estudo com Gemini"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 bg-purple-100/70 dark:bg-[#120A24] rounded-2xl"
      >
        {[
          { id: 'quiz' as const, label: 'Simulado', icon: BookOpenCheck },
          { id: 'flashcards' as const, label: 'Flashcards', icon: Layers },
          { id: 'doubt' as const, label: 'Tirar dúvida', icon: HelpCircle },
          { id: 'audio' as const, label: 'Ouvir áudio', icon: Volume2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2B1450] text-[#A3E635] shadow-xs'
                  : 'text-slate-700 dark:text-purple-200 hover:text-[#2B1450] dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* QUIZ & FLASHCARDS */}
      {(activeTab === 'quiz' || activeTab === 'flashcards') && (
        <div className="space-y-4">
          {kitError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{kitError}</span>
            </div>
          )}

          {kitLoading ? (
            <div className="rounded-2xl bg-[#2B1450] text-white p-5 flex items-center gap-4">
              <ZumbizinhoMascot className="w-11 h-11 shrink-0" animated />
              <div>
                <p className="font-display font-bold text-sm text-[#A3E635]">
                  Criando simulado e flashcards...
                </p>
                <p className="text-xs text-purple-200">
                  O Gemini está preparando questões fiéis ao seu resumo.
                </p>
              </div>
            </div>
          ) : quiz.length === 0 && flashcards.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-purple-300 dark:border-purple-700 bg-purple-50/50 dark:bg-[#120A24] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-display font-bold text-sm text-[#0F172A] dark:text-white">
                  Teste o que você acabou de estudar
                </p>
                <p className="text-xs text-slate-600 dark:text-purple-200/80">
                  Gere 5 questões de prova comentadas e 5 flashcards de memorização baseados apenas neste resumo.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateStudyKit}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#84CC16] hover:bg-[#A3E635] text-[#0F172A] text-xs font-bold shrink-0 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Gerar simulado e cards
              </button>
            </div>
          ) : activeTab === 'quiz' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600 dark:text-purple-200 font-mono-tabular">
                  Respondidas: {answeredCount}/{quiz.length} · Acertos: {correctCount}/{quiz.length}
                </p>
                <div className="flex items-center gap-2">
                  {answeredCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedAnswers({})}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-200 dark:border-purple-700 text-xs font-semibold text-slate-700 dark:text-purple-200 hover:bg-purple-50 dark:hover:bg-[#241442] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Refazer
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGenerateStudyKit}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-100 dark:bg-[#241442] text-xs font-bold text-[#2B1450] dark:text-[#A3E635] cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Novas questões
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {quiz.map((q, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  const isAnswered = chosen !== undefined;
                  return (
                    <div
                      key={qIdx}
                      className="rounded-2xl border border-purple-200/80 dark:border-purple-800/60 bg-[#FAF8FF] dark:bg-[#120A24] p-4 sm:p-5 space-y-3"
                    >
                      <p className="text-sm font-bold text-[#0F172A] dark:text-white leading-snug">
                        <span className="font-mono-tabular text-[#65A30D] dark:text-[#A3E635] mr-1.5">
                          {qIdx + 1}.
                        </span>
                        {q.question}
                      </p>

                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrect = optIdx === q.correctIndex;
                          let style =
                            'border-purple-200 dark:border-purple-800/60 bg-white dark:bg-[#1B1033] text-slate-800 dark:text-purple-100 hover:border-[#84CC16]';
                          if (isAnswered) {
                            if (isCorrect) {
                              style =
                                'border-lime-500 bg-lime-50 dark:bg-lime-950/40 text-lime-950 dark:text-lime-200 font-semibold';
                            } else if (isSelected) {
                              style =
                                'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                            } else {
                              style =
                                'border-purple-100 dark:border-purple-900/40 bg-white/60 dark:bg-[#1B1033]/60 text-slate-500 dark:text-purple-300/60';
                            }
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={isAnswered}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                              }
                              className={`w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors ${style} ${
                                isAnswered ? 'cursor-default' : 'cursor-pointer'
                              }`}
                            >
                              <span>{opt}</span>
                              {isAnswered && isCorrect && (
                                <CheckCircle2 className="w-4 h-4 text-lime-600 dark:text-[#A3E635] shrink-0" />
                              )}
                              {isAnswered && isSelected && !isCorrect && (
                                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {isAnswered && (
                        <div className="p-3 rounded-xl bg-white dark:bg-[#1B1033] border border-purple-200/70 dark:border-purple-800/60 text-xs text-slate-700 dark:text-purple-100 leading-relaxed">
                          <strong className="text-[#2B1450] dark:text-[#A3E635]">Explicação: </strong>
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {flashcards.length > 0 && (
                <>
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-purple-200">
                    <span className="font-mono-tabular font-bold">
                      Card {cardIndex + 1} de {flashcards.length}
                    </span>
                    <button
                      type="button"
                      onClick={handleGenerateStudyKit}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-100 dark:bg-[#241442] text-xs font-bold text-[#2B1450] dark:text-[#A3E635] cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Gerar novos cards
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCardFlipped((prev) => !prev)}
                    className={`w-full min-h-[200px] rounded-3xl p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-3 border transition-all active:scale-[0.99] cursor-pointer ${
                      cardFlipped
                        ? 'bg-[#2B1450] text-white border-[#84CC16]'
                        : 'bg-[#FAF8FF] dark:bg-[#120A24] text-[#0F172A] dark:text-white border-purple-200 dark:border-purple-700/70'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${
                        cardFlipped ? 'text-[#A3E635]' : 'text-[#65A30D] dark:text-[#A3E635]'
                      }`}
                    >
                      {cardFlipped ? 'Resposta' : 'Pergunta / Conceito'}
                    </span>
                    <p className="font-display text-base sm:text-lg font-bold max-w-xl leading-relaxed">
                      {cardFlipped ? flashcards[cardIndex].back : flashcards[cardIndex].front}
                    </p>
                    <span
                      className={`text-[11px] ${
                        cardFlipped ? 'text-purple-200/80' : 'text-slate-500 dark:text-purple-300/70'
                      }`}
                    >
                      Toque no card para virar
                    </span>
                  </button>

                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCardIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
                        setCardFlipped(false);
                      }}
                      className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-bold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Anterior
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCardIndex((prev) => (prev + 1) % flashcards.length);
                        setCardFlipped(false);
                      }}
                      className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-[#2B1450] text-[#A3E635] text-xs font-bold hover:bg-[#3B1D6A] cursor-pointer"
                    >
                      Próximo
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* GROUNDED DOUBT SOLVER */}
      {activeTab === 'doubt' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              'Explique este assunto de forma ainda mais simples',
              'Dê um exemplo prático do dia a dia',
              'O que tem mais chance de cair na prova?',
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={doubtLoading}
                onClick={() => void handleAskDoubt(prompt)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-purple-200 dark:border-purple-700/70 bg-purple-50/60 dark:bg-[#120A24] text-xs font-semibold text-[#2B1450] dark:text-purple-100 hover:border-[#84CC16] transition-colors cursor-pointer text-left"
              >
                {prompt}
              </button>
            ))}
          </div>

          {doubtTurns.length > 0 && (
            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {doubtTurns.map((turn, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                    turn.role === 'user'
                      ? 'bg-[#2B1450] text-white ml-6 sm:ml-12'
                      : 'bg-[#FAF8FF] dark:bg-[#120A24] border border-purple-200/80 dark:border-purple-800/60 text-slate-800 dark:text-purple-100 mr-4 sm:mr-10'
                  }`}
                >
                  {turn.text}
                </div>
              ))}
              {doubtLoading && (
                <div className="p-3.5 rounded-2xl bg-[#FAF8FF] dark:bg-[#120A24] border border-purple-200/80 dark:border-purple-800/60 text-xs text-slate-600 dark:text-purple-200 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#65A30D]" />
                  Zumbizinho analisando sua dúvida...
                </div>
              )}
            </div>
          )}

          {doubtError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{doubtError}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAskDoubt();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={doubtInput}
              onChange={(e) => setDoubtInput(e.target.value)}
              placeholder="Pergunte qualquer dúvida sobre este resumo..."
              className="flex-1 min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] text-base sm:text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#84CC16]"
            />
            <button
              type="submit"
              disabled={doubtLoading || !doubtInput.trim()}
              aria-label="Enviar dúvida"
              className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#84CC16] hover:bg-[#A3E635] text-[#0F172A] text-xs font-bold disabled:opacity-60 cursor-pointer shrink-0"
            >
              {doubtLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span className="hidden sm:inline">Perguntar</span>
            </button>
          </form>
        </div>
      )}

      {/* AUDIO SUMMARY (TTS) */}
      {activeTab === 'audio' && (
        <div className="space-y-4">
          {audioError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{audioError}</span>
            </div>
          )}

          {audioLoading ? (
            <div className="rounded-2xl bg-[#2B1450] text-white p-5 flex items-center gap-4">
              <ZumbizinhoMascot className="w-11 h-11 shrink-0" animated />
              <div>
                <p className="font-display font-bold text-sm text-[#A3E635]">
                  Gravando áudio do resumo...
                </p>
                <p className="text-xs text-purple-200">
                  Transformando seu resumo em narração clara em Português.
                </p>
              </div>
            </div>
          ) : audioUrl ? (
            <div className="rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-[#FAF8FF] dark:bg-[#120A24] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#2B1450] dark:text-[#A3E635] flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4" />
                  Resumo narrado pronto para ouvir
                </p>
                <a
                  href={audioUrl}
                  download={`${summary.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'resumo'}.wav`}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-200 dark:border-purple-700 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar WAV
                </a>
              </div>
              <audio controls src={audioUrl} className="w-full" />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-purple-300 dark:border-purple-700 bg-purple-50/50 dark:bg-[#120A24] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-display font-bold text-sm text-[#0F172A] dark:text-white">
                  Prefere revisar ouvindo no celular?
                </p>
                <p className="text-xs text-slate-600 dark:text-purple-200/80">
                  O Gemini narra os principais pontos e explicações deste resumo em áudio para você estudar em qualquer lugar.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateAudio}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#84CC16] hover:bg-[#A3E635] text-[#0F172A] text-xs font-bold shrink-0 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Gerar resumo em áudio
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

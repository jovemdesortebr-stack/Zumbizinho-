import {
  ArrowUpRight,
  Camera,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FolderClock,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type { SchoolworkData, SourceType, SummaryData, UserProfile } from '../types';
import { formatDatePtBr } from '../utils/exportDocuments';
import type { AppView } from './TopNav';
import { CuteBrainIcon, ZumbizinhoMascot } from './ZumbizinhoMascot';

interface HomeDashboardProps {
  profile: UserProfile | null;
  userEmail: string | null;
  summaries: SummaryData[];
  schoolworks: SchoolworkData[];
  onNavigate: (view: AppView, summaryMode?: SourceType) => void;
  onOpenSummary: (summary: SummaryData) => void;
  onOpenWork: (work: SchoolworkData) => void;
  onOpenAuth: () => void;
}

export function HomeDashboard({
  profile,
  userEmail,
  summaries,
  schoolworks,
  onNavigate,
  onOpenSummary,
  onOpenWork,
  onOpenAuth,
}: HomeDashboardProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const firstName = profile?.displayName?.split(' ')[0] || null;

  return (
    <div className="space-y-8 sm:space-y-14">
      {/* Apple-inspired Hero Showcase */}
      <section className="relative overflow-hidden rounded-[28px] sm:rounded-[32px] bg-white dark:bg-[#150C2A] border border-slate-200/80 dark:border-white/10 shadow-[0_24px_60px_-24px_rgba(43,20,80,0.12)] dark:shadow-[0_24px_70px_-24px_rgba(0,0,0,0.65)]">
        {/* Subtle ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 w-[460px] h-[460px] rounded-full bg-gradient-to-br from-lime-300/25 via-purple-400/15 to-transparent blur-3xl dark:from-lime-400/15 dark:via-purple-600/20"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 items-center gap-6 sm:gap-8 p-5 sm:p-12 lg:p-14">
          <div className="lg:col-span-7 space-y-5 sm:space-y-7">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-purple-200/85">
              <CuteBrainIcon className="w-5 h-5 shrink-0" />
              <span className="font-semibold text-[#0F172A] dark:text-white">
                {firstName ? `Olá, ${firstName}` : 'Olá, estudante'}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-purple-700">·</span>
              <span>Até os zumbis passam de ano</span>
            </div>

            <div className="space-y-3 sm:space-y-4">
              <h1
                className="font-display text-[32px] sm:text-5xl lg:text-[56px] font-bold text-[#0F172A] dark:text-white leading-[1.08] tracking-[-0.03em]"
                style={{ textWrap: 'balance' }}
              >
                Bora devorar esse conteúdo?
              </h1>
              <p className="text-sm sm:text-xl text-slate-600 dark:text-purple-200/80 max-w-xl leading-relaxed font-normal">
                Seus estudos nunca mais serão um pesadelo. Transforme fotos de
                livros, PDFs e textos enormes em resumos claros e trabalhos prontos.
              </p>
            </div>

            {/* Clean Apple-style Action Row */}
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('summarize', 'photos')}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#84CC16] text-[#0F172A] text-sm sm:text-base font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all duration-150 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Criar resumo
              </button>

              <button
                type="button"
                onClick={() => onNavigate('schoolwork')}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-slate-100/90 dark:bg-white/10 text-[#0F172A] dark:text-white text-sm sm:text-base font-semibold hover:bg-slate-200/80 dark:hover:bg-white/15 active:scale-[0.98] transition-all duration-150 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 text-[#65A30D] dark:text-[#A3E635]" />
                Criar trabalho
              </button>

              {!userEmail && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="min-h-[44px] inline-flex items-center justify-center sm:justify-start gap-1 px-4 py-2.5 text-sm font-semibold text-[#2B1450] dark:text-[#A3E635] hover:opacity-75 transition-opacity cursor-pointer"
                >
                  Entrar na conta
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quiet inline stats / shortcuts */}
            <div className="flex flex-wrap items-center gap-5 sm:gap-6 pt-1 text-xs text-slate-500 dark:text-purple-300/80">
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer"
              >
                <FolderClock className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#A3E635]" />
                <span>Histórico de resumos</span>
                <span className="font-mono-tabular font-semibold text-[#0F172A] dark:text-white">
                  {summaries.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('works')}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#A3E635]" />
                <span>Meus trabalhos</span>
                <span className="font-mono-tabular font-semibold text-[#0F172A] dark:text-white">
                  {schoolworks.length}
                </span>
              </button>
            </div>
          </div>

          {/* Product-style Mascot Frame */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[230px] sm:max-w-[310px] lg:max-w-[360px] rounded-[24px] sm:rounded-[28px] bg-[#2B1450] p-2.5 sm:p-3 border border-purple-400/20 shadow-[0_24px_48px_-18px_rgba(43,20,80,0.45)]">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/zumbizinho_mascot_hero_1796745715379.jpg"
                  alt="Mascote Zumbizinho com moletom roxo, chapéu de formatura, livro aberto e cérebro ilustrado"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full aspect-square object-cover rounded-[18px] sm:rounded-[20px]"
                />
              ) : (
                <div className="aspect-square rounded-[18px] sm:rounded-[20px] flex flex-col items-center justify-center bg-[#210D40]">
                  <ZumbizinhoMascot className="w-36 h-36 sm:w-44 sm:h-44" animated />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Bento Feature Grid */}
      <section className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
          <h2 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            Escolha como começar
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-purple-300/80">
            Fundamental · Médio · Superior
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-5">
          {/* Primary Bento Tile: Photos */}
          <button
            type="button"
            onClick={() => onNavigate('summarize', 'photos')}
            className="group md:col-span-4 text-left rounded-[24px] sm:rounded-[28px] bg-white dark:bg-[#150C2A] border border-slate-200/80 dark:border-white/10 p-5 sm:p-7 flex flex-col justify-between min-h-[152px] sm:min-h-[230px] shadow-[0_10px_30px_-15px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:border-[#84CC16] active:scale-[0.985] transition-all duration-150 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-lime-100/80 dark:bg-lime-400/15 text-[#4D7C0F] dark:text-[#A3E635] flex items-center justify-center">
                <Camera className="w-5 h-5 sm:w-6 sm:h-6" />
              </span>
              <ArrowUpRight className="w-5 h-5 text-slate-300 dark:text-purple-500 group-hover:text-[#65A30D] dark:group-hover:text-[#A3E635] transition-colors" />
            </div>

            <div className="space-y-1 sm:space-y-1.5 pt-4 sm:pt-6">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">
                Resumir por foto
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-purple-200/80 leading-relaxed">
                Fotografe páginas de livros ou cadernos e receba um resumo organizado na hora.
              </p>
            </div>
          </button>

          {/* Bento Tile: Text & PDF */}
          <button
            type="button"
            onClick={() => onNavigate('summarize', 'text')}
            className="group md:col-span-4 text-left rounded-[24px] sm:rounded-[28px] bg-white dark:bg-[#150C2A] border border-slate-200/80 dark:border-white/10 p-5 sm:p-7 flex flex-col justify-between min-h-[152px] sm:min-h-[230px] shadow-[0_10px_30px_-15px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:border-[#84CC16] active:scale-[0.985] transition-all duration-150 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-purple-100/80 dark:bg-purple-500/20 text-[#5B21B6] dark:text-purple-300 flex items-center justify-center">
                <FileText className="w-5 h-5 sm:w-6 sm:h-6" />
              </span>
              <ArrowUpRight className="w-5 h-5 text-slate-300 dark:text-purple-500 group-hover:text-[#65A30D] dark:group-hover:text-[#A3E635] transition-colors" />
            </div>

            <div className="space-y-1 sm:space-y-1.5 pt-4 sm:pt-6">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">
                Colar texto ou PDF
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-purple-200/80 leading-relaxed">
                Envie apostilas em PDF, DOCX ou cole textos longos sem perder nenhum conceito.
              </p>
            </div>
          </button>

          {/* Bento Tile: Schoolwork (Dark signature contrast) */}
          <button
            type="button"
            onClick={() => onNavigate('schoolwork')}
            className="group md:col-span-4 text-left rounded-[24px] sm:rounded-[28px] bg-[#2B1450] text-white border border-purple-700/60 p-5 sm:p-7 flex flex-col justify-between min-h-[152px] sm:min-h-[230px] shadow-[0_14px_34px_-16px_rgba(43,20,80,0.45)] hover:-translate-y-0.5 hover:border-[#84CC16] active:scale-[0.985] transition-all duration-150 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/10 text-[#A3E635] flex items-center justify-center">
                <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" />
              </span>
              <ArrowUpRight className="w-5 h-5 text-purple-300 group-hover:text-[#A3E635] transition-colors" />
            </div>

            <div className="space-y-1 sm:space-y-1.5 pt-4 sm:pt-6">
              <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                Criar trabalho escolar
              </h3>
              <p className="text-xs sm:text-sm text-purple-200/90 leading-relaxed">
                Gere capa, introdução e tópicos no padrão ABNT com download em PDF e DOCX.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Clean Minimal Recent Documents Section */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="rounded-[24px] sm:rounded-[28px] bg-white dark:bg-[#150C2A] border border-slate-200/80 dark:border-white/10 p-5 sm:p-7">
          <div className="flex items-center justify-between mb-3 sm:mb-5">
            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
              Resumos recentes
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="min-h-[44px] px-2 -mr-2 inline-flex items-center gap-1 text-xs font-semibold text-[#65A30D] dark:text-[#A3E635] hover:opacity-80 cursor-pointer"
            >
              Ver todos
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!userEmail ? (
            <p className="text-sm text-slate-500 dark:text-purple-200/75 py-4">
              Entre na sua conta para acompanhar seus resumos salvos aqui.
            </p>
          ) : summaries.length === 0 ? (
            <div className="py-3 flex items-center gap-4">
              <ZumbizinhoMascot className="w-11 h-11 shrink-0" />
              <p className="text-sm text-slate-500 dark:text-purple-200/75">
                Nenhum resumo ainda. Seu cérebro vai agradecer quando criar o primeiro.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/10">
              {summaries.slice(0, 4).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onOpenSummary(item)}
                    className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left group cursor-pointer active:opacity-75 transition-opacity"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-white group-hover:text-[#65A30D] dark:group-hover:text-[#A3E635] truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-purple-300/75 mt-0.5 truncate">
                        {formatDatePtBr(item.createdAt)} · {item.keywords.slice(0, 2).join(', ') || 'Resumo'}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-500 dark:text-purple-200 group-hover:text-[#0F172A] dark:group-hover:text-[#A3E635] shrink-0">
                      Abrir
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[24px] sm:rounded-[28px] bg-white dark:bg-[#150C2A] border border-slate-200/80 dark:border-white/10 p-5 sm:p-7">
          <div className="flex items-center justify-between mb-3 sm:mb-5">
            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
              Trabalhos recentes
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('works')}
              className="min-h-[44px] px-2 -mr-2 inline-flex items-center gap-1 text-xs font-semibold text-[#65A30D] dark:text-[#A3E635] hover:opacity-80 cursor-pointer"
            >
              Ver todos
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!userEmail ? (
            <p className="text-sm text-slate-500 dark:text-purple-200/75 py-4">
              Seus trabalhos em PDF e DOCX aparecerão aqui após entrar na conta.
            </p>
          ) : schoolworks.length === 0 ? (
            <div className="py-3 flex items-center gap-4">
              <ZumbizinhoMascot className="w-11 h-11 shrink-0" />
              <p className="text-sm text-slate-500 dark:text-purple-200/75">
                Nenhum trabalho criado ainda. Menos sofrimento, mais conhecimento.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/10">
              {schoolworks.slice(0, 4).map((work) => (
                <li key={work.id}>
                  <button
                    type="button"
                    onClick={() => onOpenWork(work)}
                    className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left group cursor-pointer active:opacity-75 transition-opacity"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-white group-hover:text-[#65A30D] dark:group-hover:text-[#A3E635] truncate">
                        {work.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-purple-300/75 mt-0.5 truncate">
                        {formatDatePtBr(work.createdAt)} · {work.subject || 'Trabalho escolar'}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-500 dark:text-purple-200 group-hover:text-[#0F172A] dark:group-hover:text-[#A3E635] shrink-0">
                      Abrir
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

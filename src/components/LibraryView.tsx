import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { SchoolworkData, SummaryData } from '../types';
import {
  exportSchoolworkToDocx,
  exportSchoolworkToPdf,
  exportSummaryToPdf,
  formatDatePtBr,
} from '../utils/exportDocuments';
import { CuteBrainIcon, ZumbizinhoMascot } from './ZumbizinhoMascot';

interface LibraryViewProps {
  mode: 'summaries' | 'works';
  onSwitchMode: (mode: 'summaries' | 'works') => void;
  user: User | null;
  loading: boolean;
  summaries: SummaryData[];
  schoolworks: SchoolworkData[];
  onOpenSummary: (summary: SummaryData) => void;
  onConvertToWork: (summary: SummaryData) => void;
  onDeleteSummary: (id: string) => Promise<void>;
  onOpenWork: (work: SchoolworkData) => void;
  onDeleteWork: (id: string) => Promise<void>;
  onCreateNew: () => void;
  onOpenAuth: () => void;
}

export function LibraryView({
  mode,
  onSwitchMode,
  user,
  loading,
  summaries,
  schoolworks,
  onOpenSummary,
  onConvertToWork,
  onDeleteSummary,
  onOpenWork,
  onDeleteWork,
  onCreateNew,
  onOpenAuth,
}: LibraryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [emptyImgError, setEmptyImgError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{
    id: string;
    title: string;
    type: 'summary' | 'work';
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const normalizedQuery = searchTerm.trim().toLowerCase();

  const filteredSummaries = summaries.filter((s) => {
    if (!normalizedQuery) return true;
    return (
      s.title.toLowerCase().includes(normalizedQuery) ||
      s.keywords.some((k) => k.toLowerCase().includes(normalizedQuery))
    );
  });

  const filteredWorks = schoolworks.filter((w) => {
    if (!normalizedQuery) return true;
    return (
      w.title.toLowerCase().includes(normalizedQuery) ||
      w.subject.toLowerCase().includes(normalizedQuery) ||
      w.topic.toLowerCase().includes(normalizedQuery)
    );
  });

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      if (confirmDelete.type === 'summary') {
        await onDeleteSummary(confirmDelete.id);
      } else {
        await onDeleteWork(confirmDelete.id);
      }
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  if (!user) {
    return (
      <div className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-8 sm:p-10 text-center max-w-xl mx-auto shadow-sm">
        <div className="w-20 h-20 rounded-2xl bg-[#2B1450] flex items-center justify-center mx-auto mb-4">
          <ZumbizinhoMascot className="w-16 h-16" animated />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white mb-2">
          Meus documentos
        </h2>
        <p className="text-sm text-slate-600 dark:text-purple-200/80 mb-6 leading-relaxed">
          Entre ou crie sua conta gratuita para acessar seus resumos e trabalhos salvos com privacidade. Até os zumbis passam de ano!
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-6 py-3 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] transition-colors cursor-pointer"
        >
          Entrar ou criar conta
        </button>
      </div>
    );
  }

  const renderEmptyState = (isSummary: boolean) => (
    <div className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl overflow-hidden shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-12 items-center">
        <div className="md:col-span-5 bg-purple-50 dark:bg-[#241442]">
          {!emptyImgError ? (
            <img
              src="/src/assets/images/zumbizinho_empty_state_1796745715168.jpg"
              alt="Zumbizinho sentado ao lado de cadernos e um cérebro ilustrado"
              referrerPolicy="no-referrer"
              onError={() => setEmptyImgError(true)}
              className="w-full h-56 object-cover"
            />
          ) : (
            <div className="h-56 flex items-center justify-center">
              <ZumbizinhoMascot className="w-32 h-32" animated />
            </div>
          )}
        </div>
        <div className="md:col-span-7 p-6 sm:p-8 space-y-3">
          <p className="text-xs font-bold text-[#65A30D] dark:text-[#A3E635]">
            {isSummary ? 'Histórico vazio' : 'Nenhum trabalho salvo'}
          </p>
          <h3 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            {searchTerm
              ? 'Nenhum documento encontrado para essa busca'
              : isSummary
              ? 'Você ainda não tem resumos salvos'
              : 'Nenhum trabalho escolar criado ainda'}
          </h3>
          <p className="text-sm text-slate-600 dark:text-purple-200/80 leading-relaxed">
            {isSummary
              ? 'Envie uma foto de página, documento PDF ou texto para o Zumbizinho preparar seu primeiro resumo!'
              : 'Crie um trabalho escolar completo com capa, desenvolvimento e exportação em PDF e DOCX.'}
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {isSummary ? 'Criar primeiro resumo' : 'Criar primeiro trabalho'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#65A30D] dark:text-[#A3E635] mb-1">
            Acervo do Laboratório
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
            {mode === 'summaries' ? 'Meus documentos · Resumos' : 'Meus documentos · Trabalhos'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-purple-200/80 mt-1">
            {mode === 'summaries'
              ? 'Abra, edite, baixe em PDF ou transforme qualquer resumo em trabalho escolar.'
              : 'Gerencie seus trabalhos salvos e faça o download em PDF ou DOCX quando precisar.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {mode === 'summaries' ? 'Novo resumo' : 'Novo trabalho'}
        </button>
      </div>

      {/* Category Switcher + Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-purple-100/70 dark:bg-[#1B1033] rounded-2xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onSwitchMode('summaries')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              mode === 'summaries'
                ? 'bg-[#2B1450] text-[#A3E635]'
                : 'text-slate-700 dark:text-purple-200 hover:text-[#2B1450] dark:hover:text-white'
            }`}
          >
            Resumos ({summaries.length})
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('works')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              mode === 'works'
                ? 'bg-[#2B1450] text-[#A3E635]'
                : 'text-slate-700 dark:text-purple-200 hover:text-[#2B1450] dark:hover:text-white'
            }`}
          >
            Trabalhos ({schoolworks.length})
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-md">
          <Search className="w-4 h-4 text-slate-400 dark:text-purple-300 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              mode === 'summaries'
                ? 'Buscar por título ou palavra-chave...'
                : 'Buscar por título, tema ou disciplina...'
            }
            className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#1B1033] text-base sm:text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#84CC16]"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-12 flex items-center justify-center gap-3 text-sm text-slate-600 dark:text-purple-200">
          <ZumbizinhoMascot className="w-10 h-10" animated />
          <span>Buscando seus arquivos no laboratório...</span>
        </div>
      ) : mode === 'summaries' ? (
        filteredSummaries.length === 0 ? (
          renderEmptyState(true)
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filteredSummaries.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm hover:border-[#84CC16] transition-all"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-[#2B1450] flex items-center justify-center shrink-0 mt-0.5">
                    <CuteBrainIcon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenSummary(item)}
                      className="font-display font-bold text-base text-[#0F172A] dark:text-white hover:text-[#65A30D] dark:hover:text-[#A3E635] text-left truncate block max-w-full cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-purple-300/80">
                      {formatDatePtBr(item.createdAt)} ·{' '}
                      {item.levelOption === 'fundamental'
                        ? 'Ensino Fundamental'
                        : item.levelOption === 'superior'
                        ? 'Ensino Superior'
                        : 'Ensino Médio'}{' '}
                      · {item.keywords.slice(0, 3).join(', ') || 'Resumo'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenSummary(item)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Abrir / Editar
                  </button>

                  <button
                    type="button"
                    onClick={() => exportSummaryToPdf(item)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => onConvertToWork(item)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#2B1450] text-[#A3E635] text-xs font-bold hover:bg-[#3B1D6A] active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    Gerar trabalho
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({ id: item.id, title: item.title, type: 'summary' })
                    }
                    aria-label={`Excluir ${item.title}`}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-500 dark:text-purple-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="sm:hidden">Excluir</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : filteredWorks.length === 0 ? (
        renderEmptyState(false)
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredWorks.map((work) => (
            <div
              key={work.id}
              className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm hover:border-[#84CC16] transition-all"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-lime-100 dark:bg-lime-950/50 text-[#4D7C0F] dark:text-[#A3E635] flex items-center justify-center shrink-0 mt-0.5">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenWork(work)}
                    className="font-display font-bold text-base text-[#0F172A] dark:text-white hover:text-[#65A30D] dark:hover:text-[#A3E635] text-left truncate block max-w-full cursor-pointer"
                  >
                    {work.title}
                  </button>
                  <p className="text-xs text-slate-500 dark:text-purple-300/80">
                    {formatDatePtBr(work.createdAt)} · {work.subject || 'Sem disciplina'} ·{' '}
                    {work.abntFormatted ? 'Padrão ABNT' : 'Padrão simples'} ({work.fontFamily})
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenWork(work)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir / Editar
                </button>

                <button
                  type="button"
                  onClick={() => exportSchoolworkToPdf(work)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#2B1450] text-white text-xs font-bold hover:bg-[#3B1D6A] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#A3E635]" />
                  PDF
                </button>

                <button
                  type="button"
                  onClick={() => void exportSchoolworkToDocx(work)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#84CC16] text-[#0F172A] text-xs font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  DOCX
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete({ id: work.id, title: work.title, type: 'work' })
                  }
                  aria-label={`Excluir ${work.title}`}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-500 dark:text-purple-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span className="sm:hidden">Excluir</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirmation Modal before Delete */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#1B1033] border border-purple-200 dark:border-purple-700 rounded-t-[28px] sm:rounded-3xl max-w-md w-full p-5 sm:p-6 pb-safe space-y-4 shadow-2xl">
            <div
              aria-hidden="true"
              className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-purple-700/80 mx-auto sm:hidden"
            />
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                  Confirmar exclusão
                </h3>
                <p className="text-sm text-slate-600 dark:text-purple-200/80 mt-1">
                  Tem certeza que deseja excluir{' '}
                  <strong className="text-[#0F172A] dark:text-white">&ldquo;{confirmDelete.title}&rdquo;</strong>?
                  Esta ação não pode ser desfeita.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="min-h-[46px] px-4 py-2 rounded-2xl border border-purple-200 dark:border-purple-700 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

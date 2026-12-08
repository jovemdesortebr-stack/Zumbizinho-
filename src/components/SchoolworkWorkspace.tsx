import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  FlaskConical,
  GraduationCap,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { createSchoolworkRecord, updateSchoolworkRecord } from '../services/firestoreService';
import type {
  AbntFont,
  EducationLevel,
  SchoolworkData,
  SummaryData,
  UserProfile,
} from '../types';
import { PLAN_LIMITS } from '../types';
import {
  type AbntMarginsMm,
  DEFAULT_ABNT_MARGINS_MM,
  exportSchoolworkToDocx,
  exportSchoolworkToPdf,
  formatDatePtBr,
  schoolworkToPlainText,
} from '../utils/exportDocuments';
import { CuteBrainIcon, ZumbizinhoMascot } from './ZumbizinhoMascot';

interface SchoolworkWorkspaceProps {
  user: User | null;
  profile: UserProfile | null;
  summaries: SummaryData[];
  prefillSummary: SummaryData | null;
  activeWork: SchoolworkData | null;
  onWorkChange: (work: SchoolworkData | null) => void;
  onSavedToLibrary: () => void;
  onOpenAuth: () => void;
  onGoToPlans: () => void;
}

export function SchoolworkWorkspace({
  user,
  profile,
  summaries,
  prefillSummary,
  activeWork,
  onWorkChange,
  onSavedToLibrary,
  onOpenAuth,
  onGoToPlans,
}: SchoolworkWorkspaceProps) {
  const [studentName, setStudentName] = useState(profile?.displayName || '');
  const [institutionName, setInstitutionName] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [city, setCity] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [levelOption, setLevelOption] = useState<EducationLevel>(profile?.educationLevel || 'medio');

  const [abntFormatted, setAbntFormatted] = useState(true);
  const [fontFamily, setFontFamily] = useState<AbntFont>('Arial');
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [marginsCm, setMarginsCm] = useState({ top: 3, left: 3, right: 2, bottom: 2 });

  const [selectedSummaryId, setSelectedSummaryId] = useState('');
  const [sourceContent, setSourceContent] = useState('');

  const [loading, setLoading] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const [viewMode, setViewMode] = useState<'preview' | 'edit'>('preview');
  const [draftWork, setDraftWork] = useState<SchoolworkData | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [refiningAction, setRefiningAction] = useState<'grammar' | 'deepen' | 'formal' | null>(null);

  useEffect(() => {
    if (profile?.displayName && !studentName) {
      setStudentName(profile.displayName);
    }
  }, [profile?.displayName, studentName]);

  useEffect(() => {
    if (prefillSummary) {
      setSelectedSummaryId(prefillSummary.id);
      setTopic(prefillSummary.title);
      setLevelOption(prefillSummary.levelOption);
      const composed = [
        `Título: ${prefillSummary.title}`,
        `Introdução: ${prefillSummary.introduction}`,
        `Principais pontos:\n${prefillSummary.keyPoints.map((p) => `- ${p}`).join('\n')}`,
        `Desenvolvimento:\n${prefillSummary.development}`,
        `Conclusão: ${prefillSummary.conclusion}`,
      ].join('\n\n');
      setSourceContent(composed);
    }
  }, [prefillSummary]);

  useEffect(() => {
    if (activeWork) {
      setDraftWork(activeWork);
      setViewMode('preview');
    }
  }, [activeWork]);

  const currentPlan = profile?.plan === 'premium' ? 'premium' : 'free';
  const limits = PLAN_LIMITS[currentPlan];

  const marginsMm: AbntMarginsMm = {
    top: Math.max(10, Math.min(50, marginsCm.top * 10)),
    left: Math.max(10, Math.min(50, marginsCm.left * 10)),
    right: Math.max(10, Math.min(50, marginsCm.right * 10)),
    bottom: Math.max(10, Math.min(50, marginsCm.bottom * 10)),
  };

  const handleSelectSavedSummary = (id: string) => {
    setSelectedSummaryId(id);
    const found = summaries.find((s) => s.id === id);
    if (!found) return;
    if (!topic) setTopic(found.title);
    setLevelOption(found.levelOption);
    setSourceContent(
      [
        `Título: ${found.title}`,
        `Introdução: ${found.introduction}`,
        `Principais pontos:\n${found.keyPoints.map((p) => `- ${p}`).join('\n')}`,
        `Desenvolvimento:\n${found.development}`,
        `Conclusão: ${found.conclusion}`,
      ].join('\n\n')
    );
  };

  const handleGenerateWork = async () => {
    setErrorMsg('');
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!user.emailVerified) {
      setErrorMsg('Confirme seu e-mail antes de criar trabalhos (ou entre com sua conta Google).');
      return;
    }
    if (profile && profile.worksCount >= limits.maxWorksPerMonth) {
      setErrorMsg(
        `Você atingiu o limite de ${limits.maxWorksPerMonth} trabalhos do Plano Gratuito. Veja os planos para ampliar sua cota.`
      );
      return;
    }

    if (!topic.trim() && !sourceContent.trim()) {
      setErrorMsg('Informe o tema do trabalho ou cole um conteúdo/resumo base.');
      return;
    }

    setLoading(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/schoolwork', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          topic: topic.trim(),
          subject: subject.trim(),
          levelOption,
          sourceContent: sourceContent.trim(),
        }),
      });

      const data = (await res.json()) as {
        title?: string;
        introduction?: string;
        sections?: Array<{ heading: string; content: string }>;
        keyConcepts?: Array<{ term: string; explanation: string }>;
        conclusion?: string;
        references?: string[];
        message?: string;
      };

      if (!res.ok) {
        throw new Error(data.message || 'Erro ao gerar trabalho escolar.');
      }

      const saved = await createSchoolworkRecord(user.uid, profile?.worksCount || 0, {
        title: data.title || topic.trim() || 'Trabalho Escolar',
        studentName: studentName.trim(),
        institutionName: institutionName.trim(),
        teacherName: teacherName.trim(),
        subject: subject.trim(),
        topic: topic.trim() || data.title || 'Trabalho Escolar',
        city: city.trim(),
        year: year.trim() || String(new Date().getFullYear()),
        levelOption,
        abntFormatted,
        fontFamily,
        introduction: data.introduction || '',
        sections: data.sections || [],
        keyConcepts: data.keyConcepts || [],
        conclusion: data.conclusion || '',
        references: data.references || [],
        sourceSummaryId: selectedSummaryId || undefined,
      });

      onWorkChange(saved);
      setDraftWork(saved);
      setViewMode('preview');
      onSavedToLibrary();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível criar o trabalho escolar. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!user || !draftWork) return;
    setSavingEdit(true);
    setErrorMsg('');
    try {
      await updateSchoolworkRecord(user.uid, draftWork.id, {
        title: draftWork.title,
        studentName: draftWork.studentName,
        institutionName: draftWork.institutionName,
        teacherName: draftWork.teacherName,
        subject: draftWork.subject,
        topic: draftWork.topic,
        city: draftWork.city,
        year: draftWork.year,
        levelOption: draftWork.levelOption,
        abntFormatted: draftWork.abntFormatted,
        fontFamily: draftWork.fontFamily,
        introduction: draftWork.introduction,
        sections: draftWork.sections,
        keyConcepts: draftWork.keyConcepts,
        conclusion: draftWork.conclusion,
        references: draftWork.references,
      });
      onWorkChange(draftWork);
      setViewMode('preview');
      onSavedToLibrary();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar alterações do trabalho.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRefineWork = async (action: 'grammar' | 'deepen' | 'formal') => {
    const target = draftWork || activeWork;
    if (!target || refiningAction) return;
    setErrorMsg('');
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!user.emailVerified) {
      setErrorMsg('Confirme seu e-mail ou entre com o Google para aprimorar trabalhos.');
      return;
    }

    setRefiningAction(action);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/gemini/refine-schoolwork', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action,
          levelOption: target.levelOption,
          title: target.title,
          introduction: target.introduction,
          sections: target.sections,
          keyConcepts: target.keyConcepts,
          conclusion: target.conclusion,
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        introduction?: string;
        sections?: Array<{ heading: string; content: string }>;
        keyConcepts?: Array<{ term: string; explanation: string }>;
        conclusion?: string;
        message?: string;
      };
      if (!res.ok) {
        throw new Error(data.message || 'Não foi possível aprimorar o trabalho.');
      }

      const updated: SchoolworkData = {
        ...target,
        title: data.title || target.title,
        introduction: data.introduction || target.introduction,
        sections: data.sections || target.sections,
        keyConcepts: data.keyConcepts || target.keyConcepts,
        conclusion: data.conclusion || target.conclusion,
      };

      await updateSchoolworkRecord(user.uid, updated.id, {
        title: updated.title,
        studentName: updated.studentName,
        institutionName: updated.institutionName,
        teacherName: updated.teacherName,
        subject: updated.subject,
        topic: updated.topic,
        city: updated.city,
        year: updated.year,
        levelOption: updated.levelOption,
        abntFormatted: updated.abntFormatted,
        fontFamily: updated.fontFamily,
        introduction: updated.introduction,
        sections: updated.sections,
        keyConcepts: updated.keyConcepts,
        conclusion: updated.conclusion,
        references: updated.references,
      });

      setDraftWork(updated);
      onWorkChange(updated);
      onSavedToLibrary();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao aprimorar o trabalho com Gemini.'
      );
    } finally {
      setRefiningAction(null);
    }
  };

  const handleCopyWork = async () => {
    const target = draftWork || activeWork;
    if (!target) return;
    try {
      await navigator.clipboard.writeText(schoolworkToPlainText(target));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Não foi possível copiar automaticamente.');
    }
  };

  const handleDownloadDocx = async () => {
    const target = draftWork || activeWork;
    if (!target) return;
    setExportingDocx(true);
    try {
      await exportSchoolworkToDocx(
        target,
        target.abntFormatted ? marginsMm : DEFAULT_ABNT_MARGINS_MM,
        includePageNumbers
      );
    } catch {
      setErrorMsg('Erro ao gerar o arquivo DOCX.');
    } finally {
      setExportingDocx(false);
    }
  };

  const currentWork = draftWork || activeWork;

  const inputClass =
    'w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] text-base sm:text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#84CC16]';

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#65A30D] dark:text-[#A3E635] mb-1 flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4" />
            Criador de Trabalhos Escolares
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
            Monte um trabalho completo e apresentável
          </h1>
          <p className="text-sm text-slate-600 dark:text-purple-200/80 mt-1">
            Preencha apenas os dados que precisar. O resultado final mantém leitura séria e organizada para entrega.
          </p>
        </div>

        {profile && (
          <div className="text-xs text-slate-600 dark:text-purple-200 flex items-center gap-3">
            <span className="font-mono-tabular">
              {profile.worksCount}/{limits.maxWorksPerMonth} trabalhos usados
            </span>
            {profile.plan === 'free' && (
              <button
                type="button"
                onClick={onGoToPlans}
                className="font-bold text-[#65A30D] dark:text-[#A3E635] hover:underline cursor-pointer"
              >
                Ver planos
              </button>
            )}
          </div>
        )}
      </div>

      {/* Form + ABNT Options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 sm:p-7 space-y-6 shadow-sm">
          <div className="flex items-center gap-2.5">
            <CuteBrainIcon className="w-6 h-6" />
            <h2 className="font-display font-bold text-lg text-[#0F172A] dark:text-white">
              Dados da capa e conteúdo
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Nome completo do aluno (opcional)
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Ex.: Lucas Ferreira Silva"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Escola ou faculdade (opcional)
              </label>
              <input
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder="Ex.: Colégio Estadual Pedro II"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Professor(a) (opcional)
              </label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="Ex.: Prof.ª Helena Santos"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Matéria ou disciplina (opcional)
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex.: Biologia, História, Direito"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Tema do trabalho
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ex.: Impactos da Revolução Industrial na Sociedade"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Cidade (opcional)
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex.: Belo Horizonte"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Ano (opcional)
              </label>
              <input
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2026"
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200">
              Nível de ensino
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'fundamental' as const, label: 'Fundamental' },
                { id: 'medio' as const, label: 'Médio' },
                { id: 'superior' as const, label: 'Superior' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLevelOption(opt.id)}
                  className={`min-h-[44px] py-2.5 px-2 sm:px-3 rounded-2xl text-xs font-bold border transition-colors cursor-pointer ${
                    levelOption === opt.id
                      ? 'bg-[#2B1450] text-[#A3E635] border-[#84CC16]'
                      : 'bg-white dark:bg-[#120A24] text-slate-700 dark:text-purple-200 border-purple-200 dark:border-purple-800/60 hover:bg-purple-50 dark:hover:bg-[#241442]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {summaries.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200">
                Usar um resumo salvo como base (opcional)
              </label>
              <select
                value={selectedSummaryId}
                onChange={(e) => handleSelectSavedSummary(e.target.value)}
                className={inputClass}
              >
                <option value="">Selecionar resumo do histórico...</option>
                {summaries.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200">
              Texto base, resumo ou orientações do professor (opcional)
            </label>
            <textarea
              rows={6}
              value={sourceContent}
              onChange={(e) => setSourceContent(e.target.value)}
              placeholder="Cole o resumo, anotações ou fontes verificáveis para estruturar o trabalho..."
              className="w-full rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] p-3.5 text-base sm:text-sm text-[#0F172A] dark:text-white leading-relaxed focus:outline-none focus:border-[#84CC16]"
            />
          </div>
        </div>

        {/* Right: ABNT-inspired Formatting & Generate */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 sm:p-7 space-y-5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <FlaskConical className="w-5 h-5 text-[#65A30D] dark:text-[#A3E635]" />
              <div>
                <h2 className="font-display font-bold text-lg text-[#0F172A] dark:text-white">
                  Padrão de formatação
                </h2>
                <p className="text-xs text-slate-500 dark:text-purple-300">
                  Papel A4, fonte 12, espaçamento 1,5 e capa organizada
                </p>
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-purple-50/50 dark:bg-[#120A24] cursor-pointer">
              <input
                type="checkbox"
                checked={abntFormatted}
                onChange={(e) => setAbntFormatted(e.target.checked)}
                className="mt-1 accent-[#65A30D]"
              />
              <div>
                <p className="text-sm font-bold text-[#0F172A] dark:text-white">
                  Formatação acadêmica inspirada na ABNT
                </p>
                <p className="text-xs text-slate-600 dark:text-purple-200/80 mt-0.5 leading-relaxed">
                  Aplica papel A4, texto justificado, tamanho 12, espaçamento 1,5 e margens configuráveis. Confira eventuais normas específicas da sua instituição antes da entrega.
                </p>
              </div>
            </label>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200">
                Fonte do documento
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Arial', 'Times New Roman'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFontFamily(f)}
                    className={`min-h-[44px] py-2.5 px-3 rounded-2xl text-xs font-bold border transition-colors cursor-pointer ${
                      fontFamily === f
                        ? 'bg-[#2B1450] text-[#A3E635] border-[#84CC16]'
                        : 'bg-white dark:bg-[#120A24] text-slate-700 dark:text-purple-200 border-purple-200 dark:border-purple-800/60 hover:bg-purple-50 dark:hover:bg-[#241442]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200">
                Margens em centímetros (Padrão ABNT: 3 / 3 / 2 / 2 cm)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-2">
                {[
                  { key: 'top' as const, label: 'Sup.' },
                  { key: 'left' as const, label: 'Esq.' },
                  { key: 'bottom' as const, label: 'Inf.' },
                  { key: 'right' as const, label: 'Dir.' },
                ].map((m) => (
                  <div key={m.key}>
                    <span className="block text-[11px] text-slate-500 dark:text-purple-300 mb-1">
                      {m.label}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step={0.5}
                      value={marginsCm[m.key]}
                      onChange={(e) =>
                        setMarginsCm((prev) => ({
                          ...prev,
                          [m.key]: Number(e.target.value) || 2,
                        }))
                      }
                      className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-purple-200 dark:border-purple-700 bg-white dark:bg-[#120A24] text-base sm:text-xs font-mono-tabular text-[#0F172A] dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <label className="min-h-[44px] flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-purple-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includePageNumbers}
                onChange={(e) => setIncludePageNumbers(e.target.checked)}
                className="w-4 h-4 accent-[#65A30D]"
              />
              Incluir numeração de páginas a partir do conteúdo
            </label>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {loading ? (
              <div className="rounded-2xl bg-[#2B1450] text-white p-5 flex items-center gap-4">
                <ZumbizinhoMascot className="w-12 h-12 shrink-0" animated />
                <div>
                  <p className="font-display font-bold text-sm text-[#A3E635]">
                    Resumo saindo do laboratório!
                  </p>
                  <p className="text-xs text-purple-200">
                    Montando capa e seções do seu trabalho escolar...
                  </p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGenerateWork}
                className="w-full min-h-[50px] inline-flex items-center justify-center gap-2.5 px-5 py-4 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all shadow-sm cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" />
                Gerar trabalho escolar
              </button>
            )}
          </div>

          <div className="bg-[#2B1450] text-purple-100 border border-purple-700/60 rounded-3xl p-5 flex items-center gap-4">
            <ZumbizinhoMascot className="w-14 h-14 shrink-0" />
            <p className="text-xs leading-relaxed">
              Referências bibliográficas aparecem somente quando há fontes identificadas no conteúdo enviado. Nenhuma citação é inventada.
            </p>
          </div>
        </div>
      </div>

      {/* Generated Schoolwork Preview & Editor (Clean professional sheets) */}
      {currentWork && (
        <section className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-4 sm:p-8 space-y-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-purple-100 dark:border-purple-800/60">
            <div>
              <p className="text-xs text-slate-500 dark:text-purple-300">
                Trabalho gerado · {formatDatePtBr(currentWork.createdAt)} · {currentWork.fontFamily} 12pt
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white">
                {currentWork.title}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setViewMode((prev) => (prev === 'preview' ? 'edit' : 'preview'))
                }
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                {viewMode === 'preview' ? (
                  <>
                    <Edit3 className="w-3.5 h-3.5" />
                    Editar documento
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    Visualizar
                  </>
                )}
              </button>

              {viewMode === 'edit' && (
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={handleSaveEdits}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#84CC16] text-[#0F172A] text-xs font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                >
                  {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Salvar alterações
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyWork}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#65A30D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado!' : 'Copiar conteúdo'}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={handleGenerateWork}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Gerar nova versão
              </button>

              <button
                type="button"
                onClick={() =>
                  exportSchoolworkToPdf(
                    currentWork,
                    currentWork.abntFormatted ? marginsMm : DEFAULT_ABNT_MARGINS_MM,
                    includePageNumbers
                  )
                }
                className="min-h-[46px] sm:min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-[#2B1450] text-white text-xs font-bold hover:bg-[#3B1D6A] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#A3E635]" />
                Baixar PDF
              </button>

              <button
                type="button"
                disabled={exportingDocx}
                onClick={handleDownloadDocx}
                className="min-h-[46px] sm:min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-[#84CC16] text-[#0F172A] text-xs font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {exportingDocx ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                Baixar DOCX
              </button>
            </div>
          </div>

          {/* One-Tap Gemini Refinement Bar */}
          <div className="rounded-2xl border border-purple-200/80 dark:border-purple-800/60 bg-purple-50/60 dark:bg-[#120A24] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#2B1450] dark:text-[#A3E635]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Aprimorar este trabalho com Gemini:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'grammar' as const, label: 'Revisar gramática e fluidez' },
                { id: 'deepen' as const, label: 'Aprofundar tópicos' },
                { id: 'formal' as const, label: 'Tom mais acadêmico' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(refiningAction)}
                  onClick={() => void handleRefineWork(opt.id)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#1B1033] text-xs font-semibold text-slate-700 dark:text-purple-100 hover:border-[#84CC16] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
                >
                  {refiningAction === opt.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* PREVIEW MODE (Clean White A4 Paper Sheets) */}
          {viewMode === 'preview' && (
            <div
              className="bg-slate-100 dark:bg-[#120A24] rounded-2xl p-2.5 sm:p-8 space-y-6 sm:space-y-8"
              style={{
                fontFamily:
                  currentWork.fontFamily === 'Times New Roman'
                    ? '"Times New Roman", Times, serif'
                    : 'Arial, Helvetica, sans-serif',
              }}
            >
              <div className="bg-white border border-slate-300 max-w-[794px] mx-auto min-h-[380px] sm:min-h-[560px] p-5 sm:p-14 flex flex-col justify-between text-center text-slate-900">
                <div className="space-y-4">
                  {currentWork.institutionName && (
                    <p className="text-sm font-bold tracking-wide uppercase">
                      {currentWork.institutionName}
                    </p>
                  )}
                  {currentWork.studentName && (
                    <p className="text-sm uppercase pt-4">
                      {currentWork.studentName}
                    </p>
                  )}
                </div>

                <div className="space-y-3 py-8 sm:py-12">
                  <h3 className="text-base sm:text-xl font-bold uppercase">
                    {currentWork.title}
                  </h3>
                  {currentWork.subject && (
                    <p className="text-sm text-slate-700">
                      Disciplina: {currentWork.subject}
                    </p>
                  )}
                  {currentWork.teacherName && (
                    <p className="text-sm text-slate-700">
                      Professor(a): {currentWork.teacherName}
                    </p>
                  )}
                </div>

                <div className="space-y-1 text-sm">
                  {currentWork.city && <p className="uppercase">{currentWork.city}</p>}
                  {currentWork.year && <p>{currentWork.year}</p>}
                </div>
              </div>

              <div className="bg-white border border-slate-300 max-w-[794px] mx-auto p-5 sm:p-14 space-y-6 text-slate-900 text-sm sm:text-[15px] leading-[1.65]">
                {includePageNumbers && (
                  <div className="text-right text-xs text-slate-500">2</div>
                )}

                <div className="space-y-2">
                  <h4 className="font-bold uppercase text-sm">1. Introdução</h4>
                  <p className={currentWork.abntFormatted ? 'text-justify whitespace-pre-line' : 'whitespace-pre-line'}>
                    {currentWork.introduction}
                  </p>
                </div>

                {currentWork.sections.map((sec, idx) => (
                  <div key={idx} className="space-y-2">
                    <h4 className="font-bold uppercase text-sm">
                      {idx + 2}. {sec.heading}
                    </h4>
                    <p className={currentWork.abntFormatted ? 'text-justify whitespace-pre-line' : 'whitespace-pre-line'}>
                      {sec.content}
                    </p>
                  </div>
                ))}

                {currentWork.keyConcepts.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-bold uppercase text-sm">
                      {currentWork.sections.length + 2}. Principais Conceitos
                    </h4>
                    <div className="space-y-2">
                      {currentWork.keyConcepts.map((c, idx) => (
                        <p key={idx} className={currentWork.abntFormatted ? 'text-justify' : ''}>
                          <strong>{c.term}:</strong> {c.explanation}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="font-bold uppercase text-sm">
                    {currentWork.sections.length + (currentWork.keyConcepts.length > 0 ? 3 : 2)}. Conclusão
                  </h4>
                  <p className={currentWork.abntFormatted ? 'text-justify whitespace-pre-line' : 'whitespace-pre-line'}>
                    {currentWork.conclusion}
                  </p>
                </div>

                {currentWork.references.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h4 className="font-bold uppercase text-sm">
                      Referências Bibliográficas
                    </h4>
                    <ul className="space-y-1.5 text-left">
                      {currentWork.references.map((ref, idx) => (
                        <li key={idx}>{ref}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* EDIT MODE */}
          {viewMode === 'edit' && draftWork && (
            <div className="space-y-6 max-w-4xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1">
                    Título do trabalho
                  </label>
                  <input
                    type="text"
                    value={draftWork.title}
                    onChange={(e) => setDraftWork({ ...draftWork, title: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1">
                    Nome do aluno
                  </label>
                  <input
                    type="text"
                    value={draftWork.studentName}
                    onChange={(e) => setDraftWork({ ...draftWork, studentName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1">
                    Instituição
                  </label>
                  <input
                    type="text"
                    value={draftWork.institutionName}
                    onChange={(e) => setDraftWork({ ...draftWork, institutionName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1">
                    Disciplina
                  </label>
                  <input
                    type="text"
                    value={draftWork.subject}
                    onChange={(e) => setDraftWork({ ...draftWork, subject: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1">
                  Introdução
                </label>
                <textarea
                  rows={5}
                  value={draftWork.introduction}
                  onChange={(e) => setDraftWork({ ...draftWork, introduction: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">Tópicos de desenvolvimento</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftWork({
                        ...draftWork,
                        sections: [
                          ...draftWork.sections,
                          { heading: 'Novo tópico', content: '' },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-100 dark:bg-[#241442] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar tópico
                  </button>
                </div>

                {draftWork.sections.map((sec, idx) => (
                  <div key={idx} className="p-4 rounded-2xl border border-purple-200 dark:border-purple-700/70 space-y-3 bg-purple-50/40 dark:bg-[#120A24]">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sec.heading}
                        onChange={(e) => {
                          const next = [...draftWork.sections];
                          next[idx] = { ...sec, heading: e.target.value };
                          setDraftWork({ ...draftWork, sections: next });
                        }}
                        className={`${inputClass} font-semibold`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftWork({
                            ...draftWork,
                            sections: draftWork.sections.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label="Remover tópico"
                        className="w-11 h-11 flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-xl shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={5}
                      value={sec.content}
                      onChange={(e) => {
                        const next = [...draftWork.sections];
                        next[idx] = { ...sec, content: e.target.value };
                        setDraftWork({ ...draftWork, sections: next });
                      }}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1">
                  Conclusão
                </label>
                <textarea
                  rows={5}
                  value={draftWork.conclusion}
                  onChange={(e) => setDraftWork({ ...draftWork, conclusion: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

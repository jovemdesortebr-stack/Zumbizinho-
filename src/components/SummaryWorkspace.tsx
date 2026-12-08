import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  FileUp,
  FlaskConical,
  GraduationCap,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createSummaryRecord, updateSummaryRecord } from '../services/firestoreService';
import type {
  EducationLevel,
  LanguageTone,
  SourceType,
  SummaryData,
  SummarySize,
  UserProfile,
} from '../types';
import { PLAN_LIMITS } from '../types';
import { exportSummaryToPdf, formatDatePtBr, summaryToPlainText } from '../utils/exportDocuments';
import { CameraCaptureModal } from './CameraCaptureModal';
import { GeminiStudyKit } from './GeminiStudyKit';
import { CuteBrainIcon, ZumbizinhoMascot } from './ZumbizinhoMascot';

interface SummaryWorkspaceProps {
  user: User | null;
  profile: UserProfile | null;
  activeSummary: SummaryData | null;
  preferredMode?: SourceType;
  onSummaryChange: (summary: SummaryData | null) => void;
  onSavedToLibrary: () => void;
  onConvertToSchoolwork: (summary: SummaryData) => void;
  onOpenAuth: () => void;
  onGoToPlans: () => void;
}

interface PhotoItem {
  id: string;
  file: File;
  previewUrl: string;
}

export function SummaryWorkspace({
  user,
  profile,
  activeSummary,
  preferredMode = 'photos',
  onSummaryChange,
  onSavedToLibrary,
  onConvertToSchoolwork,
  onOpenAuth,
  onGoToPlans,
}: SummaryWorkspaceProps) {
  const [inputMode, setInputMode] = useState<SourceType>(preferredMode);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [textInput, setTextInput] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);

  useEffect(() => {
    setInputMode(preferredMode);
  }, [preferredMode]);

  const [sizeOption, setSizeOption] = useState<SummarySize>('medium');
  const [toneOption, setToneOption] = useState<LanguageTone>('simple');
  const [levelOption, setLevelOption] = useState<EducationLevel>(profile?.educationLevel || 'medio');

  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [labImgError, setLabImgError] = useState(false);

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editDraft, setEditDraft] = useState<SummaryData | null>(null);
  const [newKeyPoint, setNewKeyPoint] = useState('');
  const [newKeyword, setNewKeyword] = useState('');

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCamInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeSummary) {
      setEditDraft(activeSummary);
      setIsEditing(false);
    }
  }, [activeSummary]);

  const currentPlan = profile?.plan === 'premium' ? 'premium' : 'free';
  const limits = PLAN_LIMITS[currentPlan];

  const handleAddPhotos = (incomingFiles: FileList | File[] | null) => {
    if (!incomingFiles) return;
    setErrorMsg('');
    const list = Array.from(incomingFiles);
    const remainingSlots = limits.maxPhotosPerRequest - photos.length;
    if (remainingSlots <= 0) {
      setErrorMsg(`Você pode enviar até ${limits.maxPhotosPerRequest} imagens por resumo no seu plano atual.`);
      return;
    }

    const accepted: PhotoItem[] = [];
    for (const file of list.slice(0, remainingSlots)) {
      if (!file.type.startsWith('image/')) {
        setErrorMsg('Selecione apenas arquivos de imagem (JPG, PNG, WEBP).');
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        setErrorMsg('Cada imagem deve ter no máximo 15 MB.');
        continue;
      }
      accepted.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }
    setPhotos((prev) => [...prev, ...accepted]);
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSelectDocument = (files: FileList | null) => {
    setErrorMsg('');
    if (!files || files.length === 0) return;
    const file = files[0];
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowedExt = ['pdf', 'docx', 'txt', 'md', 'csv'];
    if (!allowedExt.includes(ext)) {
      setErrorMsg('Formato não suportado. Selecione um arquivo PDF, DOCX ou TXT.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('O documento deve ter no máximo 15 MB.');
      return;
    }
    setDocFile(file);
  };

  const handleGenerateSummary = async () => {
    setErrorMsg('');
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!user.emailVerified) {
      setErrorMsg('Confirme seu e-mail antes de gerar resumos (ou entre com sua conta Google).');
      return;
    }
    if (profile && profile.summariesCount >= limits.maxSummariesPerMonth) {
      setErrorMsg(
        `Você atingiu o limite de ${limits.maxSummariesPerMonth} resumos do Plano Gratuito. Veja os planos disponíveis para ampliar sua cota.`
      );
      return;
    }

    if (inputMode === 'photos' && photos.length === 0) {
      setErrorMsg('Adicione ou fotografe pelo menos uma página para resumir.');
      return;
    }
    if (inputMode === 'text' && textInput.trim().length < 20) {
      setErrorMsg('Cole ou digite um texto com pelo menos 20 caracteres.');
      return;
    }
    if (inputMode === 'text' && textInput.length > limits.maxInputChars) {
      setErrorMsg(
        `Seu texto ultrapassa o limite de ${limits.maxInputChars.toLocaleString('pt-BR')} caracteres do seu plano.`
      );
      return;
    }
    if (inputMode === 'document' && !docFile) {
      setErrorMsg('Selecione um arquivo PDF, DOCX ou TXT para analisar.');
      return;
    }

    setLoading(true);
    try {
      const idToken = await user.getIdToken();
      const formData = new FormData();
      formData.append('sizeOption', sizeOption);
      formData.append('toneOption', toneOption);
      formData.append('levelOption', levelOption);

      if (inputMode === 'photos') {
        photos.forEach((p) => formData.append('files', p.file));
      } else if (inputMode === 'document' && docFile) {
        formData.append('files', docFile);
      } else {
        formData.append('text', textInput.trim());
      }

      const res = await fetch('/api/summarize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
        body: formData,
      });

      const data = (await res.json()) as {
        title?: string;
        introduction?: string;
        keyPoints?: string[];
        development?: string;
        conclusion?: string;
        keywords?: string[];
        message?: string;
      };

      if (!res.ok) {
        throw new Error(data.message || 'Erro ao processar resumo.');
      }

      const snippet =
        inputMode === 'text'
          ? textInput.trim().slice(0, 240)
          : inputMode === 'document'
          ? docFile?.name || 'Documento'
          : `${photos.length} página(s) fotografada(s)`;

      const saved = await createSummaryRecord(user.uid, profile?.summariesCount || 0, {
        title: data.title || 'Resumo de Estudos',
        introduction: data.introduction || '',
        keyPoints: data.keyPoints || [],
        development: data.development || '',
        conclusion: data.conclusion || '',
        keywords: data.keywords || [],
        sourceType: inputMode,
        sourceSnippet: snippet,
        sizeOption,
        toneOption,
        levelOption,
      });

      onSummaryChange(saved);
      setEditDraft(saved);
      setIsEditing(false);
      onSavedToLibrary();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o resumo. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!user || !editDraft) return;
    setSavingEdit(true);
    setErrorMsg('');
    try {
      await updateSummaryRecord(user.uid, editDraft.id, {
        title: editDraft.title,
        introduction: editDraft.introduction,
        keyPoints: editDraft.keyPoints,
        development: editDraft.development,
        conclusion: editDraft.conclusion,
        keywords: editDraft.keywords,
      });
      onSummaryChange(editDraft);
      setIsEditing(false);
      onSavedToLibrary();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar alterações.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCopy = async () => {
    const target = isEditing && editDraft ? editDraft : activeSummary;
    if (!target) return;
    try {
      await navigator.clipboard.writeText(summaryToPlainText(target));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Não foi possível copiar automaticamente neste navegador.');
    }
  };

  const displayedSummary = isEditing && editDraft ? editDraft : activeSummary;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#65A30D] dark:text-[#A3E635] mb-1 flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5" />
            Laboratório de Resumos
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
            Envie seu material de estudo
          </h1>
          <p className="text-sm text-slate-600 dark:text-purple-200/80 mt-1">
            Bora devorar esse conteúdo? Escolha fotos, texto ou documentos.
          </p>
        </div>

        {profile && (
          <div className="text-xs text-slate-600 dark:text-purple-200 flex items-center gap-3">
            <span className="font-mono-tabular">
              {profile.summariesCount}/{limits.maxSummariesPerMonth} resumos usados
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

      {/* Input Panel + Config */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 3 Input Methods */}
        <div className="lg:col-span-7 bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 sm:p-7 space-y-6 shadow-sm">
          {/* Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Forma de envio do conteúdo"
            className="grid grid-cols-3 gap-1.5 p-1.5 bg-purple-100/70 dark:bg-[#120A24] rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'photos'}
              onClick={() => setInputMode('photos')}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                inputMode === 'photos'
                  ? 'bg-[#2B1450] text-[#A3E635] shadow-xs'
                  : 'text-slate-700 dark:text-purple-200 hover:text-[#2B1450] dark:hover:text-white'
              }`}
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>Fotos</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'text'}
              onClick={() => setInputMode('text')}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                inputMode === 'text'
                  ? 'bg-[#2B1450] text-[#A3E635] shadow-xs'
                  : 'text-slate-700 dark:text-purple-200 hover:text-[#2B1450] dark:hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Texto</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'document'}
              onClick={() => setInputMode('document')}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                inputMode === 'document'
                  ? 'bg-[#2B1450] text-[#A3E635] shadow-xs'
                  : 'text-slate-700 dark:text-purple-200 hover:text-[#2B1450] dark:hover:text-white'
              }`}
            >
              <FileUp className="w-4 h-4 shrink-0" />
              <span>Docs</span>
            </button>
          </div>

          {/* Option 1: Photos */}
          {inputMode === 'photos' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setCameraModalOpen(true)}
                  className="min-h-[48px] flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-2xl bg-[#2B1450] text-white text-sm font-bold hover:bg-[#3B1D6A] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#A3E635]" />
                  Abrir câmera ao vivo
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[48px] flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-purple-50/70 dark:bg-[#120A24] text-[#2B1450] dark:text-purple-100 text-sm font-bold hover:border-[#84CC16] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-[#65A30D] dark:text-[#A3E635]" />
                  Selecionar da galeria
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-purple-300">
                <button
                  type="button"
                  onClick={() => nativeCamInputRef.current?.click()}
                  className="min-h-[44px] inline-flex items-center text-[#2B1450] dark:text-[#A3E635] font-semibold hover:underline cursor-pointer"
                >
                  Ou usar câmera nativa do celular
                </button>
                <span className="font-mono-tabular">
                  {photos.length}/{limits.maxPhotosPerRequest} páginas
                </span>
              </div>

              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleAddPhotos(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={nativeCamInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleAddPhotos(e.target.files);
                  e.target.value = '';
                }}
              />

              {photos.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  {photos.map((photo, index) => (
                    <div
                      key={photo.id}
                      className="relative group rounded-2xl border border-purple-200 dark:border-purple-700 overflow-hidden bg-slate-50 aspect-[3/4]"
                    >
                      <img
                        src={photo.previewUrl}
                        alt={`Página ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-[#1E1035]/90 text-white px-2.5 py-1 flex items-center justify-between text-[11px]">
                        <span>Página {index + 1}</span>
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(photo.id)}
                          aria-label={`Remover página ${index + 1}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-end text-rose-300 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border border-dashed border-purple-300 dark:border-purple-700 rounded-2xl overflow-hidden bg-purple-50/40 dark:bg-[#120A24]">
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center">
                    <div className="sm:col-span-5">
                      {!labImgError ? (
                        <img
                          src="/src/assets/images/zumbizinho_lab_upload_1796745714708.jpg"
                          alt="Zumbizinho organizando páginas fotografadas no laboratório"
                          referrerPolicy="no-referrer"
                          onError={() => setLabImgError(true)}
                          className="w-full h-40 object-cover"
                        />
                      ) : (
                        <div className="h-40 flex items-center justify-center bg-[#2B1450]">
                          <ZumbizinhoMascot className="w-24 h-24" animated />
                        </div>
                      )}
                    </div>
                    <div className="sm:col-span-7 p-5 text-sm text-slate-600 dark:text-purple-200/80 space-y-1.5">
                      <p className="font-display font-bold text-[#0F172A] dark:text-white">
                        Envie várias páginas de uma vez
                      </p>
                      <p className="text-xs leading-relaxed">
                        Fotografe páginas de livros, quadros de aula ou anotações do caderno. Você pode revisar e remover qualquer foto antes de processar.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Option 2: Text (Clean & Comfortable) */}
          {inputMode === 'text' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="resumia-text-input" className="font-bold text-slate-700 dark:text-purple-200">
                  Cole ou digite o conteúdo completo
                </label>
                <span
                  className={`font-mono-tabular ${
                    textInput.length > limits.maxInputChars ? 'text-rose-600 font-semibold' : 'text-slate-500 dark:text-purple-300'
                  }`}
                >
                  {textInput.length.toLocaleString('pt-BR')} / {limits.maxInputChars.toLocaleString('pt-BR')} caracteres
                </span>
              </div>
              <textarea
                id="resumia-text-input"
                rows={9}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Cole aqui capítulos de apostilas, artigos, slides ou textos enormes para o Zumbizinho resumir..."
                className="w-full rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] p-4 text-base sm:text-sm text-[#0F172A] dark:text-white leading-relaxed focus:outline-none focus:border-[#84CC16] resize-y"
              />
            </div>
          )}

          {/* Option 3: Documents */}
          {inputMode === 'document' && (
            <div className="space-y-4">
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="hidden"
                onChange={(e) => {
                  handleSelectDocument(e.target.files);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => docInputRef.current?.click()}
                className="w-full min-h-[140px] border border-dashed border-purple-300 dark:border-purple-700 hover:border-[#84CC16] rounded-2xl p-6 sm:p-8 text-center transition-colors bg-purple-50/40 dark:bg-[#120A24] cursor-pointer"
              >
                <FileUp className="w-9 h-9 text-[#65A30D] dark:text-[#A3E635] mx-auto mb-3" />
                <p className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                  Toque para selecionar PDF, DOCX ou TXT
                </p>
                <p className="text-xs text-slate-500 dark:text-purple-300 mt-1">
                  Tamanho máximo: 15 MB por arquivo
                </p>
              </button>

              {docFile && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-purple-200 dark:border-purple-700 bg-purple-50/60 dark:bg-[#120A24]">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                      {docFile.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-purple-300 font-mono-tabular">
                      {(docFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDocFile(null)}
                    aria-label="Remover documento"
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Summary Settings */}
        <div className="lg:col-span-5 bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 sm:p-7 space-y-6 shadow-sm">
          <div className="flex items-center gap-2.5">
            <CuteBrainIcon className="w-6 h-6" />
            <h2 className="font-display font-bold text-lg text-[#0F172A] dark:text-white">
              Fórmula do resumo
            </h2>
          </div>

          {/* Size */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200">
              Tamanho do resumo
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'short' as const, label: 'Curto' },
                { id: 'medium' as const, label: 'Médio' },
                { id: 'detailed' as const, label: 'Detalhado' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSizeOption(opt.id)}
                  className={`min-h-[44px] py-2.5 px-2 sm:px-3 rounded-2xl text-xs font-bold border transition-colors cursor-pointer ${
                    sizeOption === opt.id
                      ? 'bg-[#2B1450] text-[#A3E635] border-[#84CC16]'
                      : 'bg-white dark:bg-[#120A24] text-slate-700 dark:text-purple-200 border-purple-200 dark:border-purple-800/60 hover:bg-purple-50 dark:hover:bg-[#241442]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tone */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200">
              Estilo de linguagem
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'simple' as const, label: 'Linguagem simples' },
                { id: 'academic' as const, label: 'Linguagem acadêmica' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setToneOption(opt.id)}
                  className={`min-h-[44px] py-2.5 px-2 sm:px-3 rounded-2xl text-xs font-bold border transition-colors cursor-pointer ${
                    toneOption === opt.id
                      ? 'bg-[#2B1450] text-[#A3E635] border-[#84CC16]'
                      : 'bg-white dark:bg-[#120A24] text-slate-700 dark:text-purple-200 border-purple-200 dark:border-purple-800/60 hover:bg-purple-50 dark:hover:bg-[#241442]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Education Level */}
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

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl bg-[#2B1450] text-white p-5 flex items-center gap-4">
              <ZumbizinhoMascot className="w-12 h-12 shrink-0" animated />
              <div className="space-y-0.5">
                <p className="font-display font-bold text-sm text-[#A3E635]">
                  Resumo saindo do laboratório!
                </p>
                <p className="text-xs text-purple-200">
                  Organizando ideias principais sem inventar nada...
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGenerateSummary}
              className="w-full min-h-[50px] inline-flex items-center justify-center gap-2.5 px-5 py-4 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all shadow-sm cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Gerar resumo inteligente
            </button>
          )}

          <p className="text-[11px] text-slate-500 dark:text-purple-300/80 leading-relaxed">
            Seu cérebro vai agradecer! O Zumbizinho preserva fielmente o sentido original do seu material.
          </p>
        </div>
      </div>

      {/* Summary Result Section (Clean, high-contrast reading area) */}
      {displayedSummary && (
        <section
          aria-label="Resultado do resumo"
          className="bg-white dark:bg-[#190F30] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 sm:p-10 space-y-7 sm:space-y-8 shadow-sm"
        >
          {/* Header & Actions */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-purple-100 dark:border-purple-800/60">
            <div className="space-y-2 flex-1">
              <p className="text-xs font-medium text-slate-500 dark:text-purple-300 flex items-center gap-2">
                <CuteBrainIcon className="w-4 h-4" />
                <span>Resumo organizado · {formatDatePtBr(displayedSummary.createdAt)}</span>
              </p>
              {isEditing && editDraft ? (
                <input
                  type="text"
                  value={editDraft.title}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, title: e.target.value })
                  }
                  className="w-full min-h-[46px] font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white bg-white dark:bg-[#120A24] px-3.5 py-2 rounded-2xl border border-purple-300 dark:border-purple-700 focus:outline-none focus:border-[#84CC16]"
                />
              ) : (
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
                  {displayedSummary.title}
                </h2>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#65A30D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado!' : 'Copiar resumo'}
              </button>

              <button
                type="button"
                onClick={() => exportSummaryToPdf(displayedSummary)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar PDF
              </button>

              {isEditing ? (
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={handleSaveEdits}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#84CC16] text-[#0F172A] text-xs font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                >
                  {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Salvar alterações
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditDraft(displayedSummary);
                    setIsEditing(true);
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar resumo
                </button>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleGenerateSummary}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Gerar novamente
              </button>

              <button
                type="button"
                onClick={() => onConvertToSchoolwork(displayedSummary)}
                className="col-span-2 sm:col-span-1 min-h-[46px] sm:min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-[#2B1450] text-[#A3E635] text-xs font-bold hover:bg-[#3B1D6A] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Transformar em trabalho escolar
              </button>
            </div>
          </div>

          {/* Content Body */}
          <div className="space-y-8 max-w-4xl">
            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[#2B1450] dark:text-[#A3E635] tracking-wide">
                Introdução
              </h3>
              {isEditing && editDraft ? (
                <textarea
                  rows={4}
                  value={editDraft.introduction}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, introduction: e.target.value })
                  }
                  className="w-full rounded-2xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-[#120A24] p-3.5 text-base sm:text-sm text-[#0F172A] dark:text-white leading-relaxed focus:outline-none focus:border-[#84CC16]"
                />
              ) : (
                <p className="text-[15px] text-slate-700 dark:text-purple-100/90 leading-relaxed whitespace-pre-line">
                  {displayedSummary.introduction}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-bold text-[#2B1450] dark:text-[#A3E635] tracking-wide">
                Principais pontos
              </h3>
              {isEditing && editDraft ? (
                <div className="space-y-2">
                  {editDraft.keyPoints.map((pt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={pt}
                        onChange={(e) => {
                          const next = [...editDraft.keyPoints];
                          next[idx] = e.target.value;
                          setEditDraft({ ...editDraft, keyPoints: next });
                        }}
                        className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-[#120A24] text-base sm:text-sm text-[#0F172A] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditDraft({
                            ...editDraft,
                            keyPoints: editDraft.keyPoints.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label="Remover ponto"
                        className="w-11 h-11 flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-xl shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={newKeyPoint}
                      onChange={(e) => setNewKeyPoint(e.target.value)}
                      placeholder="Adicionar novo ponto principal..."
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-purple-200 dark:border-purple-700 bg-white dark:bg-[#120A24] text-base sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newKeyPoint.trim()) return;
                        setEditDraft({
                          ...editDraft,
                          keyPoints: [...editDraft.keyPoints, newKeyPoint.trim()],
                        });
                        setNewKeyPoint('');
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-purple-100 dark:bg-[#241442] text-xs font-bold shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="space-y-2.5 bg-[#FAF8FF] dark:bg-[#120A24] border border-purple-200/70 dark:border-purple-800/50 rounded-2xl p-4 sm:p-5">
                  {displayedSummary.keyPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-[15px] text-slate-800 dark:text-purple-100 leading-relaxed">
                      <span className="font-mono-tabular text-xs font-bold text-[#65A30D] dark:text-[#A3E635] mt-1">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[#2B1450] dark:text-[#A3E635] tracking-wide">
                Desenvolvimento
              </h3>
              {isEditing && editDraft ? (
                <textarea
                  rows={10}
                  value={editDraft.development}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, development: e.target.value })
                  }
                  className="w-full rounded-2xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-[#120A24] p-3.5 text-base sm:text-sm text-[#0F172A] dark:text-white leading-relaxed focus:outline-none focus:border-[#84CC16]"
                />
              ) : (
                <div className="text-[15px] text-slate-700 dark:text-purple-100/90 leading-[1.7] whitespace-pre-line">
                  {displayedSummary.development}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[#2B1450] dark:text-[#A3E635] tracking-wide">
                Conclusão
              </h3>
              {isEditing && editDraft ? (
                <textarea
                  rows={4}
                  value={editDraft.conclusion}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, conclusion: e.target.value })
                  }
                  className="w-full rounded-2xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-[#120A24] p-3.5 text-base sm:text-sm text-[#0F172A] dark:text-white leading-relaxed focus:outline-none focus:border-[#84CC16]"
                />
              ) : (
                <p className="text-[15px] text-slate-700 dark:text-purple-100/90 leading-relaxed whitespace-pre-line">
                  {displayedSummary.conclusion}
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-purple-100 dark:border-purple-800/50 space-y-2">
              <h3 className="font-display text-xs font-bold text-slate-500 dark:text-purple-300">
                Palavras-chave
              </h3>
              {isEditing && editDraft ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {editDraft.keywords.map((kw, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-xl bg-purple-100 dark:bg-[#241442] text-xs text-slate-700 dark:text-purple-100"
                      >
                        {kw}
                        <button
                          type="button"
                          onClick={() =>
                            setEditDraft({
                              ...editDraft,
                              keywords: editDraft.keywords.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label={`Remover palavra-chave ${kw}`}
                          className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 max-w-sm">
                    <input
                      type="text"
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      placeholder="Nova palavra-chave..."
                      className="flex-1 min-h-[44px] px-3 py-1.5 rounded-xl border border-purple-200 dark:border-purple-700 bg-white dark:bg-[#120A24] text-base sm:text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newKeyword.trim()) return;
                        setEditDraft({
                          ...editDraft,
                          keywords: [...editDraft.keywords, newKeyword.trim()],
                        });
                        setNewKeyword('');
                      }}
                      className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-purple-100 dark:bg-[#241442] text-xs font-bold cursor-pointer"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-700 dark:text-purple-200 font-medium">
                  {displayedSummary.keywords.join(' · ')}
                </p>
              )}
            </div>
          </div>

          {!isEditing && (
            <GeminiStudyKit
              user={user}
              summary={displayedSummary}
              onOpenAuth={onOpenAuth}
            />
          )}
        </section>
      )}

      <CameraCaptureModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCaptureFiles={(files) => handleAddPhotos(files)}
      />
    </div>
  );
}

import type { User } from 'firebase/auth';
import { CheckCircle2, Crown, Loader2, LogOut, Moon, Save, Sun, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { updateUserProfilePreferences } from '../services/firestoreService';
import type { EducationLevel, UserProfile } from '../types';
import { PLAN_LIMITS } from '../types';
import { CuteBrainIcon, ZumbizinhoMascot } from './ZumbizinhoMascot';

interface ProfileViewProps {
  user: User | null;
  profile: UserProfile | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onProfileUpdated: () => void;
  onOpenAuth: () => void;
  onGoToPlans: () => void;
  onSignOut: () => void;
}

export function ProfileView({
  user,
  profile,
  theme,
  onToggleTheme,
  onProfileUpdated,
  onOpenAuth,
  onGoToPlans,
  onSignOut,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(
    profile?.educationLevel || 'medio'
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setEducationLevel(profile.educationLevel || 'medio');
    }
  }, [profile]);

  if (!user) {
    return (
      <div className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-8 sm:p-10 text-center max-w-xl mx-auto shadow-sm">
        <div className="w-20 h-20 rounded-2xl bg-[#2B1450] flex items-center justify-center mx-auto mb-4">
          <ZumbizinhoMascot className="w-16 h-16" animated />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white mb-2">
          Seu perfil de estudos
        </h2>
        <p className="text-sm text-slate-600 dark:text-purple-200/80 mb-6 leading-relaxed">
          Entre ou crie sua conta para personalizar seu nível de ensino, acompanhar seu consumo e salvar seus resumos e trabalhos.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all cursor-pointer"
        >
          Entrar ou criar conta
        </button>
      </div>
    );
  }

  const currentPlan = profile?.plan === 'premium' ? 'premium' : 'free';
  const limits = PLAN_LIMITS[currentPlan];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice('');
    setErrorNotice('');
    try {
      await updateUserProfilePreferences(user.uid, displayName, educationLevel);
      setSavedNotice('Preferências salvas! Seu cérebro vai agradecer.');
      onProfileUpdated();
    } catch {
      setErrorNotice('Não foi possível atualizar seu perfil agora.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#65A30D] dark:text-[#A3E635] mb-1">
            Área do Estudante
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
            Meu Perfil
          </h1>
          <p className="text-sm text-slate-600 dark:text-purple-200/80 mt-1">
            Gerencie suas informações, tema visual e nível de ensino padrão.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#1B1033] text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#2B1450] transition-colors self-start cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sair da conta
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Account & Preferences Form */}
        <form
          onSubmit={handleSave}
          className="md:col-span-7 bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 sm:p-7 space-y-5 shadow-sm"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-purple-100 dark:border-purple-800/50">
            <div className="w-12 h-12 rounded-2xl bg-[#2B1450] flex items-center justify-center shrink-0">
              <ZumbizinhoMascot className="w-10 h-10" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-base text-[#0F172A] dark:text-white truncate">
                {profile?.displayName || user.email}
              </p>
              <p className="text-xs text-slate-500 dark:text-purple-300/80 truncate">
                {user.email}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
              Nome de exibição
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-400 dark:text-purple-300 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Seu nome"
                maxLength={120}
                className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] text-base sm:text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#84CC16]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200">
              Nível de ensino padrão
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
                  onClick={() => setEducationLevel(opt.id)}
                  className={`min-h-[44px] py-2.5 px-2 sm:px-3 rounded-2xl text-xs font-semibold border transition-colors cursor-pointer ${
                    educationLevel === opt.id
                      ? 'bg-[#2B1450] text-[#A3E635] border-[#84CC16]'
                      : 'bg-white dark:bg-[#120A24] text-slate-700 dark:text-purple-200 border-purple-200 dark:border-purple-800/60 hover:bg-purple-50 dark:hover:bg-[#241442]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {savedNotice && (
            <div className="p-3 rounded-2xl bg-lime-50 dark:bg-lime-950/40 border border-lime-300 dark:border-lime-700/60 text-lime-900 dark:text-lime-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {errorNotice && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
              {errorNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salvar preferências
          </button>
        </form>

        {/* Right: Appearance + Plan Status */}
        <div className="md:col-span-5 space-y-6">
          <div className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
            <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
              Aparência do laboratório
            </h2>
            <p className="text-xs text-slate-600 dark:text-purple-200/80">
              Alterne entre o modo claro confortável e o modo noturno roxo escuro.
            </p>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full min-h-[48px] inline-flex items-center justify-between px-4 py-3 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-purple-50/70 dark:bg-[#120A24] text-sm font-semibold text-[#0F172A] dark:text-white hover:border-[#84CC16] active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-[#A3E635]" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
                {theme === 'dark' ? 'Tema Escuro Ativo' : 'Tema Claro Ativo'}
              </span>
              <span className="text-xs text-purple-700 dark:text-[#A3E635]">
                Alternar
              </span>
            </button>
          </div>

          <div className="bg-[#2B1450] text-white border border-purple-700/60 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CuteBrainIcon className="w-6 h-6" />
                <span className="font-display font-bold text-base">
                  {currentPlan === 'premium' ? 'Plano Premium' : 'Plano Gratuito'}
                </span>
              </div>
              {currentPlan === 'premium' && <Crown className="w-5 h-5 text-[#A3E635]" />}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-white/10 rounded-2xl p-3.5">
              <div>
                <p className="text-purple-200">Resumos</p>
                <p className="font-mono-tabular text-base font-bold text-[#A3E635] mt-0.5">
                  {profile?.summariesCount || 0} / {limits.maxSummariesPerMonth}
                </p>
              </div>
              <div>
                <p className="text-purple-200">Trabalhos</p>
                <p className="font-mono-tabular text-base font-bold text-[#A3E635] mt-0.5">
                  {profile?.worksCount || 0} / {limits.maxWorksPerMonth}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onGoToPlans}
              className="w-full min-h-[46px] py-2.5 px-4 rounded-2xl bg-[#84CC16] text-[#0F172A] text-xs font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all cursor-pointer"
            >
              {currentPlan === 'premium' ? 'Gerenciar plano' : 'Conhecer Plano Premium'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

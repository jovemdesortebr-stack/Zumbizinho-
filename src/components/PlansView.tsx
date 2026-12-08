import type { User } from 'firebase/auth';
import { AlertCircle, Check, CreditCard, Crown, Loader2, ShieldCheck, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserProfile } from '../types';
import { PLAN_LIMITS } from '../types';
import { CuteBrainIcon, SlimeDripBar, ZumbizinhoMascot } from './ZumbizinhoMascot';

interface PlansViewProps {
  user: User | null;
  profile: UserProfile | null;
  onOpenAuth: () => void;
}

export function PlansView({ user, profile, onOpenAuth }: PlansViewProps) {
  const [gatewayConfigured, setGatewayConfigured] = useState<boolean | null>(null);
  const [loadingCheckout, setLoadingCheckout] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [crownImgError, setCrownImgError] = useState(false);

  useEffect(() => {
    fetch('/api/billing/status')
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => setGatewayConfigured(Boolean(d.configured)))
      .catch(() => setGatewayConfigured(false));
  }, []);

  const handleSubscribePremium = async () => {
    setStatusMessage('');
    if (!user) {
      onOpenAuth();
      return;
    }

    setLoadingCheckout(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/billing/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ plan: 'premium' }),
      });
      const data = (await res.json()) as { message?: string };
      setStatusMessage(
        data.message ||
          'A integração de pagamentos reais ainda precisa ser configurada no servidor.'
      );
    } catch {
      setStatusMessage('Não foi possível consultar o serviço de pagamento.');
    } finally {
      setLoadingCheckout(false);
    }
  };

  const currentPlan = profile?.plan === 'premium' ? 'premium' : 'free';

  return (
    <div className="space-y-8">
      {/* Header Banner with Crowned Brain Illustration */}
      <div className="bg-[#2B1450] text-white rounded-3xl overflow-hidden border border-purple-700/60 shadow-lg">
        <SlimeDripBar />
        <div className="grid grid-cols-1 md:grid-cols-12 items-center">
          <div className="md:col-span-7 p-5 sm:p-10 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#A3E635]">
              <Crown className="w-4 h-4 shrink-0" />
              <span>Planos Zumbizinho · Menos sofrimento, mais conhecimento!</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold leading-tight">
              Turbinando seu cérebro para todas as provas
            </h1>
            <p className="text-sm text-purple-200 max-w-xl leading-relaxed">
              Comece gratuitamente no laboratório e acompanhe seu consumo. Recursos Premium são liberados exclusivamente após verificação real da assinatura.
            </p>
          </div>
          <div className="md:col-span-5 bg-[#210D40] h-full flex items-center justify-center p-4 sm:p-5">
            {!crownImgError ? (
              <img
                src="/src/assets/images/zumbizinho_premium_crown_1796745714645.jpg"
                alt="Cérebro iluminado com coroa verde-limão no laboratório roxo"
                referrerPolicy="no-referrer"
                onError={() => setCrownImgError(true)}
                className="w-full max-w-[260px] sm:max-w-[300px] aspect-[4/3] object-cover rounded-2xl border border-purple-500/30"
              />
            ) : (
              <div className="py-6 flex flex-col items-center">
                <Crown className="w-12 h-12 text-[#A3E635] mb-2" />
                <CuteBrainIcon className="w-14 h-14" />
              </div>
            )}
          </div>
        </div>
      </div>

      {profile && (
        <div className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <ZumbizinhoMascot className="w-10 h-10" />
            <div>
              <p className="text-xs text-slate-500 dark:text-purple-300">Seu plano atual</p>
              <p className="font-display font-bold text-lg text-[#0F172A] dark:text-white">
                {currentPlan === 'premium' ? 'Plano Premium Ativo' : 'Plano Gratuito'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div>
              <p className="text-xs text-slate-500 dark:text-purple-300">Resumos criados</p>
              <p className="font-mono-tabular font-bold text-[#0F172A] dark:text-[#A3E635]">
                {profile.summariesCount} / {PLAN_LIMITS[currentPlan].maxSummariesPerMonth}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-purple-300">Trabalhos criados</p>
              <p className="font-mono-tabular font-bold text-[#0F172A] dark:text-[#A3E635]">
                {profile.worksCount} / {PLAN_LIMITS[currentPlan].maxWorksPerMonth}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
        {/* Free Plan */}
        <div className="bg-white dark:bg-[#1B1033] border border-purple-200/80 dark:border-purple-800/60 rounded-3xl p-5 sm:p-7 flex flex-col justify-between space-y-6 shadow-sm">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-500 dark:text-purple-300">
                  Para começar nos estudos
                </p>
                <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white">
                  Plano Gratuito
                </h2>
              </div>
              <CuteBrainIcon className="w-8 h-8" />
            </div>

            <div className="flex items-baseline gap-1">
              <span className="font-mono-tabular text-3xl font-bold text-[#0F172A] dark:text-white">
                R$ 0
              </span>
              <span className="text-xs text-slate-500 dark:text-purple-300">/ mês</span>
            </div>

            <ul className="space-y-3 pt-2 text-sm text-slate-700 dark:text-purple-100/90">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#65A30D] dark:text-[#A3E635] shrink-0 mt-0.5" />
                <span>Até {PLAN_LIMITS.free.maxSummariesPerMonth} resumos por mês</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#65A30D] dark:text-[#A3E635] shrink-0 mt-0.5" />
                <span>Envio de até {PLAN_LIMITS.free.maxPhotosPerRequest} fotos por resumo</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#65A30D] dark:text-[#A3E635] shrink-0 mt-0.5" />
                <span>Textos de até {PLAN_LIMITS.free.maxInputChars.toLocaleString('pt-BR')} caracteres e PDFs até 15 MB</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#65A30D] dark:text-[#A3E635] shrink-0 mt-0.5" />
                <span>Até {PLAN_LIMITS.free.maxWorksPerMonth} trabalhos escolares com exportação PDF e DOCX</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#65A30D] dark:text-[#A3E635] shrink-0 mt-0.5" />
                <span>Histórico dos últimos {PLAN_LIMITS.free.maxHistoryVisible} documentos</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={user ? undefined : onOpenAuth}
            disabled={Boolean(user && currentPlan === 'free')}
            className="w-full min-h-[48px] py-3.5 px-4 rounded-2xl border border-purple-200 dark:border-purple-700 bg-purple-50/70 dark:bg-[#120A24] text-sm font-bold text-[#2B1450] dark:text-purple-100 disabled:opacity-75 cursor-pointer"
          >
            {user
              ? currentPlan === 'free'
                ? 'Plano atual'
                : 'Incluído na conta'
              : 'Criar conta gratuita'}
          </button>
        </div>

        {/* Premium Plan */}
        <div className="bg-[#2B1450] text-white border border-[#84CC16]/60 rounded-3xl p-5 sm:p-7 flex flex-col justify-between space-y-6 shadow-lg relative overflow-hidden">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#A3E635] flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5" />
                  Para estudantes intensivos e universitários
                </p>
                <h2 className="font-display text-2xl font-bold">
                  Plano Premium
                </h2>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-[#84CC16] text-[#0F172A] flex items-center justify-center">
                <Crown className="w-5 h-5" />
              </div>
            </div>

            <div className="flex items-baseline gap-1">
              <span className="font-mono-tabular text-3xl font-bold text-[#A3E635]">
                R$ 19,90
              </span>
              <span className="text-xs text-purple-200">/ mês</span>
            </div>

            <ul className="space-y-3 pt-2 text-sm text-purple-100">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>Até {PLAN_LIMITS.premium.maxSummariesPerMonth} resumos por mês</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>Até {PLAN_LIMITS.premium.maxPhotosPerRequest} páginas fotografadas simultaneamente</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>Maior limite de processamento ({PLAN_LIMITS.premium.maxInputChars.toLocaleString('pt-BR')} caracteres)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>Até {PLAN_LIMITS.premium.maxWorksPerMonth} trabalhos escolares com exportação PDF e DOCX</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>Histórico completo salvo na nuvem</span>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              disabled={loadingCheckout || currentPlan === 'premium'}
              onClick={handleSubscribePremium}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
            >
              {loadingCheckout ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CreditCard className="w-4 h-4" />
              )}
              {currentPlan === 'premium' ? 'Assinatura ativa' : 'Assinar Plano Premium'}
            </button>

            <div className="flex items-center gap-2 text-[11px] text-purple-200">
              <ShieldCheck className="w-4 h-4 text-[#A3E635] shrink-0" />
              <span>
                {gatewayConfigured
                  ? 'Pagamento seguro com verificação automática de assinatura.'
                  : 'Integração de pagamento preparada para ativação via Stripe (variáveis de ambiente no servidor).'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{statusMessage}</span>
        </div>
      )}
    </div>
  );
}

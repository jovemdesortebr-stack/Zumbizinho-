import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, KeyRound, Loader2, Mail, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { auth, googleProvider } from '../firebase';
import { ZumbizinhoMascot } from './ZumbizinhoMascot';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code: string }).code)
      : '';

  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'E-mail ou senha incorretos. Confira seus dados e tente novamente.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Já existe uma conta cadastrada com este e-mail. Faça login ou recupere sua senha.';
  }
  if (code === 'auth/weak-password') {
    return 'Escolha uma senha mais forte com pelo menos 6 caracteres.';
  }
  if (code === 'auth/invalid-email') {
    return 'Digite um endereço de e-mail válido.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'O login por E-mail e Senha ainda precisa ser ativado no Firebase Console (Authentication > Sign-in method > Email/Password). Enquanto isso, você pode entrar instantaneamente com o Google.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'A janela de login do Google foi fechada antes da conclusão.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Muitas tentativas seguidas. Aguarde alguns minutos antes de tentar novamente.';
  }
  return 'Não foi possível concluir a autenticação. Tente novamente.';
}

export function AuthModal({ open, onClose, initialMode = 'login' }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Informe seu e-mail.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        onClose();
      } else if (mode === 'register') {
        if (!name.trim()) {
          setErrorMsg('Informe seu nome para personalizar sua conta.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await sendEmailVerification(cred.user);
        setSuccessMsg(
          'Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme o link para liberar o salvamento na nuvem.'
        );
      } else {
        await sendPasswordResetEmail(auth, cleanEmail);
        setSuccessMsg(
          'Enviamos as instruções de redefinição de senha para o seu e-mail.'
        );
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white dark:bg-[#1B1033] border border-purple-200 dark:border-purple-700/70 rounded-t-[28px] sm:rounded-3xl max-w-md w-full p-5 sm:p-8 pb-safe max-h-[92dvh] overflow-y-auto relative shadow-2xl">
        <div
          aria-hidden="true"
          className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-purple-700/80 mx-auto mb-4 sm:hidden"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela de autenticação"
          className="absolute top-4 right-4 w-11 h-11 rounded-2xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-purple-50 dark:hover:bg-[#2B1450] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6 flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-[#2B1450] flex items-center justify-center shrink-0">
            <ZumbizinhoMascot className="w-11 h-11" animated />
          </div>
          <div>
            <p className="text-xs font-bold text-[#65A30D] dark:text-[#A3E635]">
              Laboratório Zumbizinho
            </p>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-[#0F172A] dark:text-white">
              {mode === 'login' && 'Entrar no Zumbizinho'}
              {mode === 'register' && 'Criar conta gratuita'}
              {mode === 'reset' && 'Recuperar senha'}
            </h2>
          </div>
        </div>

        {/* Google Sign-In */}
        {mode !== 'reset' && (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[48px] flex items-center justify-center gap-3 px-4 py-3 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] text-slate-800 dark:text-white text-sm font-semibold hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continuar com Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400 dark:text-purple-300/60">
              <div className="h-px flex-1 bg-purple-100 dark:bg-purple-800/60" />
              <span>ou use seu e-mail</span>
              <div className="h-px flex-1 bg-purple-100 dark:bg-purple-800/60" />
            </div>
          </>
        )}

        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-lime-50 dark:bg-lime-950/40 border border-lime-300 dark:border-lime-700/60 text-lime-900 dark:text-lime-200 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Nome completo
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Mariana Oliveira"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] text-base sm:text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#84CC16]"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
              E-mail
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 dark:text-purple-300 absolute left-3.5 top-3.5" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@escola.edu.br"
                className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] text-base sm:text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#84CC16]"
                required
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-purple-200 mb-1.5">
                Senha
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 dark:text-purple-300 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  minLength={6}
                  className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#120A24] text-base sm:text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#84CC16]"
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' && 'Entrar com e-mail'}
            {mode === 'register' && (
              <>
                <UserPlus className="w-4 h-4" />
                Criar conta
              </>
            )}
            {mode === 'reset' && 'Enviar link de recuperação'}
          </button>
        </form>

        <div className="mt-4 pt-3 border-t border-purple-100 dark:border-purple-800/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-purple-200">
          {mode === 'login' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="min-h-[44px] px-1 font-bold text-[#65A30D] dark:text-[#A3E635] hover:underline cursor-pointer"
              >
                Não tem conta? Criar conta
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="min-h-[44px] px-1 hover:underline cursor-pointer"
              >
                Esqueci minha senha
              </button>
            </>
          )}
          {mode !== 'login' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="min-h-[44px] px-1 font-bold text-[#65A30D] dark:text-[#A3E635] hover:underline cursor-pointer"
            >
              Voltar para o login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

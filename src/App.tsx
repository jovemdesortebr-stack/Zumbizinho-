import {
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  signOut,
  type User,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, Mail, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuthModal, mapFirebaseAuthError } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeDashboard } from './components/HomeDashboard';
import { LibraryView } from './components/LibraryView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PlansView } from './components/PlansView';
import { ProfileView } from './components/ProfileView';
import { SchoolworkWorkspace } from './components/SchoolworkWorkspace';
import { SummaryWorkspace } from './components/SummaryWorkspace';
import { type AppView, TopNav } from './components/TopNav';
import { LittleBatIcon } from './components/ZumbizinhoMascot';
import { auth } from './firebase';
import {
  deleteSchoolworkRecord,
  deleteSummaryRecord,
  ensureUserProfile,
  listSchoolworks,
  listSummaries,
} from './services/firestoreService';
import {
  PLAN_LIMITS,
  type SchoolworkData,
  type SourceType,
  type SummaryData,
  type UserProfile,
} from './types';

function ZumbizinhoApp() {
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('zumbizinho-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage access issues
    }
    return 'light';
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authRedirectError, setAuthRedirectError] = useState('');

  const [summaries, setSummaries] = useState<SummaryData[]>([]);
  const [schoolworks, setSchoolworks] = useState<SchoolworkData[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  const [activeSummary, setActiveSummary] = useState<SummaryData | null>(null);
  const [activeWork, setActiveWork] = useState<SchoolworkData | null>(null);
  const [prefillSummaryForWork, setPrefillSummaryForWork] = useState<SummaryData | null>(null);
  const [preferredSummaryMode, setPreferredSummaryMode] = useState<SourceType>('photos');

  const [verificationFeedback, setVerificationFeedback] = useState('');

  const handleNavigate = useCallback((view: AppView, summaryMode?: SourceType) => {
    if (summaryMode) {
      setPreferredSummaryMode(summaryMode);
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('zumbizinho-theme', theme);
    } catch {
      // ignore storage access issues
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const loadLibrary = useCallback(async (currentUser: User) => {
    if (!currentUser.emailVerified) return;
    setLoadingLibrary(true);
    try {
      const userProfile = await ensureUserProfile(currentUser);
      setProfile(userProfile);
      const maxHistory =
        PLAN_LIMITS[userProfile.plan === 'premium' ? 'premium' : 'free'].maxHistoryVisible;
      const [sums, works] = await Promise.all([
        listSummaries(currentUser.uid, maxHistory),
        listSchoolworks(currentUser.uid, maxHistory),
      ]);
      setSummaries(sums);
      setSchoolworks(works);
    } catch (err) {
      console.error('Erro ao carregar dados do estudante:', err);
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      const msg = mapFirebaseAuthError(err);
      if (msg) {
        setAuthRedirectError(msg);
        setAuthModalOpen(true);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser && firebaseUser.emailVerified) {
        setAuthModalOpen(false);
        setAuthRedirectError('');
        void loadLibrary(firebaseUser);
      } else {
        setProfile(null);
        setSummaries([]);
        setSchoolworks([]);
      }
    });
    return unsubscribe;
  }, [loadLibrary]);

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveSummary(null);
    setActiveWork(null);
    setPrefillSummaryForWork(null);
    setCurrentView('home');
  };

  const handleReloadVerification = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setUser(refreshed);
    if (refreshed.emailVerified) {
      setVerificationFeedback('E-mail confirmado com sucesso!');
      void loadLibrary(refreshed);
    } else {
      setVerificationFeedback('Ainda não detectamos a confirmação. Verifique sua caixa de entrada ou spam.');
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationFeedback('Novo e-mail de confirmação enviado!');
    } catch {
      setVerificationFeedback('Aguarde alguns instantes antes de solicitar outro e-mail.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#0F172A] dark:bg-[#100921] dark:text-[#F5F3FF] pb-20 lg:pb-0 transition-colors duration-200">
      <TopNav
        currentView={currentView}
        onNavigate={handleNavigate}
        userEmail={user?.email || null}
        profile={profile}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-10">
        {authReady && user && !user.emailVerified && (
          <div className="mb-6 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-100 space-y-1">
                <p className="font-semibold">
                  Confirme seu e-mail ({user.email}) para liberar o salvamento e geração de documentos.
                </p>
                {verificationFeedback && (
                  <p className="flex items-center gap-1.5 text-amber-800 dark:text-amber-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {verificationFeedback}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResendVerification}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                Reenviar e-mail
              </button>
              <button
                type="button"
                onClick={handleReloadVerification}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2B1450] text-white text-xs font-semibold hover:bg-[#3B1D6A] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Já confirmei
              </button>
            </div>
          </div>
        )}

        {currentView === 'home' && (
          <HomeDashboard
            profile={profile}
            userEmail={user?.email || null}
            summaries={summaries}
            schoolworks={schoolworks}
            onNavigate={handleNavigate}
            onOpenSummary={(summary) => {
              setActiveSummary(summary);
              handleNavigate('summarize');
            }}
            onOpenWork={(work) => {
              setActiveWork(work);
              handleNavigate('schoolwork');
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentView === 'summarize' && (
          <SummaryWorkspace
            user={user}
            profile={profile}
            activeSummary={activeSummary}
            preferredMode={preferredSummaryMode}
            onSummaryChange={setActiveSummary}
            onSavedToLibrary={() => {
              if (user) void loadLibrary(user);
            }}
            onConvertToSchoolwork={(summary) => {
              setPrefillSummaryForWork(summary);
              setActiveWork(null);
              handleNavigate('schoolwork');
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
            onGoToPlans={() => handleNavigate('plans')}
          />
        )}

        {currentView === 'schoolwork' && (
          <SchoolworkWorkspace
            user={user}
            profile={profile}
            summaries={summaries}
            prefillSummary={prefillSummaryForWork}
            activeWork={activeWork}
            onWorkChange={setActiveWork}
            onSavedToLibrary={() => {
              if (user) void loadLibrary(user);
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
            onGoToPlans={() => setCurrentView('plans')}
          />
        )}

        {(currentView === 'history' || currentView === 'works') && (
          <LibraryView
            mode={currentView === 'history' ? 'summaries' : 'works'}
            onSwitchMode={(nextMode) =>
              setCurrentView(nextMode === 'summaries' ? 'history' : 'works')
            }
            user={user}
            loading={loadingLibrary}
            summaries={summaries}
            schoolworks={schoolworks}
            onOpenSummary={(summary) => {
              setActiveSummary(summary);
              setCurrentView('summarize');
            }}
            onConvertToWork={(summary) => {
              setPrefillSummaryForWork(summary);
              setActiveWork(null);
              setCurrentView('schoolwork');
            }}
            onDeleteSummary={async (id) => {
              if (!user) return;
              await deleteSummaryRecord(user.uid, id);
              if (activeSummary?.id === id) setActiveSummary(null);
              await loadLibrary(user);
            }}
            onOpenWork={(work) => {
              setActiveWork(work);
              setCurrentView('schoolwork');
            }}
            onDeleteWork={async (id) => {
              if (!user) return;
              await deleteSchoolworkRecord(user.uid, id);
              if (activeWork?.id === id) setActiveWork(null);
              await loadLibrary(user);
            }}
            onCreateNew={() => {
              if (currentView === 'history') {
                setActiveSummary(null);
                setCurrentView('summarize');
              } else {
                setActiveWork(null);
                setPrefillSummaryForWork(null);
                setCurrentView('schoolwork');
              }
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentView === 'plans' && (
          <PlansView
            user={user}
            profile={profile}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentView === 'profile' && (
          <ProfileView
            user={user}
            profile={profile}
            theme={theme}
            onToggleTheme={toggleTheme}
            onProfileUpdated={() => {
              if (user) void loadLibrary(user);
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
            onGoToPlans={() => setCurrentView('plans')}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <footer className="border-t border-purple-200/80 dark:border-purple-800/60 bg-white dark:bg-[#160C2B] mt-10 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-purple-200/80">
          <div className="flex items-center gap-2 font-medium">
            <LittleBatIcon className="w-5 h-3 text-[#65A30D] dark:text-[#A3E635]" />
            <span>
              <strong className="text-[#2B1450] dark:text-white">Zumbizinho</strong> — Menos sofrimento, mais conhecimento!
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('summarize')}
              className="min-h-[44px] sm:min-h-0 px-1 hover:text-[#2B1450] dark:hover:text-[#A3E635] cursor-pointer"
            >
              Criar resumo
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('schoolwork')}
              className="min-h-[44px] sm:min-h-0 px-1 hover:text-[#2B1450] dark:hover:text-[#A3E635] cursor-pointer"
            >
              Trabalhos escolares
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('plans')}
              className="min-h-[44px] sm:min-h-0 px-1 hover:text-[#2B1450] dark:hover:text-[#A3E635] cursor-pointer"
            >
              Planos
            </button>
          </div>
        </div>
      </footer>

      <MobileBottomNav currentView={currentView} onNavigate={handleNavigate} />

      <AuthModal
        open={authModalOpen}
        externalError={authRedirectError}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthRedirectError('');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ZumbizinhoApp />
    </ErrorBoundary>
  );
}

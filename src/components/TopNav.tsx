import { Crown, Moon, Sun, User } from 'lucide-react';
import type { UserProfile } from '../types';
import { ZumbizinhoMascot } from './ZumbizinhoMascot';

export type AppView =
  | 'home'
  | 'summarize'
  | 'schoolwork'
  | 'history'
  | 'works'
  | 'plans'
  | 'profile';

interface TopNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  userEmail: string | null;
  profile: UserProfile | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenAuth: () => void;
}

export function TopNav({
  currentView,
  onNavigate,
  userEmail,
  profile,
  theme,
  onToggleTheme,
  onOpenAuth,
}: TopNavProps) {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'Início' },
    { id: 'summarize', label: 'Criar resumo' },
    { id: 'schoolwork', label: 'Criar trabalho' },
    { id: 'history', label: 'Meus docs' },
    { id: 'plans', label: 'Planos' },
  ];

  const handleNav = (id: AppView) => {
    onNavigate(id);
  };

  return (
    <header className="relative lg:sticky lg:top-0 z-40 bg-white/95 dark:bg-[#160C2B]/95 backdrop-blur-md border-b border-purple-200/70 dark:border-purple-800/60 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84CC16]"
        >
          <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#2B1450] flex items-center justify-center shadow-xs">
            <ZumbizinhoMascot className="w-7 h-7 sm:w-8 sm:h-8" />
          </span>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#2B1450] dark:text-white">
            Zumbi<span className="text-[#65A30D] dark:text-[#A3E635]">zinho</span>
          </span>
        </button>

        {/* Zone 2: Desktop Navigation Links */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-purple-200"
        >
          {navItems.map((item) => {
            const isLibraryActive =
              item.id === 'history' && (currentView === 'history' || currentView === 'works');
            const active = currentView === item.id || isLibraryActive;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#84CC16] text-[#2B1450] dark:text-[#A3E635]'
                    : 'border-transparent hover:text-[#2B1450] dark:hover:text-white hover:border-purple-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Compact Mobile & Desktop Utility Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('plans')}
            className={`lg:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-2xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              currentView === 'plans'
                ? 'bg-[#2B1450] text-[#A3E635]'
                : 'text-[#2B1450] dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442]'
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#A3E635]" />
            <span>Planos</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
            title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
            className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-2xl border border-purple-200 dark:border-purple-700/70 bg-purple-50/60 dark:bg-[#241442] text-[#2B1450] dark:text-[#A3E635] hover:border-[#84CC16] active:scale-95 transition-all cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {userEmail ? (
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className={`hidden lg:inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentView === 'profile'
                  ? 'bg-[#2B1450] text-[#A3E635] border-[#84CC16]'
                  : 'border-purple-200 dark:border-purple-700/70 bg-white dark:bg-[#241442] text-[#0F172A] dark:text-white hover:border-[#84CC16]'
              }`}
            >
              <User className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#A3E635]" />
              <span className="max-w-[120px] truncate">
                {profile?.displayName?.split(' ')[0] || 'Perfil'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 sm:px-4 py-2 rounded-2xl bg-[#84CC16] text-[#0F172A] text-xs sm:text-sm font-bold hover:bg-[#A3E635] active:scale-95 transition-all whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
            >
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              Entrar
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

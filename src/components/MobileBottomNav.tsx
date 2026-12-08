import { FolderOpen, GraduationCap, Home, Sparkles, User } from 'lucide-react';
import type { AppView } from './TopNav';

interface MobileBottomNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
}

export function MobileBottomNav({ currentView, onNavigate }: MobileBottomNavProps) {
  const items: Array<{
    id: AppView;
    label: string;
    icon: typeof Home;
    isActive: boolean;
  }> = [
    {
      id: 'home',
      label: 'Início',
      icon: Home,
      isActive: currentView === 'home',
    },
    {
      id: 'summarize',
      label: 'Resumir',
      icon: Sparkles,
      isActive: currentView === 'summarize',
    },
    {
      id: 'schoolwork',
      label: 'Trabalho',
      icon: GraduationCap,
      isActive: currentView === 'schoolwork',
    },
    {
      id: 'history',
      label: 'Meus docs',
      icon: FolderOpen,
      isActive: currentView === 'history' || currentView === 'works',
    },
    {
      id: 'profile',
      label: 'Perfil',
      icon: User,
      isActive: currentView === 'profile',
    },
  ];

  return (
    <nav
      aria-label="Navegação inferior"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/92 dark:bg-[#150C2A]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 pb-safe shadow-[0_-8px_30px_-16px_rgba(15,23,42,0.12)]"
    >
      <div className="grid grid-cols-5 items-center h-[62px] max-w-lg mx-auto px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={item.isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-2xl transition-all duration-150 active:scale-95 cursor-pointer ${
                item.isActive
                  ? 'text-[#4D7C0F] dark:text-[#A3E635]'
                  : 'text-slate-500 dark:text-purple-300/75 hover:text-[#2B1450] dark:hover:text-white'
              }`}
            >
              <span
                className={`flex items-center justify-center w-10 h-7 rounded-full transition-colors ${
                  item.isActive
                    ? 'bg-lime-100/90 dark:bg-[#84CC16]/20'
                    : 'bg-transparent'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" strokeWidth={item.isActive ? 2.3 : 1.9} />
              </span>
              <span
                className={`text-[10px] tracking-tight mt-0.5 whitespace-nowrap ${
                  item.isActive ? 'font-bold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

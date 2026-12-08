import React from 'react';
import { RotateCcw } from 'lucide-react';
import { ZumbizinhoMascot } from './ZumbizinhoMascot';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Zumbizinho ErrorBoundary:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      let friendlyMsg = 'Algo saiu do esperado no laboratório ao carregar seus dados.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyMsg =
          'Permissão insuficiente no banco de dados. Verifique se seu e-mail foi confirmado ou entre novamente.';
      }

      return (
        <div className="min-h-screen bg-[#FAF8FF] dark:bg-[#100921] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1B1033] border border-purple-200 dark:border-purple-800 rounded-3xl p-8 text-center shadow-lg">
            <div className="w-16 h-16 rounded-2xl bg-[#2B1450] flex items-center justify-center mx-auto mb-4">
              <ZumbizinhoMascot className="w-13 h-13" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white mb-2">
              Ops, algo tropeçou no laboratório
            </h2>
            <p className="text-sm text-slate-600 dark:text-purple-200/80 mb-6 leading-relaxed">
              {friendlyMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

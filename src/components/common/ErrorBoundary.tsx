import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary capturó un error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-[#141414] border border-red-500/30 rounded-2xl text-center space-y-4 my-4 max-w-xl mx-auto shadow-2xl">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white mb-1">
              {this.props.fallbackTitle || 'Ocurrió un inconveniente temporal en este componente'}
            </h3>
            <p className="text-xs text-white/60 font-light max-w-md mx-auto">
              La sesión y los datos del CRM se encuentran a salvo. Puede reintentar la acción o recargar este módulo.
            </p>
            {this.state.error?.message && (
              <p className="text-[11px] text-red-300 font-mono mt-2 bg-red-950/40 p-2 rounded border border-red-900/40 max-h-24 overflow-y-auto">
                {this.state.error.message}
              </p>
            )}
            {this.state.error?.stack && (
              <details className="mt-2 text-left">
                <summary className="text-[10px] text-white/40 cursor-pointer hover:text-white/70">
                  Ver detalle técnico del error (Stack Trace)
                </summary>
                <pre className="text-[9px] text-red-300/80 font-mono mt-1 p-2 bg-black/60 rounded border border-white/10 max-h-36 overflow-auto whitespace-pre-wrap">
                  {this.state.error.stack}
                </pre>
              </details>
            )}
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs rounded-xl inline-flex items-center gap-2 transition cursor-pointer shadow-md"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reintentar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.location.reload();
              }}
              className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white font-medium text-xs rounded-xl inline-flex items-center gap-2 transition cursor-pointer"
            >
              <span>Recargar Página</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

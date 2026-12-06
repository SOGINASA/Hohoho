import { t as translate } from '@/shared/lib/i18n';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/** Последняя линия: если упал рендер вне роутера. Ошибки экранов ловит RouteError. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
        <h1 className="text-[28px] leading-9">{translate('Что-то сломалось')}</h1>
        <p className="text-muted">
          {translate('Мы уже видим ошибку. Обнови страницу — обычно это помогает.')}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-12 self-start rounded-[12px] bg-accent-fill px-5 text-on-accent"
        >
          {translate('Обновить')}
        </button>
      </main>
    );
  }
}

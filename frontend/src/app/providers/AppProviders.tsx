import type { ReactNode } from 'react';
import { ToastViewport } from '@/shared/ui/toast';
import { SessionLifecycle } from '../session/SessionLifecycle';
import { ErrorBoundary } from './ErrorBoundary';
import { QueryProvider } from './QueryProvider';

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <QueryProvider>
        <SessionLifecycle>
          {children}
          <ToastViewport />
        </SessionLifecycle>
      </QueryProvider>
    </ErrorBoundary>
  );
}

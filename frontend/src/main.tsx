import '@fontsource/lora/600.css';
import '@fontsource/golos-text/400.css';
import '@fontsource/golos-text/500.css';
import '@fontsource/golos-text/600.css';
import '@fontsource/caveat/600.css';
import './app/styles/globals.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { startTelegram } from './app/telegram/start-telegram';
import { env } from './shared/config';

async function bootstrap() {
  // Мок-сервер только по флагу: с VITE_USE_MOCKS=false код моков не попадает в сборку
  if (env.useMocks) {
    const { startMocks } = await import('./mocks');
    await startMocks();
  }
  await startTelegram();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();

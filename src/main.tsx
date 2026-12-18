import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const root = createRoot(document.getElementById('root')!);
const missing = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID', 'VITE_ADMIN_EMAIL'].filter((k) => !import.meta.env[k]);

if (missing.length) {
  root.render(
    <main className="p-8 text-center">
      <h1 className="text-2xl">Setup needed</h1>
      <p>Add these to .env.local (or Vercel environment variables), then restart or redeploy:</p>
      <p>{missing.join(', ')}</p>
    </main>,
  );
} else {
  import('./App.tsx').then(({ default: App }) =>
    root.render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    ),
  );
}

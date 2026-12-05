import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { applyTextSize, readTextSize } from './lib/textSize';
import reportWebVitals from './reportWebVitals';
import { UI_LANG, getDocLang } from './i18n/lang';
import { ensureGu } from './i18n';
import { startDomTranslation } from './i18n/dom';
import './styles/lang.css';

// This device's text size, before the first paint.
applyTextSize(readTextSize());

// Before React mounts, a crash shows on the page; afterwards errors are only logged so the app keeps running.
let mounted = false;
const showFatal = (text: string) => {
  if (mounted) { console.error(text); return; }
  document.getElementById('root')!.innerHTML =
    `<pre style="color:#A32D2D;background:#FCEBEB;padding:24px;margin:24px;border-radius:8px;font-size:13px;white-space:pre-wrap">${text}</pre>`;
};
window.onerror = (msg, _src, _line, _col, err) => showFatal(`${msg}\n\n${err?.stack || ''}`);
window.addEventListener('unhandledrejection', e => showFatal(`Unhandled promise rejection:\n${e.reason?.stack || e.reason}`));

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      const err = this.state.error as Error;
      return (
        <div style={{ padding: 40, fontFamily: 'monospace' }}>
          <h2 style={{ color: '#A32D2D', marginBottom: 12 }}>App crashed</h2>
          <pre style={{ background: '#FCEBEB', padding: 16, borderRadius: 8, whiteSpace: 'pre-wrap', fontSize: 13 }}>{err.message}{'\n\n'}{err.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

// Gujarati screens: font and dictionary first, so the first paint is already in Gujarati.
async function boot() {
  if (UI_LANG === 'gu') {
    document.documentElement.lang = 'gu';
    // Stop the browser's own translator turning the Gujarati back into English (not translate="no": dom.ts skips that).
    document.documentElement.classList.add('notranslate');
    document.head.insertAdjacentHTML('beforeend', '<meta name="google" content="notranslate">');
    const font = document.createElement('link');
    font.rel = 'stylesheet';
    font.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap';
    document.head.appendChild(font);
    await ensureGu().then(() => startDomTranslation()).catch(e => console.error('Gujarati could not load', e));
  }
  // Gujarati PDFs only: load the words in the background for the first print.
  else if (getDocLang() === 'gu') ensureGu().catch(() => undefined);
  const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>
  );
  mounted = true;
}
boot();

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();

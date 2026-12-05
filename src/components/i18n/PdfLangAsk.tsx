import React from 'react';
import { createRoot } from 'react-dom/client';
import Modal from '../ui/Modal';
import { LANGS, getDocLang } from '../../i18n/lang';
import type { Lang } from '../../i18n/engine';
import '../../styles/lang.css';

// Language names stay as written, so anyone can pick either whatever the screens are in.
export type DocAction = 'download' | 'print' | 'share';
const TITLE: Record<DocAction, string> = { download: 'Download PDF', print: 'Print', share: 'Share PDF' };
const QUESTION: Record<DocAction, string> = { download: 'Which language should the PDF be in?', print: 'Which language should the print be in?', share: 'Which language should the PDF be in?' };

const Ask: React.FC<{ action: DocAction; onPick: (l: Lang | null) => void }> = ({ action, onPick }) => {
  const last = getDocLang();
  const order = [...LANGS].sort((a, b) => Number(b.id === last) - Number(a.id === last));
  return (
    <Modal title={TITLE[action]} onClose={() => onPick(null)} width={380}>
      <p className="pdf-ask-sub">{QUESTION[action]}</p>
      <div className="pdf-ask" role="group" aria-label="PDF language">
        {order.map(l => (
          <button key={l.id} type="button" className={`ui-btn${l.id === last ? ' primary' : ''}`} autoFocus={l.id === last} onClick={() => onPick(l.id)}>
            <span translate="no">{l.label}</span>{l.id === last && <small>Last used</small>}
          </button>
        ))}
      </div>
    </Modal>
  );
};

/** Asks which language a PDF or print goes out in; null when closed without picking. */
export function askDocLang(action: DocAction = 'download'): Promise<Lang | null> {
  return new Promise(resolve => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const done = (l: Lang | null) => { root.unmount(); host.remove(); resolve(l); };
    root.render(<Ask action={action} onPick={done} />);
  });
}

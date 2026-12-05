import { act, fireEvent, screen } from '@testing-library/react';
import { askDocLang } from './PdfLangAsk';

Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }) });
afterEach(() => localStorage.removeItem('ss-doc-lang'));

it('asks the PDF language, last used first, and gives back the pick', async () => {
  localStorage.setItem('ss-doc-lang', 'gu');
  let picked: Promise<string | null>;
  act(() => { picked = askDocLang(); });
  const buttons = await screen.findAllByRole('button', { name: /English|ગુજરાતી/ });
  expect(buttons[0]).toHaveTextContent('ગુજરાતીLast used');
  fireEvent.click(screen.getByRole('button', { name: /English/ }));
  expect(await picked!).toBe('en');
  expect(screen.queryByText('Which language should the PDF be in?')).toBeNull();
});

it('gives back null when closed without picking', async () => {
  let picked: Promise<string | null>;
  act(() => { picked = askDocLang(); });
  await screen.findByText('Which language should the PDF be in?');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(await picked!).toBeNull();
});

import React, { useState } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { loadDictionary, setOverrides, tr } from './engine';
import { startDomTranslation, stopDomTranslation } from './dom';

const flush = () => act(() => new Promise(r => setTimeout(r, 0)));

beforeEach(() => loadDictionary({
  Save: 'સાચવો', Lunch: 'બપોરનું ભોજન', '{0} dishes': '{0} વાનગીઓ', 'Search dishes': 'વાનગી શોધો',
  'Remove the {0} payment?': '{0} ની ચુકવણી કાઢી નાખવી?', Dinner: 'રાત્રિ ભોજન', 'Paneer Tikka': 'પનીર ટિક્કા',
}, { Dec: 'ડિસે', Jan: 'જાન્યુ' }));
afterEach(stopDomTranslation);

const Demo: React.FC = () => {
  const [n, setN] = useState(3);
  const [meal, setMeal] = useState('Lunch');
  const [text, setText] = useState('Save');
  return (
    <div>
      <button onClick={() => setN(n + 1)}>Save</button>
      <span data-testid="count">{n} dishes</span>
      <select data-testid="meal" value={meal} onChange={e => setMeal(e.target.value)}>
        {['Lunch', 'Dinner'].map(m => <option key={m} value={m}>{m}</option>)}
      </select>
      <span data-testid="picked">{meal}</span>
      <input data-testid="box" placeholder="Search dishes" value={text} onChange={e => setText(e.target.value)} />
      <p translate="no" data-testid="raw">Save</p>
      <p data-testid="date">5 Dec 2026</p>
    </div>
  );
};

test('translates text, joined sentences, attributes and tokens; leaves inputs and translate=no alone', async () => {
  render(<Demo />);
  startDomTranslation(document.body);
  await flush();
  expect(screen.getByRole('button').textContent).toBe('સાચવો');
  expect(screen.getByTestId('count').textContent).toBe('3 વાનગીઓ');
  expect(screen.getByTestId('box')).toHaveAttribute('placeholder', 'વાનગી શોધો');
  expect((screen.getByTestId('box') as HTMLInputElement).value).toBe('Save');
  expect(screen.getByTestId('raw').textContent).toBe('Save');
  expect(screen.getByTestId('date').textContent).toBe('5 ડિસે 2026');

  fireEvent.click(screen.getByRole('button'));
  await flush();
  expect(screen.getByTestId('count').textContent).toBe('4 વાનગીઓ');

  // Option values stay English, so the saved value never changes language.
  fireEvent.change(screen.getByTestId('meal'), { target: { value: 'Dinner' } });
  await flush();
  expect((screen.getByTestId('meal') as HTMLSelectElement).value).toBe('Dinner');
  expect(screen.getByTestId('picked').textContent).toBe('રાત્રિ ભોજન');
});

test('owner overrides win and pattern holes translate data', () => {
  expect(tr('gu', 'Remove the Dinner payment?')).toBe('રાત્રિ ભોજન ની ચુકવણી કાઢી નાખવી?');
  setOverrides({ Save: 'સેવ', 'Ringan Bataka Nu Shaak': 'રીંગણ બટાકાનું શાક' });
  expect(tr('gu', ' Save ')).toBe(' સેવ ');
  expect(tr('gu', 'Lunch · Ringan Bataka Nu Shaak')).toBe('બપોરનું ભોજન · રીંગણ બટાકાનું શાક');
  expect(tr('gu', 'Unknown customer')).toBe('Unknown customer');
  expect(tr('en', 'Save')).toBe('Save');
  setOverrides({});
});

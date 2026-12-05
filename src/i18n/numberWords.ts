// Amount in words in Gujarati, Indian system: "રૂપિયા એક લાખ બે હજાર સાતસો પચાસ પૂરા".
import W from './gu/numbers.json';

const hundreds = (n: number) => {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  // 200 is its own word (બસો), not બે + સો.
  return [h === 2 ? W.twoHundred : h ? `${W.units[h]}${W.hundred}` : '', rest ? W.units[rest] : ''].filter(Boolean).join(' ');
};

const words = (n: number): string => {
  if (n === 0) return W.units[0];
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7);
  if (crore) parts.push(`${words(crore)} ${W.crore}`);
  const lakh = Math.floor((n % 1e7) / 1e5);
  if (lakh) parts.push(`${W.units[lakh]} ${W.lakh}`);
  const thousand = Math.floor((n % 1e5) / 1e3);
  if (thousand) parts.push(`${W.units[thousand]} ${W.thousand}`);
  const rest = n % 1e3;
  if (rest) parts.push(hundreds(rest));
  return parts.join(' ');
};

export const amountInWordsGu = (amount: number) => {
  const total = Math.round(Math.abs(amount) * 100);
  const rupees = Math.floor(total / 100);
  const paise = total % 100;
  return `${W.rupees} ${words(rupees)}${paise ? ` ${W.and} ${W.units[paise]} ${W.paise}` : ''} ${W.only}`;
};

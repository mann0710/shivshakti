import type { GrowsWith, KitchenItem, KitchenSection } from '../../../types/kitchen';

type Row = [name: string, gu: string, unit: string, grows: GrowsWith];

// Common Gujarati-catering groceries with their Gujarati names (data saved with each item, not screen text).
// i18n-skip-file
const STARTER: [section: string, gu: string, items: Row[]][] = [
  ['Grains & flour', 'અનાજ અને લોટ', [['Rice', 'ચોખા', 'kg', 'guests'], ['Wheat flour', 'ઘઉંનો લોટ', 'kg', 'guests'], ['Gram flour (besan)', 'ચણાનો લોટ (બેસન)', 'kg', 'dishes'], ['Semolina (rava)', 'રવો', 'kg', 'dishes'], ['Refined flour (maida)', 'મેંદો', 'kg', 'dishes']]],
  ['Pulses', 'કઠોળ', [['Toor dal', 'તુવેર દાળ', 'kg', 'guests'], ['Moong dal', 'મગ દાળ', 'kg', 'dishes'], ['Chana dal', 'ચણા દાળ', 'kg', 'dishes'], ['Kabuli chana', 'કાબુલી ચણા', 'kg', 'dishes']]],
  ['Oil & ghee', 'તેલ અને ઘી', [['Groundnut oil', 'સીંગતેલ', 'L', 'guests'], ['Ghee', 'ઘી', 'kg', 'dishes'], ['Sugar', 'ખાંડ', 'kg', 'guests']]],
  ['Spices', 'મસાલા', [['Salt', 'મીઠું', 'kg', 'guests'], ['Turmeric powder', 'હળદર પાવડર', 'g', 'dishes'], ['Red chilli powder', 'લાલ મરચું પાવડર', 'g', 'dishes'], ['Cumin', 'જીરું', 'g', 'dishes'], ['Mustard seeds', 'રાઈ', 'g', 'dishes'], ['Garam masala', 'ગરમ મસાલો', 'g', 'dishes'], ['Asafoetida (hing)', 'હીંગ', 'g', 'meal']]],
  ['Dairy', 'ડેરી', [['Milk', 'દૂધ', 'L', 'dishes'], ['Curd', 'દહીં', 'kg', 'guests'], ['Paneer', 'પનીર', 'kg', 'dishes']]],
  ['Vegetables', 'શાકભાજી', [['Potato', 'બટાકા', 'kg', 'dishes'], ['Onion', 'ડુંગળી', 'kg', 'dishes'], ['Tomato', 'ટામેટાં', 'kg', 'dishes'], ['Green chilli', 'લીલા મરચાં', 'kg', 'dishes'], ['Coriander', 'ધાણા', 'bunch', 'guests'], ['Ginger', 'આદુ', 'kg', 'dishes']]],
  ['Disposables', 'ડિસ્પોઝેબલ', [['Paper plates', 'પેપર પ્લેટ', 'pcs', 'guests'], ['Paper napkins', 'પેપર નેપકિન', 'packet', 'guests'], ['Water glasses', 'પાણીના ગ્લાસ', 'pcs', 'guests']]],
];

// Sections to add (reusing ones already there by English name) and the items under them.
export function starterRows(existing: KitchenSection[]) {
  const top = Math.max(0, ...existing.map(s => s.sort + 1));
  const sections: KitchenSection[] = [];
  const items: Partial<KitchenItem>[] = [];
  STARTER.forEach(([name, nameGu, rows]) => {
    let sec = existing.find(s => s.name_en.toLowerCase() === name.toLowerCase());
    if (!sec) { sec = { id: crypto.randomUUID(), name_en: name, name_gu: nameGu, page: 1, sort: top + sections.length }; sections.push(sec); }
    const sectionId = sec.id;
    rows.forEach(([name_en, name_gu, unit, grows_with], sort) => items.push({
      section_id: sectionId, name_en, name_gu, unit, pack_size: null, pack_label: '', price: null,
      supplier_id: null, grows_with, usually: 'we', sort, active: true,
    }));
  });
  return { sections, items };
}

export const STARTER_COUNT = STARTER.reduce((n, [, rows]) => n + rows.length, 0);

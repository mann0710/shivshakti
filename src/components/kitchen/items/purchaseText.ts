import type { KitchenItem, Supplier } from '../../../types/kitchen';

// i18n-skip: supplier message, sent as written
export const purchaseText = (s: Supplier, items: KitchenItem[], from: string) => [`${s.name}, purchase list${from ? ` from ${from}` : ''}:`, ...items.filter(i => i.active && i.supplier_id === s.id).map(i => `• ${i.name_en || i.name_gu} (${i.unit})`)].join('\n');

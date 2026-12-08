import React, { useState } from 'react';
import { Picks } from '../ui/Picks';
import { bookingTitle } from '../labour/events';
import { CATEGORIES, outNow } from './stock';
import { inr } from '../../lib/money';
import type { WorkSettings } from '../../hooks/useCompany';
import type { Booking } from '../../types';
import type { Equipment, EquipmentCategory, EquipmentMove } from '../../types/kitchen';

interface Props {
  items: Equipment[]; moves: EquipmentMove[]; bookings: Map<string, Booking>;
  mode: WorkSettings['vessels']; showMoney: boolean; canEdit: boolean; onOpen: (e: Equipment) => void;
}

const FILTERS: { id: EquipmentCategory | 'all'; label: string }[] = [{ id: 'all', label: 'All' }, ...CATEGORIES];

// What we own, what is out at events now, and where we rent from.
const ItemsTab: React.FC<Props> = ({ items, moves, bookings, mode, showMoney, canEdit, onOpen }) => {
  const [cat, setCat] = useState<EquipmentCategory | 'all'>('all');
  const list = items.filter(i => cat === 'all' || i.category === cat);
  const out = (i: Equipment) => {
    const away = moves.filter(m => m.equipment_id === i.id && outNow([m]) > 0);
    return away.length ? `${outNow(away)} · ${away.map(m => bookingTitle(bookings, m.booking_id)).join(', ')}` : '0';
  };

  if (!items.length) return <div className="ki-card ki-empty"><b>No items yet</b>Add your vessels, dinner sets, crockery and tent pieces to plan each event.</div>;

  return (
    <>
      <div className="ki-bar"><Picks label="Show kind" hideLabel full={false} options={FILTERS} value={cat} onPick={setCat} /></div>
      <div className="ki-card">
        <table className="ki-list">
          <thead><tr>
            <th scope="col">Item</th>
            {mode !== 'rent' && <><th scope="col" className="r">Own</th><th scope="col">Out now</th></>}
            {mode !== 'own' && <th scope="col">Rent from</th>}
            {mode !== 'own' && showMoney && <th scope="col" className="r">Rent rate</th>}
            <th scope="col" className="keep"><span className="st-sr">Actions</span></th>
          </tr></thead>
          <tbody>
            {list.map(i => (
              <tr key={i.id}>
                <td><b>{i.name}</b><div className="ki-muted">{CATEGORIES.find(c => c.id === i.category)?.label}</div></td>
                {mode !== 'rent' && <><td className="r num">{i.owned}</td><td>{out(i)}</td></>}
                {mode !== 'own' && <td>{i.rent_from || '—'}</td>}
                {mode !== 'own' && showMoney && <td className="r num">{i.rent_rate == null ? '—' : `${inr(i.rent_rate)} / day`}</td>}
                <td className="keep r">{canEdit && <button type="button" className="ki-link" onClick={() => onOpen(i)}>Edit</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <div className="ki-empty">Nothing of this kind yet.</div>}
      </div>
    </>
  );
};

export default ItemsTab;

import React from 'react';
import toast from 'react-hot-toast';
import { sectionsApi } from '../../../hooks/useKitchen';
import type { KitchenSection } from '../../../types/kitchen';

interface Props {
  sections: KitchenSection[];
  counts: Record<string, number>;
  current?: string;
  canEdit: boolean;
  onPick: (id: string) => void;
  onEdit: (s: KitchenSection | 'new') => void;
}

// Sections in printed-sheet order, with item counts; editors can rename and move them.
const SectionNav: React.FC<Props> = ({ sections, counts, current, canEdit, onPick, onEdit }) => {
  const save = sectionsApi.useSave();

  // Sorts may be tied (default 0), so renumber the whole list rather than swap two values.
  const move = (i: number, by: -1 | 1) => {
    const list = [...sections];
    onPick(sections[i].id);
    [list[i], list[i + by]] = [list[i + by], list[i]];
    save.mutate(list.map((s, sort) => ({ ...s, sort })), { onError: e => toast.error((e as Error).message) });
  };

  return (
    <section className="kx-nav ki-card" aria-label="Sections">
      <ul>
        {sections.map((s, i) => {
          const name = s.name_en || s.name_gu;
          return (
            <li key={s.id} className={s.id === current ? 'on' : ''}>
              <button type="button" className="kx-nav-name" aria-current={s.id === current ? 'true' : undefined} onClick={() => onPick(s.id)}>
                <span>{s.name_gu && s.name_en ? `${s.name_en} · ${s.name_gu}` : name}</span>
                <span className="ki-muted">{counts[s.id] ?? 0}</span>
              </button>
              {canEdit && s.id === current && (
                <span className="kx-nav-tools">
                  <button type="button" aria-label={`Move ${name} up`} disabled={i === 0 || save.isPending} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" aria-label={`Move ${name} down`} disabled={i === sections.length - 1 || save.isPending} onClick={() => move(i, 1)}>↓</button>
                  <button type="button" aria-label={`Rename ${name}`} onClick={() => onEdit(s)}>✎</button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {canEdit && <button type="button" className="ki-link kx-nav-add" onClick={() => onEdit('new')}>+ Section</button>}
    </section>
  );
};

export default SectionNav;

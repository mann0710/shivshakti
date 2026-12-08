import React from 'react';
import type { LeadRow } from '../../lib/leads';

// Money › Overview: where enquiries came from and how many were booked; hidden until someone notes a source.
const LeadsCard: React.FC<{ rows: LeadRow[] }> = ({ rows }) => {
  if (!rows.some(r => r.source !== 'Not noted')) return null;
  const total = rows.reduce((s, r) => s + r.enquiries, 0);
  const lost = rows.flatMap(r => Object.entries(r.lost)).reduce<Record<string, number>>((m, [k, n]) => ({ ...m, [k]: (m[k] ?? 0) + n }), {});
  return (
    <section aria-label="Where enquiries come from" className="mx-card pad">
      <h2 style={{ fontSize: 16, fontWeight: 700 }}>Where enquiries come from</h2>
      <p style={{ fontSize: 13, color: 'var(--muted)' }}>{`${total} enquiries in these dates`}</p>
      <table style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse', marginTop: 8 }}>
        <thead><tr style={{ textAlign: 'left', color: 'var(--muted)', fontSize: 12 }}><th scope="col">Came from</th><th scope="col" style={{ textAlign: 'right' }}>Enquiries</th><th scope="col" style={{ textAlign: 'right' }}>Booked</th><th scope="col" style={{ textAlign: 'right' }}>Rate</th></tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.source} style={{ borderTop: '1px solid #F0EFEA' }}><td style={{ padding: '7px 0' }}>{r.source}</td><td className="num" style={{ textAlign: 'right' }}>{r.enquiries}</td><td className="num" style={{ textAlign: 'right' }}>{r.booked}</td><td className="num" style={{ textAlign: 'right' }}>{`${r.rate}%`}</td></tr>
        ))}</tbody>
      </table>
      {Object.keys(lost).length > 0 && <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 8 }}>{`Lost: ${Object.entries(lost).map(([k, n]) => `${k} ${n}`).join(' · ')}`}</p>}
    </section>
  );
};

export default LeadsCard;

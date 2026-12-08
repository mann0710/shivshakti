import React, { useState } from 'react';
import ItemsTab from '../components/kitchen/items/ItemsTab';
import SuppliersTab from '../components/kitchen/items/SuppliersTab';
import '../styles/kitchen.css';
import '../styles/settings.css';
import '../styles/settings-data.css';
import '../styles/kitchen-items.css';

const TABS = [['items', 'Items'], ['suppliers', 'Suppliers']] as const;
type Tab = typeof TABS[number][0];

// Kitchen › Items & suppliers: what the chef writes on the sheet, and who it is bought from.
const KitchenItems: React.FC = () => {
  const [tab, setTab] = useState<Tab>('items');
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Items & suppliers</h1>
          <nav aria-label="Items and suppliers views" className="page-tabs">
            {TABS.map(([t, label]) => <button key={t} type="button" className={tab === t ? 'on' : ''} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>{label}</button>)}
          </nav>
        </div>
      </div>
      {tab === 'items' ? <ItemsTab /> : <SuppliersTab />}
    </div>
  );
};

export default KitchenItems;

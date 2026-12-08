import React from 'react';
import { Navigate } from '../hooks/useNavIntent';
import { useRecordRoute } from '../hooks/useRoute';
import SheetsList from '../components/kitchen/sheets/SheetsList';
import SheetEditor from '../components/kitchen/sheets/SheetEditor';
import DaySheet from '../components/kitchen/sheets/DaySheet';
import '../styles/kitchen.css';
import '../styles/kitchen-sheets.css';
import '../styles/settings.css';
import '../styles/settings-data.css';

// Requirement sheets: the list, one sheet (/requirement-sheets/<id>) or a day's combined list (/requirement-sheets/day/<date>).
const KitchenSheets: React.FC<{ onNavigate?: Navigate }> = () => {
  const { id, open, close } = useRecordRoute('kitchen_sheets');
  if (id?.startsWith('day/')) return <DaySheet date={id.slice(4)} onOpen={open} onBack={close} />;
  if (id) return <SheetEditor key={id} id={id} onBack={close} />;
  return <SheetsList onOpen={open} />;
};

export default KitchenSheets;

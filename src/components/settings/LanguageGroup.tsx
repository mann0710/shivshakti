import React from 'react';
import { Panel, Row } from './SettingsUi';
import { LangToggle, useDocLang } from '../i18n/LangControls';
import { UI_LANG, setUiLang } from '../../i18n/lang';
import NamesTable from './NamesTable';

// Screen and PDF language for this device, and the Gujarati names everyone shares.
const LanguageGroup: React.FC = () => {
  const [doc, setDoc] = useDocLang();
  return (
    <Panel id="language" title="Language & Gujarati names" sub="Screens and PDFs in English or Gujarati; names you write here show on every device.">
      <div className="st-rows">
        <Row label="Screens on this device" note="Reloads the app. Names you typed stay as typed.">
          <LangToggle value={UI_LANG} onChange={setUiLang} label="Screen language" />
        </Row>
        <Row label="PDFs and prints" note="Default for quotes, invoices, bills and menus; each Send or Print box can change it.">
          <LangToggle value={doc} onChange={setDoc} label="PDF language" />
        </Row>
      </div>
      <NamesTable />
    </Panel>
  );
};

export default LanguageGroup;

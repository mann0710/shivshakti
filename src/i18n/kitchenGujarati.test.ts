import { dictionary, tokens } from './gu';
import { loadDictionary, tr } from './engine';

// Sentences the kitchen screens build at run time read fully in Gujarati.
describe('kitchen screens in Gujarati', () => {
  beforeAll(() => loadDictionary(dictionary, tokens));
  const gu = (s: string) => tr('gu', s);
  const noEnglish = (s: string) => expect(gu(s)).not.toMatch(/[A-Za-z]{3,}/);

  it('reads the sheet editor lines', () => {
    noEnglish('41 of 64 filled');
    noEnglish('Fill all suggestions');
    noEnglish('Show only filled');
    expect(gu('Suggested 1.4 kg')).toContain('1.4');
  });

  it('reads the dialogs and banners', () => {
    noEnglish('146 empty items get the suggested quantity. Items the chef already typed stay as they are.');
    noEnglish('Requirement sheets');
    noEnglish('Nothing left over');
    noEnglish('450 L is far from the suggestion (45 L). Did you mean 45?');
    noEnglish('Guests changed after this sheet was final: 450 → 480. Typed numbers never change by themselves.');
  });
});

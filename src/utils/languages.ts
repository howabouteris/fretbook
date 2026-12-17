import type { Language, RomanizationSystem, ScriptVariant } from '../types/song';
import { CHINESE_LANGUAGES } from './songSource';

export const DEFAULT_ROMANIZATION: Record<Language, RomanizationSystem> = {
  Mandarin: 'pinyin',
  Cantonese: 'jyutping',
  Hokkien: 'tai-lo',
  Teochew: 'peng-im',
  Hakka: 'other',
  Bahasa: 'none',
  Japanese: 'romaji',
  Korean: 'revised-romanization',
  // Vietnamese and Spanish are written in Latin letters already.
  Vietnamese: 'none',
  // The Royal Thai General System, Thailand's official romanisation. It doesn't mark tones.
  Thai: 'rtgs',
  Spanish: 'none',
  English: 'none',
  Other: 'other',
};

export function defaultScript(language: Language, current?: ScriptVariant): ScriptVariant {
  if (CHINESE_LANGUAGES.includes(language)) return current === 'simplified' || current === 'mixed' ? current : 'traditional';
  if (language === 'Japanese') return 'japanese';
  if (language === 'Korean') return 'hangul';
  if (language === 'Thai') return 'thai';
  return 'latin';
}

/**
 * Best guess from the characters used, ignoring [chord] markup. It can't tell
 * Mandarin from Cantonese or Hokkien, so Han text defaults to Mandarin and the
 * user picks the dialect.
 */
export function guessLanguage(text: string): Language | null {
  const lyrics = text.replace(/\[[^\]]*\]/g, '').replace(/\{[^}]*\}/g, '');
  const count = (re: RegExp) => (lyrics.match(re) ?? []).length;
  const kana = count(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
  const hangul = count(/\p{Script=Hangul}/gu);
  const han = count(/\p{Script=Han}/gu);
  const latin = count(/[A-Za-z]/g);
  const thai = count(/\p{Script=Thai}/gu);
  if (kana > 0 && kana * 4 >= han) return 'Japanese';
  if (hangul > 0) return 'Korean';
  if (thai > 0 && thai * 2 >= han) return 'Thai';
  if (han > 0) return /[嘅咗喺唔哋冇佢啲嚟]/u.test(lyrics) ? 'Cantonese' : 'Mandarin';
  // Letters only Vietnamese uses (ơ, ư, đ, ă and stacked tone marks), then Spanish (ñ, ¿, ¡).
  if (/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/iu.test(lyrics)) return 'Vietnamese';
  if (/[ñ¿¡]/iu.test(lyrics)) return 'Spanish';
  if (latin > 0) return 'English';
  return null;
}

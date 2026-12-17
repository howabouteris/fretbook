import { describe, expect, it } from 'vitest';
import { DEFAULT_ROMANIZATION, defaultScript, guessLanguage } from '../src/utils/languages';
import { PROMPTS } from '../src/services/aiSongAssistant';

describe('more languages', () => {
  it('guesses Thai, Vietnamese and Spanish from the lyrics', () => {
    expect(guessLanguage('[C]ฉันรักเธอ')).toBe('Thai');
    expect(guessLanguage('[G]Em ơi đừng khóc')).toBe('Vietnamese');
    expect(guessLanguage('[Am]¿Dónde estás, mañana?')).toBe('Spanish');
    expect(guessLanguage('[G]I love you')).toBe('English');
    expect(guessLanguage('[G]我愛你')).toBe('Mandarin');
  });

  it('gives each its usual romanisation and script', () => {
    expect(DEFAULT_ROMANIZATION.Thai).toBe('rtgs');
    expect(DEFAULT_ROMANIZATION.Vietnamese).toBe('none');
    expect(DEFAULT_ROMANIZATION.Spanish).toBe('none');
    expect(defaultScript('Thai')).toBe('thai');
    expect(defaultScript('Vietnamese')).toBe('latin');
  });

  it('tells the AI the language, but never "(Other)"', () => {
    expect(PROMPTS.lookup({ title: 'Hello', language: 'Vietnamese' })).toContain('"Hello" (Vietnamese).');
    expect(PROMPTS.lookup({ title: 'Hello', language: 'Other' })).not.toContain('Other');
    expect(PROMPTS.tempo({ title: 'Hello', language: 'Other' })).not.toContain('Other');
    expect(PROMPTS.romanize({ language: 'Thai', system: 'rtgs', units: ['รัก'] })).toContain('Royal Thai General System');
  });
});

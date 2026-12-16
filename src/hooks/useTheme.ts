import { useEffect } from 'react';
import { useLocalSetting } from './useLocalSetting';

export type Theme = 'light' | 'dark' | 'system';

export function useTheme() {
  const [theme, setTheme] = useLocalSetting<Theme>('theme', 'system');
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      // Both theme-color tags (light and dark) follow the theme picked here, not just the system's.
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#070519' : '#f1f0f9'));
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  return [theme, setTheme] as const;
}

export type TextSize = 'standard' | 'large' | 'xl';
export const TEXT_SIZES: { value: TextSize; label: string; scale: string }[] = [
  { value: 'standard', label: 'Standard', scale: '100%' },
  { value: 'large', label: 'Large', scale: '112.5%' },
  { value: 'xl', label: 'Extra large', scale: '125%' },
];

/** Scales all text (and the spacing around it) by setting the root font size. Large by default. */
export function useTextSize() {
  const [size, setSize] = useLocalSetting<TextSize>('textSize', 'large');
  useEffect(() => {
    document.documentElement.style.fontSize = TEXT_SIZES.find((t) => t.value === size)?.scale ?? '112.5%';
  }, [size]);
  return [size, setSize] as const;
}

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Language } from '../types/song';
import { EMPTY_PROGRESS_FILTER, type ProgressFilter } from '../utils/progress';

export interface LibraryFilters {
  query: string;
  languages: Language[];
  progression: string;
  tag: string;
  /** artistKey() of one artist, or '' for any. */
  artist: string;
  includeRotations: boolean;
  progress: ProgressFilter;
}

interface Ctx {
  filters: LibraryFilters;
  setFilters: (f: Partial<LibraryFilters>) => void;
  toggleLanguage: (l: Language) => void;
  reset: () => void;
  activeCount: number;
}

const EMPTY: LibraryFilters = { query: '', languages: [], progression: '', tag: '', artist: '', includeRotations: false, progress: EMPTY_PROGRESS_FILTER };
const FiltersContext = createContext<Ctx | null>(null);

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [filters, set] = useState<LibraryFilters>(EMPTY);
  const value = useMemo<Ctx>(
    () => ({
      filters,
      setFilters: (f) => set((prev) => ({ ...prev, ...f })),
      toggleLanguage: (l) =>
        set((prev) => ({ ...prev, languages: prev.languages.includes(l) ? prev.languages.filter((x) => x !== l) : [...prev.languages, l] })),
      reset: () => set(EMPTY),
      activeCount: filters.languages.length + (filters.progression ? 1 : 0) + (filters.tag ? 1 : 0) + (filters.artist ? 1 : 0) + Object.values(filters.progress).filter(Boolean).length,
    }),
    [filters],
  );
  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
}

export function useFilters() {
  const ctx = useContext(FiltersContext);
  if (!ctx) throw new Error('useFilters must be used inside FiltersProvider');
  return ctx;
}

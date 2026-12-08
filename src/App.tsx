import { FiltersProvider } from './context/FiltersContext';
import { ToastProvider } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';

export default function App() {
  return (
    <ToastProvider>
      <FiltersProvider>
        <AppShell />
      </FiltersProvider>
    </ToastProvider>
  );
}

import { Toaster as SonnerToaster } from 'sonner';

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      toastOptions={{
        className: 'border border-border bg-card text-card-foreground shadow-lg text-sm',
      }}
    />
  );
}

import { useState } from 'react';
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import { AppShell } from '@/components/layout/app-shell';
import { CommandPalette } from '@/components/shared/command-palette';
import { QuickAddDialog } from '@/features/collection/quick-add-dialog';
import { QrScannerDialog } from '@/features/storage/qr-scanner-dialog';

export interface RouterContext {
  queryClient: QueryClient;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        <AppShell
          onOpenQuickAdd={() => setQuickAddOpen(true)}
          onOpenCommandPalette={() => setCommandOpen(true)}
        >
          <Outlet />
        </AppShell>
        <QuickAddDialog open={quickAddOpen} onOpenChange={setQuickAddOpen} />
        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          onOpenQuickAdd={() => setQuickAddOpen(true)}
          onOpenScanner={() => setScannerOpen(true)}
        />
        <QrScannerDialog open={scannerOpen} onOpenChange={setScannerOpen} />
        <Toaster />
        {import.meta.env.DEV && (
          <>
            <TanStackRouterDevtools position="bottom-left" />
            <ReactQueryDevtools buttonPosition="bottom-left" />
          </>
        )}
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function ErrorComponent({ error }: { error: unknown }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : 'An unexpected error occurred.'}
      </p>
      <Button variant="outline" size="sm" className="mt-5" asChild>
        <Link to="/">Return to garage</Link>
      </Button>
    </div>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
  errorComponent: ErrorComponent,
});

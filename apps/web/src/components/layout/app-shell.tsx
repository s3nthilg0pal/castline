import { useState, type ReactNode } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  CarProfile,
  Gear,
  Heart,
  List,
  MagnifyingGlass,
  Moon,
  Plus,
  SidebarSimple,
  Sparkle,
  SquaresFour,
  Stack,
  Sun,
} from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { aiQueueListQueryOptions, meQueryOptions } from '@/lib/query-options';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'My Garage', icon: CarProfile },
  { to: '/queue', label: 'AI Jobs', icon: Sparkle },
  { to: '/favourites', label: 'Favourites', icon: Heart },
  { to: '/smart-collections', label: 'Smart Collections', icon: Stack },
  { to: '/storage', label: 'Storage', icon: Archive },
  { to: '/manage', label: 'Manage', icon: SquaresFour },
  { to: '/settings', label: 'Settings', icon: Gear },
] as const;

export interface AppShellProps {
  children: ReactNode;
  onOpenQuickAdd: () => void;
  onOpenCommandPalette: () => void;
}

export function AppShell({ children, onOpenQuickAdd, onOpenCommandPalette }: AppShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const me = useQuery(meQueryOptions());
  const aiQueue = useQuery(aiQueueListQueryOptions());
  const aiReviewCount = aiQueue.data?.counts.needs_review ?? 0;
  const aiActiveCount = (aiQueue.data?.counts.queued ?? 0) + (aiQueue.data?.counts.processing ?? 0);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const isActive = (to: string) =>
    to === '/' ? pathname === '/' || pathname.startsWith('/cars') : pathname.startsWith(to);

  const renderNav = (compact: boolean, closeMobile?: () => void) => (
    <nav className="flex flex-col gap-1" aria-label="Primary navigation">
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={closeMobile}
            title={compact ? item.label : undefined}
            className={cn(
              'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              active
                ? cn(
                    'bg-accent text-accent-foreground',
                    compact ? 'ring-1 ring-brand-track/50' : 'border-l-2 border-brand-track pl-2.5',
                  )
                : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
              compact && 'justify-center px-2',
            )}
          >
            <Icon
              size={18}
              weight={active ? 'fill' : 'regular'}
              className={cn('shrink-0', active && 'text-brand-track')}
            />
            {!compact && <span className="truncate">{item.label}</span>}
            {!compact && item.to === '/queue' && (aiReviewCount > 0 || aiActiveCount > 0) && (
              <span
                className={cn(
                  'ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none',
                  aiReviewCount > 0
                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    : 'bg-sky-500/20 text-sky-700 dark:text-sky-300',
                )}
                title={
                  aiReviewCount > 0
                    ? `${aiReviewCount} awaiting review`
                    : `${aiActiveCount} processing`
                }
              >
                {aiReviewCount > 0 ? aiReviewCount : aiActiveCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex md:flex-col md:sticky md:top-0 md:h-screen border-r border-sidebar-border bg-sidebar transition-all duration-150 shrink-0',
          collapsed ? 'w-[64px]' : 'w-[228px]',
        )}
      >
        <div
          className="h-[3px] w-full shrink-0 bg-gradient-to-r from-[var(--brand-flame)] via-[var(--brand-track)] to-[var(--brand-gold)]"
          aria-hidden="true"
        />
        <div
          className={cn(
            'flex h-14 items-center border-b border-sidebar-border px-3',
            collapsed ? 'justify-center' : 'justify-between',
          )}
        >
          {!collapsed && (
            <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <img src="/favicon.svg" alt="" className="h-7 w-7 rounded-md shrink-0" />
              <span className="text-sm">Castline</span>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((c) => !c)}
          >
            <SidebarSimple size={16} />
          </Button>
        </div>

        <div className="space-y-2 p-3">
          <Button
            className={cn('w-full', collapsed && 'px-0')}
            size="sm"
            onClick={onOpenQuickAdd}
            title={collapsed ? 'Add Car' : undefined}
          >
            <Plus size={15} weight="bold" />
            {!collapsed && <span>Add Car</span>}
          </Button>
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Search or jump to… (⌘K)"
            aria-label="Open command palette"
            className={cn(
              'flex h-8 w-full items-center gap-2 rounded-md border border-input bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer',
              collapsed && 'justify-center px-0',
            )}
          >
            <MagnifyingGlass size={14} className="shrink-0" />
            {!collapsed && (
              <>
                <span className="truncate">Search…</span>
                <kbd className="ml-auto rounded border border-border bg-muted px-1 py-0.5 font-sans text-[10px] font-medium text-muted-foreground">
                  ⌘K
                </kbd>
              </>
            )}
          </button>
        </div>

        <div className="flex-1 px-2.5 py-1">{renderNav(collapsed)}</div>

        <div className="border-t border-sidebar-border p-3 space-y-2">
          <button
            type="button"
            onClick={toggleTheme}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer',
              collapsed && 'justify-center px-0',
            )}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            {!collapsed && <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>}
          </button>
          {!collapsed && me.data?.user && (
            <p className="truncate px-2.5 text-[11px] text-muted-foreground">{me.data.user}</p>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[260px] max-w-[80vw]">
          <div
            className="h-[3px] w-full shrink-0 bg-gradient-to-r from-[var(--brand-flame)] via-[var(--brand-track)] to-[var(--brand-gold)]"
            aria-hidden="true"
          />
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <img src="/favicon.svg" alt="" className="h-6 w-6 rounded-md shrink-0" />
              Castline
            </SheetTitle>
          </SheetHeader>
          <div className="p-3 space-y-4">
            <Button
              className="w-full"
              size="sm"
              onClick={() => {
                setMobileOpen(false);
                onOpenQuickAdd();
              }}
            >
              <Plus size={15} weight="bold" />
              Add Car
            </Button>
            {renderNav(false, () => setMobileOpen(false))}
          </div>
          <div className="mt-auto border-t border-border p-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm md:hidden">
          <div
            className="h-[3px] w-full bg-gradient-to-r from-[var(--brand-flame)] via-[var(--brand-track)] to-[var(--brand-gold)]"
            aria-hidden="true"
          />
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Open menu"
                onClick={() => setMobileOpen(true)}
              >
                <List size={18} />
              </Button>
              <Link to="/" className="flex items-center gap-2 font-semibold text-sm tracking-tight">
                <img src="/favicon.svg" alt="" className="h-6 w-6 rounded-md shrink-0" />
                <span>Castline</span>
              </Link>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Open command palette"
                onClick={onOpenCommandPalette}
              >
                <MagnifyingGlass size={16} />
              </Button>
              <Button size="sm" onClick={onOpenQuickAdd}>
                <Plus size={14} weight="bold" />
                Add
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}

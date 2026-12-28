import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowSquareOut, Monitor, Moon, Sun } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import {
  aiStatusQueryOptions,
  healthQueryOptions,
  meQueryOptions,
  settingsQueryOptions,
} from '@/lib/query-options';
import { useTheme, type ColorPalette, type ThemeMode } from '@/hooks/use-theme';

const CURRENCIES = ['NZD', 'AUD', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'CHF', 'SGD', 'HKD'];

export function SettingsPage() {
  const qc = useQueryClient();
  const { theme, setTheme, palette, setPalette } = useTheme();
  const settings = useQuery(settingsQueryOptions());
  const me = useQuery(meQueryOptions());
  const health = useQuery(healthQueryOptions());
  const aiStatus = useQuery(aiStatusQueryOptions());
  const [guestUrl, setGuestUrl] = useState('');

  useEffect(() => {
    setGuestUrl(settings.data?.guestPortalUrl ?? '');
  }, [settings.data?.guestPortalUrl]);

  const updateSettings = useMutation({
    mutationFn: api.settings.update,
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.settings, updated);
      toast.success('Preferences saved');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Personalise your Castline catalogue defaults and appearance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Collection Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Label>Default Currency</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Used when recording optional purchase metadata.
              </p>
            </div>
            <Select
              value={settings.data?.defaultCurrency ?? 'NZD'}
              onValueChange={(v) => updateSettings.mutate({ defaultCurrency: v })}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Label>Default Gallery Density</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Synced with your Castline database.
              </p>
            </div>
            <Select
              value={settings.data?.galleryDensity ?? 'comfortable'}
              onValueChange={(v) =>
                updateSettings.mutate({
                  galleryDensity: v as 'compact' | 'comfortable' | 'large',
                })
              }
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="compact">Compact</SelectItem>
                <SelectItem value="comfortable">Comfortable</SelectItem>
                <SelectItem value="large">Large</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Label>Theme</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Choose light, dark, or match your device setting.
              </p>
            </div>
            <ToggleGroup
              type="single"
              value={theme}
              onValueChange={(v) => {
                if (v === 'light' || v === 'dark' || v === 'system') setTheme(v as ThemeMode);
              }}
            >
              <ToggleGroupItem value="light" aria-label="Light theme">
                <Sun size={14} className="mr-1.5" />
                Light
              </ToggleGroupItem>
              <ToggleGroupItem value="dark" aria-label="Dark theme">
                <Moon size={14} className="mr-1.5" />
                Dark
              </ToggleGroupItem>
              <ToggleGroupItem value="system" aria-label="System theme">
                <Monitor size={14} className="mr-1.5" />
                System
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Label>Color Palette</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Switch between Hot Wheels racing accents and neutral Studio zinc.
              </p>
            </div>
            <ToggleGroup
              type="single"
              value={palette}
              onValueChange={(v) => {
                if (v === 'hot-wheels' || v === 'studio') setPalette(v as ColorPalette);
              }}
            >
              <ToggleGroupItem value="hot-wheels" aria-label="Hot Wheels color palette">
                <span className="mr-1.5 inline-flex items-center -space-x-0.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0057b8] ring-1 ring-background" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5a00] ring-1 ring-background" />
                </span>
                Hot Wheels
              </ToggleGroupItem>
              <ToggleGroupItem value="studio" aria-label="Studio neutral color palette">
                <span
                  className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-zinc-500 ring-1 ring-background"
                  aria-hidden="true"
                />
                Studio
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Guest Portal & QR Sharing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="guest-portal-url">Guest Portal Base URL</Label>
            <p className="text-xs text-muted-foreground">
              Public read-only URL (e.g. your Azure Static Web App) that printable QR labels link
              to. Leave empty to link to this private app instead.
            </p>
            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Input
                id="guest-portal-url"
                type="url"
                placeholder="https://castline-guest.azurestaticapps.net"
                value={guestUrl}
                onChange={(e) => setGuestUrl(e.target.value)}
              />
              <Button
                type="button"
                disabled={updateSettings.isPending}
                onClick={() => updateSettings.mutate({ guestPortalUrl: guestUrl.trim() })}
              >
                Save URL
              </Button>
            </div>
          </div>
          {settings.data?.guestPortalUrl && (
            <a
              href={settings.data.guestPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline underline-offset-4 hover:text-primary/80"
            >
              <ArrowSquareOut size={13} />
              Open Guest Portal ({settings.data.guestPortalUrl})
            </a>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>System & Identity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <span className="text-muted-foreground">Signed in as</span>
            <span className="font-medium">{me.data?.user ?? '—'}</span>
          </div>
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <span className="text-muted-foreground">API status</span>
            <span className="font-medium capitalize">{health.data?.status ?? 'Checking…'}</span>
          </div>
          <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2">
            <span className="text-muted-foreground shrink-0">Database</span>
            <span className="truncate font-mono text-xs text-muted-foreground">
              {health.data?.version ?? '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground shrink-0">AI Vision</span>
            <span className="truncate text-xs font-medium text-foreground">
              {aiStatus.data?.enabled
                ? `Enabled${aiStatus.data.model ? ` (${aiStatus.data.model})` : ''}`
                : 'Not configured (set AI_BASE_URL)'}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

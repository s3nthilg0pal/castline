import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowsClockwise,
  ArrowSquareOut,
  Key,
  Monitor,
  Moon,
  Sparkle,
  Sun,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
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
  aiModelsQueryOptions,
  aiStatusQueryOptions,
  healthQueryOptions,
  meQueryOptions,
  settingsQueryOptions,
} from '@/lib/query-options';
import { useTheme, type ColorPalette, type ThemeMode } from '@/hooks/use-theme';

const CURRENCIES = ['NZD', 'AUD', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'CHF', 'SGD', 'HKD'];

const AI_PRESETS = [
  { label: 'Server default', baseUrl: '', model: '' },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4.1-mini' },
  {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-2.5-flash',
  },
  { label: 'Ollama Cloud', baseUrl: 'https://ollama.com/v1', model: 'gemma4:cloud' },
] as const;

export function SettingsPage() {
  const qc = useQueryClient();
  const { theme, setTheme, palette, setPalette } = useTheme();
  const settings = useQuery(settingsQueryOptions());
  const me = useQuery(meQueryOptions());
  const health = useQuery(healthQueryOptions());
  const aiStatus = useQuery(aiStatusQueryOptions());
  const aiModels = useQuery(aiModelsQueryOptions());
  const [guestUrl, setGuestUrl] = useState('');
  const [aiBaseUrl, setAiBaseUrl] = useState('');
  const [aiModel, setAiModel] = useState('');
  const [aiApiKey, setAiApiKey] = useState('');

  useEffect(() => {
    setGuestUrl(settings.data?.guestPortalUrl ?? '');
  }, [settings.data?.guestPortalUrl]);

  useEffect(() => {
    setAiBaseUrl(settings.data?.aiBaseUrl ?? '');
    setAiModel(settings.data?.aiModel ?? '');
  }, [settings.data?.aiBaseUrl, settings.data?.aiModel]);

  const updateSettings = useMutation({
    mutationFn: api.settings.update,
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.settings, updated);
      void qc.invalidateQueries({ queryKey: queryKeys.ai.status });
      void qc.invalidateQueries({ queryKey: queryKeys.ai.models });
      toast.success('Preferences saved');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleSaveAi = () => {
    const payload: { aiBaseUrl: string; aiModel: string; aiApiKey?: string } = {
      aiBaseUrl: aiBaseUrl.trim(),
      aiModel: aiModel.trim(),
    };
    if (aiApiKey.trim()) {
      payload.aiApiKey = aiApiKey.trim();
    }
    updateSettings.mutate(payload, {
      onSuccess: () => setAiApiKey(''),
    });
  };

  const handleResetAi = () => {
    setAiBaseUrl('');
    setAiModel('');
    setAiApiKey('');
    updateSettings.mutate({ aiBaseUrl: '', aiModel: '', aiApiKey: '' });
  };

  const discoveredModels = aiModels.data?.models ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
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
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="flex items-center gap-2">
            <Sparkle size={16} weight="duotone" className="text-primary" />
            AI Vision / LLM
          </CardTitle>
          {aiStatus.data?.enabled ? (
            <Badge variant="outline" className="text-[11px] font-medium">
              {aiStatus.data.using_custom_settings ? 'Custom override' : 'Server default'}
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[11px]">
              Disabled
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Quick Presets</Label>
            <div className="flex flex-wrap gap-1.5">
              {AI_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => {
                    setAiBaseUrl(preset.baseUrl);
                    setAiModel(preset.model);
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ai-base-url">API Base URL</Label>
            <Input
              id="ai-base-url"
              type="url"
              placeholder={aiStatus.data?.base_url ?? 'https://api.openai.com/v1'}
              value={aiBaseUrl}
              onChange={(e) => setAiBaseUrl(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Any OpenAI-compatible <code>/v1</code> endpoint. Leave blank to inherit the server
              default.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="ai-model">Model</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                disabled={aiModels.isFetching}
                onClick={() => void aiModels.refetch()}
              >
                <ArrowsClockwise size={13} className={aiModels.isFetching ? 'animate-spin' : ''} />
                Refresh models
              </Button>
            </div>
            <Input
              id="ai-model"
              placeholder={aiStatus.data?.model ?? 'e.g. gemma3:4b or gpt-4.1-mini'}
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
            />
            {discoveredModels.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {discoveredModels.map((m) => {
                  const isActive = (aiModel.trim() || aiStatus.data?.model || '') === m;
                  return (
                    <Button
                      key={m}
                      type="button"
                      size="sm"
                      variant={isActive ? 'default' : 'outline'}
                      className="h-7 font-mono text-[11px]"
                      onClick={() => {
                        setAiModel(m);
                        updateSettings.mutate({ aiModel: m });
                      }}
                    >
                      {m}
                    </Button>
                  );
                })}
              </div>
            )}
            {aiModels.data?.error && (
              <p className="text-xs text-amber-600 dark:text-amber-400">{aiModels.data.error}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="ai-api-key" className="flex items-center gap-1.5">
                <Key size={13} />
                API Key
              </Label>
              {settings.data?.aiApiKeyConfigured && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground"
                  disabled={updateSettings.isPending}
                  onClick={() => updateSettings.mutate({ aiApiKey: '' })}
                >
                  Clear custom key
                </Button>
              )}
            </div>
            <Input
              id="ai-api-key"
              type="password"
              autoComplete="new-password"
              placeholder={
                settings.data?.aiApiKeyConfigured
                  ? 'Custom key saved — enter a new key to replace'
                  : 'Leave blank to use server key (or none for local Ollama)'
              }
              value={aiApiKey}
              onChange={(e) => setAiApiKey(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={updateSettings.isPending}
              onClick={handleResetAi}
            >
              Reset to server defaults
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={updateSettings.isPending}
              onClick={handleSaveAi}
            >
              Save AI Settings
            </Button>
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
              Public read-only URL (e.g. https://garage.senthil.nz on Cloudflare) that printable QR
              labels link to. Leave empty to link to this private app instead.
            </p>
            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Input
                id="guest-portal-url"
                type="url"
                placeholder="https://garage.senthil.nz"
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
                : 'Not configured'}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

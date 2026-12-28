// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { AiIdentifyBar } from './ai-identify-bar';

afterEach(() => cleanup());

const statusMock = vi.fn();
const identifyMock = vi.fn();

vi.mock('@/lib/api', () => ({
  api: {
    ai: { status: () => statusMock() as Promise<unknown> },
    cars: { identify: (...args: unknown[]) => identifyMock(...args) as Promise<unknown> },
  },
}));

vi.mock('@/lib/image-normalize', () => ({
  normalizeImageForUpload: async (file: File) => file,
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('AiIdentifyBar', () => {
  const sampleFile = new File(['png'], 'car.png', { type: 'image/png' });

  it('disables identify button when server AI is not configured', async () => {
    statusMock.mockResolvedValueOnce({ enabled: false, model: null });
    renderWithQuery(<AiIdentifyBar files={[sampleFile]} onApply={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/AI identification not configured/i)).toBeTruthy();
    });
    const btn = screen.getByRole('button', { name: /Identify with AI/i }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('calls identify API, invokes onApply, and shows unmatched reference create button', async () => {
    const onApply = vi.fn();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const result = {
      vehicle_manufacturer: 'Porsche',
      vehicle_model: '911 GT3 RS',
      diecast_manufacturer: 'Pop Race',
      scale: '1:64',
      colour: 'Guards Red',
      confidence: 'high',
      model_used: 'mock-vision-1',
      wiki_url: null,
      wiki_title: null,
    };

    statusMock.mockResolvedValueOnce({ enabled: true, model: 'mock-vision-1' });
    identifyMock.mockResolvedValueOnce(result);

    renderWithQuery(
      <AiIdentifyBar
        files={[sampleFile]}
        onApply={onApply}
        lastResult={result}
        unmatchedItems={[{ key: 'brand', kind: 'brand', label: 'Pop Race', onCreate }]}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/mock-vision-1/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Identify with AI/i }));
    await waitFor(() => {
      expect(identifyMock).toHaveBeenCalledTimes(1);
      expect(onApply).toHaveBeenCalledWith(result);
    });

    expect(screen.getByText('high confidence')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Add brand: Pop Race/i }));
    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledTimes(1);
    });
  });
});

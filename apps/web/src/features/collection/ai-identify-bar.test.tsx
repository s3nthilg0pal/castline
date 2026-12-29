// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { AiIdentifyBar } from './ai-identify-bar';

afterEach(() => cleanup());

const statusMock = vi.fn();
const enqueueMock = vi.fn();
const navigateMock = vi.fn();

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
}));

vi.mock('@/lib/api', () => ({
  api: {
    ai: { status: () => statusMock() as Promise<unknown> },
    aiQueue: { enqueue: (...args: unknown[]) => enqueueMock(...args) as Promise<unknown> },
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

  it('queues multiple photos as a single job via aiQueue.enqueue and invokes onQueued', async () => {
    const onQueued = vi.fn();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const secondFile = new File(['jpg'], 'back.jpg', { type: 'image/jpeg' });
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
    enqueueMock.mockResolvedValueOnce({ id: 'job-1', status: 'queued', image_count: 2 });

    renderWithQuery(
      <AiIdentifyBar
        files={[sampleFile, secondFile]}
        defaultLocationId="loc-1"
        isPublic={false}
        onQueued={onQueued}
        lastResult={result}
        unmatchedItems={[{ key: 'brand', kind: 'brand', label: 'Pop Race', onCreate }]}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/mock-vision-1/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Identify with AI/i }));
    await waitFor(() => {
      expect(enqueueMock).toHaveBeenCalledTimes(1);
      expect(enqueueMock).toHaveBeenCalledWith(
        [
          { file: sampleFile, filename: 'car.png' },
          { file: secondFile, filename: 'back.jpg' },
        ],
        {
          defaultLocationId: 'loc-1',
          isPublic: false,
        },
      );
      expect(onQueued).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText('high confidence')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Add brand: Pop Race/i }));
    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledTimes(1);
    });
  });
});

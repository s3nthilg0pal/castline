// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { QrScannerDialog } from './qr-scanner-dialog';

const navigateMock = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
}));

const resolveMock = vi.fn();
vi.mock('@/lib/api', () => ({
  api: {
    lookup: {
      resolve: (code: string) => resolveMock(code) as Promise<unknown>,
    },
  },
}));

describe('QrScannerDialog', () => {
  it('handles missing camera gracefully and navigates on manual short-code lookup', async () => {
    const onOpenChange = vi.fn();
    resolveMock.mockResolvedValueOnce({
      kind: 'location',
      id: 'loc-123',
      name: 'Shelf 1',
      short_code: 'LOC-0001',
      url_path: '/storage/loc-123',
    });

    render(<QrScannerDialog open onOpenChange={onOpenChange} />);

    // Camera API absent in jsdom -> graceful fallback note
    fireEvent.click(screen.getByRole('button', { name: 'Start camera scanner' }));
    await waitFor(() => {
      expect(screen.getByText(/Camera access is not available/i)).toBeTruthy();
    });

    // Manual short-code lookup resolves and navigates
    fireEvent.change(screen.getByLabelText(/Short code/i), { target: { value: 'LOC-0001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    await waitFor(() => {
      expect(resolveMock).toHaveBeenCalledWith('LOC-0001');
      expect(navigateMock).toHaveBeenCalledWith({
        to: '/storage/$locationId',
        params: { locationId: 'loc-123' },
      });
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});

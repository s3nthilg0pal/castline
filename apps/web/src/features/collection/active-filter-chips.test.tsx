// @vitest-environment jsdom
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { ActiveFilterChips } from './active-filter-chips';

describe('ActiveFilterChips', () => {
  it('renders nothing when there are no active filters', () => {
    const { container } = render(
      <ActiveFilterChips chips={[]} onRemove={vi.fn()} onClearAll={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders removable chips and invokes callbacks', () => {
    const onRemove = vi.fn();
    const onClearAll = vi.fn();
    render(
      <ActiveFilterChips
        chips={[
          { key: 'q', label: 'Search: Porsche' },
          { key: 'is_favourite', label: 'Favourites' },
        ]}
        onRemove={onRemove}
        onClearAll={onClearAll}
      />,
    );

    expect(screen.getByText('Search: Porsche')).toBeTruthy();
    expect(screen.getByText('Favourites')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Remove filter Search: Porsche'));
    expect(onRemove).toHaveBeenCalledWith('q');

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });
});

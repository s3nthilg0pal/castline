// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import type { CarSummary } from '@castline/api-client';
import { CarTableView } from './car-table-view';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; className?: string }) => (
    <a href="#mock" className={props.className}>
      {children}
    </a>
  ),
}));

const sampleCars: CarSummary[] = [
  {
    id: 'car-1',
    vehicle_model: '911 GT3 RS',
    vehicle_manufacturer_id: null,
    vehicle_manufacturer_name: 'Porsche',
    vehicle_year: 2023,
    colour: 'Guards Red',
    diecast_manufacturer_id: 'mfr-1',
    diecast_manufacturer_name: 'Mini GT',
    scale_id: null,
    scale_label: '1:64',
    series_id: null,
    series_name: 'Standard Release',
    edition_id: null,
    edition_name: 'Limited Edition',
    edition_color: 'amber',
    release_year: 2024,
    casting_number: null,
    product_number: 'MGT00641',
    quantity: 1,
    purchase_date: '2025-02-01',
    purchase_price: '28.00',
    purchase_currency: 'NZD',
    ownership_status: 'owned',
    location_id: null,
    location_name: 'Display Cabinet 1',
    is_favourite: false,
    is_public: true,
    archived_at: null,
    primary_image_id: null,
    primary_thumb_url: null,
    image_count: 0,
    tags: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

describe('CarTableView', () => {
  it('renders rows, triggers server-side sort, row selection, and pagination', () => {
    const onSortChange = vi.fn();
    const onToggleSelect = vi.fn();
    const onSelectPage = vi.fn();
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();
    const onToggleFavourite = vi.fn();

    render(
      <CarTableView
        items={sampleCars}
        total={60}
        pageIndex={0}
        pageSize={25}
        sort="created_desc"
        selectedIds={new Set()}
        onToggleSelect={onToggleSelect}
        onSelectPage={onSelectPage}
        onSortChange={onSortChange}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        onToggleFavourite={onToggleFavourite}
      />,
    );

    expect(screen.getByText('911 GT3 RS')).toBeTruthy();
    expect(screen.getByText('Showing 1–1 of 60')).toBeTruthy();
    expect(screen.getByText('Page 1 of 3')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Model' }));
    expect(onSortChange).toHaveBeenCalledWith('model_asc');

    fireEvent.click(screen.getByLabelText('Select 911 GT3 RS'));
    expect(onToggleSelect).toHaveBeenCalledWith('car-1');

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });
});

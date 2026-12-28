// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import type { CarSummary } from '@castline/api-client';
import { CarGroupedView, getGroupLabel } from './car-grouped-view';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; className?: string }) => (
    <a href="#mock" className={props.className}>
      {children}
    </a>
  ),
}));

const cars: CarSummary[] = [
  {
    id: 'c1',
    vehicle_model: '911 GT3',
    vehicle_manufacturer_id: null,
    vehicle_manufacturer_name: 'Porsche',
    vehicle_year: null,
    colour: null,
    diecast_manufacturer_id: 'd1',
    diecast_manufacturer_name: 'Mini GT',
    scale_id: null,
    scale_label: '1:64',
    series_id: null,
    series_name: null,
    edition_id: null,
    edition_name: null,
    edition_color: null,
    release_year: null,
    casting_number: null,
    product_number: null,
    quantity: 1,
    purchase_date: '2025-05-10',
    purchase_price: null,
    purchase_currency: 'NZD',
    ownership_status: 'owned',
    location_id: null,
    location_name: null,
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
  {
    id: 'c2',
    vehicle_model: 'GT-R',
    vehicle_manufacturer_id: null,
    vehicle_manufacturer_name: 'Nissan',
    vehicle_year: null,
    colour: null,
    diecast_manufacturer_id: 'd2',
    diecast_manufacturer_name: 'Hot Wheels',
    scale_id: null,
    scale_label: '1:64',
    series_id: null,
    series_name: null,
    edition_id: null,
    edition_name: null,
    edition_color: null,
    release_year: null,
    casting_number: null,
    product_number: null,
    quantity: 1,
    purchase_date: null,
    purchase_price: null,
    purchase_currency: 'NZD',
    ownership_status: 'owned',
    location_id: null,
    location_name: null,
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

describe('CarGroupedView', () => {
  it('groups cars by diecast brand and collapses groups on click', () => {
    render(
      <CarGroupedView
        items={cars}
        groupBy="diecast_manufacturer"
        onGroupByChange={vi.fn()}
        density="comfortable"
        selectedIds={new Set()}
        onToggleSelect={vi.fn()}
        onToggleFavourite={vi.fn()}
      />,
    );

    expect(screen.getByText('2 groups')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Mini GT' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Hot Wheels' })).toBeTruthy();
    expect(screen.getByText('Porsche 911 GT3')).toBeTruthy();

    fireEvent.click(screen.getByRole('heading', { name: 'Mini GT' }));
    expect(screen.queryByText('Porsche 911 GT3')).toBeNull();
  });

  it('computes acquisition year fallback labels', () => {
    expect(getGroupLabel(cars[0]!, 'acquisition_year')).toBe('2025');
    expect(getGroupLabel(cars[1]!, 'acquisition_year')).toBe('Unknown Year');
  });
});

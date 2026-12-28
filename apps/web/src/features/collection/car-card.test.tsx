// @vitest-environment jsdom
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import type { CarSummary } from '@castline/api-client';
import { CarCard } from './car-card';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; className?: string }) => (
    <a href="#mock" className={props.className}>
      {children}
    </a>
  ),
}));

const baseCar: CarSummary = {
  id: '01a2bb25-c313-7bf1-9aca-ee5eb6483601',
  vehicle_model: '911 GT3 RS',
  vehicle_manufacturer_id: null,
  vehicle_manufacturer_name: 'Porsche',
  vehicle_year: 2023,
  colour: 'Guards Red',
  diecast_manufacturer_id: '01a2bb25-c313-7bf1-9aca-ee5eb6483602',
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
  quantity: 2,
  purchase_date: null,
  purchase_price: '28.00',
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
};

describe('CarCard', () => {
  it('renders empty photo state, badges, quantity pill, and toggles favourite', () => {
    const onFav = vi.fn();
    render(<CarCard car={baseCar} density="comfortable" onToggleFavourite={onFav} />);

    expect(screen.getByText('Porsche 911 GT3 RS')).toBeTruthy();
    expect(screen.getByText('Mini GT · Standard Release')).toBeTruthy();
    expect(screen.getByText('1:64')).toBeTruthy();
    expect(screen.getByText('Limited Edition')).toBeTruthy();
    expect(screen.getByText('×2')).toBeTruthy();
    expect(screen.getByText('No photo')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Add to favourites'));
    expect(onFav).toHaveBeenCalledWith(baseCar.id, true);
  });
});

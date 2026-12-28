import { describe, expect, it } from 'vite-plus/test';
import type { LocationSummary } from '@castline/api-client';
import {
  buildLocationTree,
  extractCastlinePath,
  getDescendantIds,
  getValidParentOptions,
} from './storage-utils';

const sampleLocations: LocationSummary[] = [
  {
    id: 'home',
    parent_id: null,
    name: 'Home',
    location_type: 'room',
    description: null,
    capacity: null,
    notes: null,
    short_code: 'LOC-HOME',
    car_count: 0,
    total_car_count: 5,
    primary_image_id: null,
    image_count: 0,
  },
  {
    id: 'cab1',
    parent_id: 'home',
    name: 'Display Cabinet 1',
    location_type: 'cabinet',
    description: null,
    capacity: 20,
    notes: null,
    short_code: 'LOC-CAB1',
    car_count: 1,
    total_car_count: 5,
    primary_image_id: null,
    image_count: 0,
  },
  {
    id: 'shelf1',
    parent_id: 'cab1',
    name: 'Shelf 1',
    location_type: 'shelf',
    description: null,
    capacity: 10,
    notes: null,
    short_code: 'LOC-SHF1',
    car_count: 4,
    total_car_count: 4,
    primary_image_id: null,
    image_count: 0,
  },
  {
    id: 'box1',
    parent_id: null,
    name: 'Storage Box',
    location_type: 'box',
    description: null,
    capacity: null,
    notes: null,
    short_code: 'LOC-BOX1',
    car_count: 0,
    total_car_count: 0,
    primary_image_id: null,
    image_count: 0,
  },
];

describe('storage-utils', () => {
  it('builds nested location tree with depths and sorted children', () => {
    const tree = buildLocationTree(sampleLocations);
    expect(tree.map((n) => n.location.id)).toEqual(['home', 'box1']);
    expect(tree[0]?.depth).toBe(0);
    expect(tree[0]?.children[0]?.location.id).toBe('cab1');
    expect(tree[0]?.children[0]?.depth).toBe(1);
    expect(tree[0]?.children[0]?.children[0]?.location.id).toBe('shelf1');
    expect(tree[0]?.children[0]?.children[0]?.depth).toBe(2);
  });

  it('prevents circular parents by excluding self and descendants', () => {
    const descendants = getDescendantIds(sampleLocations, 'cab1');
    expect([...descendants].sort()).toEqual(['cab1', 'shelf1']);

    const validParents = getValidParentOptions(sampleLocations, 'cab1');
    expect(validParents.map((l) => l.id).sort()).toEqual(['box1', 'home']);
  });

  it('extracts valid Castline URL paths for QR scanning', () => {
    const id = '01a2bb25-c313-7bf1-9aca-ee5eb6483601';
    expect(extractCastlinePath(`https://castline.local/cars/${id}`)).toBe(`/cars/${id}`);
    expect(extractCastlinePath(`/storage/${id}`)).toBe(`/storage/${id}`);
    expect(extractCastlinePath('https://evil.example/cars/not-a-uuid')).toBeNull();
    expect(extractCastlinePath('CAR-0001')).toBeNull();
  });
});

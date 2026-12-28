import type { LocationSummary } from '@castline/api-client';

export type LocationType =
  | 'room'
  | 'cabinet'
  | 'shelf'
  | 'drawer'
  | 'box'
  | 'display_case'
  | 'custom';

export const LOCATION_TYPES: Array<{ value: LocationType; label: string }> = [
  { value: 'room', label: 'Room' },
  { value: 'cabinet', label: 'Cabinet' },
  { value: 'shelf', label: 'Shelf' },
  { value: 'drawer', label: 'Drawer' },
  { value: 'box', label: 'Box' },
  { value: 'display_case', label: 'Display case' },
  { value: 'custom', label: 'Custom' },
];

export function formatLocationType(type: string): string {
  const found = LOCATION_TYPES.find((t) => t.value === type);
  return found?.label ?? type;
}

export interface LocationTreeNode {
  location: LocationSummary;
  children: LocationTreeNode[];
  depth: number;
}

export function buildLocationTree(locations: LocationSummary[]): LocationTreeNode[] {
  const byParent = new Map<string | null, LocationSummary[]>();
  const knownIds = new Set(locations.map((l) => l.id));

  for (const loc of locations) {
    const parentKey = loc.parent_id && knownIds.has(loc.parent_id) ? loc.parent_id : null;
    const list = byParent.get(parentKey) ?? [];
    list.push(loc);
    byParent.set(parentKey, list);
  }

  for (const list of byParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  const build = (parentId: string | null, depth: number, seen: Set<string>): LocationTreeNode[] => {
    const list = byParent.get(parentId) ?? [];
    return list
      .filter((loc) => !seen.has(loc.id))
      .map((loc) => {
        const nextSeen = new Set(seen);
        nextSeen.add(loc.id);
        return {
          location: loc,
          depth,
          children: build(loc.id, depth + 1, nextSeen),
        };
      });
  };

  return build(null, 0, new Set());
}

export function getDescendantIds(locations: LocationSummary[], rootId: string): Set<string> {
  const childrenMap = new Map<string, string[]>();
  for (const loc of locations) {
    if (!loc.parent_id) continue;
    const list = childrenMap.get(loc.parent_id) ?? [];
    list.push(loc.id);
    childrenMap.set(loc.parent_id, list);
  }
  const out = new Set<string>();
  const stack = [rootId];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (out.has(cur)) continue;
    out.add(cur);
    const kids = childrenMap.get(cur) ?? [];
    for (const k of kids) stack.push(k);
  }
  return out;
}

export function getValidParentOptions(
  locations: LocationSummary[],
  excludeLocationId?: string,
): LocationSummary[] {
  const excluded = excludeLocationId
    ? getDescendantIds(locations, excludeLocationId)
    : new Set<string>();
  return locations.filter((l) => !excluded.has(l.id)).sort((a, b) => a.name.localeCompare(b.name));
}

export function extractCastlinePath(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      if (/^\/(cars|storage)\/[0-9a-f-]{36}$/i.test(url.pathname)) {
        return url.pathname;
      }
    }
  } catch {
    // Not a full URL
  }
  if (/^\/(cars|storage)\/[0-9a-f-]{36}$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

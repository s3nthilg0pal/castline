// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import type { CustomAttributeDefinition } from '@castline/api-client';
import {
  CustomAttributesFields,
  formatCustomAttributeValue,
  parseCustomAttributes,
  serializeCustomAttributes,
} from './custom-attributes-fields';

const defs: CustomAttributeDefinition[] = [
  {
    id: 'd1',
    key: 'case_code',
    label: 'Case Code',
    value_type: 'text',
    options: [],
    is_required: false,
    sort_order: 1,
  },
  {
    id: 'd2',
    key: 'opening_doors',
    label: 'Opening Doors',
    value_type: 'boolean',
    options: [],
    is_required: false,
    sort_order: 2,
  },
  {
    id: 'd3',
    key: 'features',
    label: 'Features',
    value_type: 'multi_select',
    options: ['Real Riders', 'Metal Base'],
    is_required: false,
    sort_order: 3,
  },
];

describe('CustomAttributesFields', () => {
  it('renders fields and propagates updates across text, boolean, and multi-select', () => {
    const onChange = vi.fn();
    render(<CustomAttributesFields definitions={defs} values={{}} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Case Code'), { target: { value: '2026-A' } });
    expect(onChange).toHaveBeenCalledWith({ case_code: '2026-A' });

    fireEvent.click(screen.getByRole('button', { name: 'Real Riders' }));
    expect(onChange).toHaveBeenCalledWith({ features: ['Real Riders'] });
  });

  it('parses, serializes, and formats custom attribute values', () => {
    expect(parseCustomAttributes('{"a":"b"}')).toEqual({ a: 'b' });
    expect(parseCustomAttributes('invalid')).toEqual({});
    expect(serializeCustomAttributes({ a: 'b', empty: '', arr: [] })).toBe('{"a":"b"}');
    expect(formatCustomAttributeValue(true)).toBe('Yes');
    expect(formatCustomAttributeValue(['X', 'Y'])).toBe('X, Y');
  });
});

import { describe, expect, it } from 'vite-plus/test';
import { carFormSchema, carFormToCreatePayload, emptyCarFormValues } from './car-schema';

describe('carFormSchema', () => {
  it('accepts minimal required fields (vehicle_model + diecast_manufacturer_id)', () => {
    const values = emptyCarFormValues();
    values.vehicle_model = '911 GT3 RS';
    values.diecast_manufacturer_id = '01a2bb25-c313-7bf1-9aca-ee5eb6483601';

    const result = carFormSchema.safeParse(values);
    expect(result.success).toBe(true);

    const payload = carFormToCreatePayload(values);
    expect(payload.vehicle_model).toBe('911 GT3 RS');
    expect(payload.quantity).toBe(1);
    expect(payload.purchase_currency).toBe('NZD');
    expect(payload.ownership_status).toBe('owned');
    expect(payload.vehicle_manufacturer_id).toBeNull();
  });

  it('rejects missing vehicle_model or diecast_manufacturer_id', () => {
    const values = emptyCarFormValues();
    expect(carFormSchema.safeParse(values).success).toBe(false);

    values.vehicle_model = 'Skyline GT-R';
    expect(carFormSchema.safeParse(values).success).toBe(false);
  });

  it('validates numeric purchase price, ISO currency, and year bounds', () => {
    const base = {
      ...emptyCarFormValues(),
      vehicle_model: 'F40',
      diecast_manufacturer_id: '01a2bb25-c313-7bf1-9aca-ee5eb6483601',
    };

    expect(carFormSchema.safeParse({ ...base, purchase_price: '-5' }).success).toBe(false);
    expect(carFormSchema.safeParse({ ...base, purchase_price: '28.50' }).success).toBe(true);
    expect(carFormSchema.safeParse({ ...base, purchase_currency: 'nzd' }).success).toBe(false);
    expect(carFormSchema.safeParse({ ...base, vehicle_year: '1700' }).success).toBe(false);
    expect(carFormSchema.safeParse({ ...base, release_year: '2024' }).success).toBe(true);
  });
});

import type { ValueTransformer } from 'typeorm';

/**
 * MySQL returns DECIMAL columns as strings ("35.00") to avoid precision loss.
 * Prices in this app stay far below that limit, so we expose them as numbers.
 */
export const decimalTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? value : Number(value),
};

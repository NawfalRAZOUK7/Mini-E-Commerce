import {
  newPickupCode,
  normalizePickupCode,
  PICKUP_CODE_LENGTH,
} from './pickup-code';

describe('pickup code (#119)', () => {
  it('has 6 characters, never an ambiguous one', () => {
    for (let i = 0; i < 200; i++) {
      const code = newPickupCode();
      expect(code).toHaveLength(PICKUP_CODE_LENGTH);
      expect(code).toMatch(/^[A-HJKMNP-Z2-9]+$/);
    }
  });

  it('accepts what the staff types, whatever the case and spaces', () => {
    expect(normalizePickupCode(' k7m 2qx ')).toBe('K7M2QX');
    expect(normalizePickupCode('K7M-2QX')).toBe('K7M2QX');
  });
});

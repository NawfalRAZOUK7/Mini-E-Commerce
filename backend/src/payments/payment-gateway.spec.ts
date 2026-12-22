import { HttpStatus } from '@nestjs/common';
import { PaymentDeclinedException, PaymentGateway } from './payment-gateway';

describe('PaymentGateway', () => {
  const gateway = new PaymentGateway();

  it('accepts a test card and returns a reference', () => {
    const charge = gateway.charge('tok_visa', 31.5);

    expect(charge.brand).toBe('visa');
    expect(charge.reference).toMatch(/^pay_[0-9a-f]{16}$/);
  });

  it('gives a new reference to each charge', () => {
    expect(gateway.charge('tok_mastercard', 1).reference).not.toBe(
      gateway.charge('tok_mastercard', 1).reference,
    );
  });

  it.each([
    ['tok_declined', 'The card was declined'],
    ['tok_insufficient_funds', 'The card has insufficient funds'],
    ['4242424242424242', 'Unknown payment token'],
  ])('refuses %s with 402', (token, message) => {
    expect(() => gateway.charge(token, 10)).toThrow(PaymentDeclinedException);
    try {
      gateway.charge(token, 10);
    } catch (e) {
      expect((e as PaymentDeclinedException).getStatus()).toBe(
        HttpStatus.PAYMENT_REQUIRED,
      );
      expect((e as PaymentDeclinedException).message).toBe(message);
    }
  });
});

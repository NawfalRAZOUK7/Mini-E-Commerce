import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

/** What a successful charge returns. */
export interface Charge {
  reference: string;
  brand: string;
}

/**
 * Test tokens of the simulated gateway, like the test mode of a real provider:
 * the browser turns a test card number into one of these tokens, so the API never
 * receives a card number (BR5). Any other token is refused.
 */
const TOKENS: Record<string, { brand: string; declined?: string }> = {
  tok_visa: { brand: 'visa' },
  tok_mastercard: { brand: 'mastercard' },
  tok_declined: { brand: 'visa', declined: 'The card was declined' },
  tok_insufficient_funds: {
    brand: 'visa',
    declined: 'The card has insufficient funds',
  },
};

/** 402: the cart was valid, only the payment failed (nothing is created). */
export class PaymentDeclinedException extends HttpException {
  constructor(reason: string) {
    super(reason, HttpStatus.PAYMENT_REQUIRED);
  }
}

/**
 * BR15: simulated payment gateway. No network call and no money: it answers like
 * a provider in test mode, so a real one (Stripe) could replace it behind the same method.
 */
@Injectable()
export class PaymentGateway {
  charge(token: string, amount: number): Charge {
    const card = TOKENS[token];
    if (!card) {
      throw new PaymentDeclinedException('Unknown payment token');
    }
    if (card.declined) {
      throw new PaymentDeclinedException(card.declined);
    }
    if (!(amount > 0)) {
      throw new PaymentDeclinedException('The amount must be positive');
    }
    return {
      reference: `pay_${randomBytes(8).toString('hex')}`,
      brand: card.brand,
    };
  }
}

import { corsOptions, HELMET_OPTIONS } from './security';

describe('security of the API (#111)', () => {
  it('only lets the frontend origins call the API from a browser', () => {
    expect(corsOptions(() => undefined).origin).toEqual([
      'http://localhost:8081',
      'http://localhost:5173',
    ]);
    expect(
      corsOptions(() => ' https://shop.example.org , https://b.example.org ')
        .origin,
    ).toEqual(['https://shop.example.org', 'https://b.example.org']);
  });

  it('exposes the headers the frontend reads', () => {
    expect(corsOptions(() => undefined).exposedHeaders).toEqual(
      expect.arrayContaining(['X-Total-Count', 'Retry-After']),
    );
  });

  it('gives the JSON answers a policy that loads nothing', () => {
    const csp = HELMET_OPTIONS.contentSecurityPolicy;
    expect(csp).toMatchObject({
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    });
  });
});

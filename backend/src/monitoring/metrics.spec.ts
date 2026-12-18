import type { Request } from 'express';
import { routeLabel } from './metrics';

describe('routeLabel', () => {
  it('uses the route pattern, not the real URL', () => {
    const req = {
      baseUrl: '',
      route: { path: '/api/products/:id' },
    } as unknown as Request;

    expect(routeLabel(req)).toBe('/api/products/:id');
  });

  it('groups the URLs that match no route', () => {
    expect(routeLabel({ baseUrl: '' } as Request)).toBe('unmatched');
  });
});

import { ServiceUnavailableException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ordersPlaced } from './metrics';
import { MonitoringController } from './monitoring.controller';

function controllerWith(query: jest.Mock) {
  return new MonitoringController({ query } as unknown as DataSource);
}

describe('MonitoringController', () => {
  it('reports a healthy API when the database answers', async () => {
    const query = jest.fn().mockResolvedValue([{ 1: 1 }]);

    const health = await controllerWith(query).health();

    expect(query).toHaveBeenCalledWith('SELECT 1');
    expect(health).toMatchObject({ status: 'ok', database: 'up' });
    expect(health.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('answers 503 when the database is down', async () => {
    const query = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(controllerWith(query).health()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('exposes the default, HTTP and business metrics', async () => {
    ordersPlaced.inc();

    const text = await controllerWith(jest.fn()).metrics();

    expect(text).toContain('process_cpu_user_seconds_total');
    expect(text).toContain('http_request_duration_seconds');
    expect(text).toMatch(/shop_orders_placed_total \d+/);
  });
});

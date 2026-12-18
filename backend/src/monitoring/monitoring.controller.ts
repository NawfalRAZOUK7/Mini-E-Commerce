import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Public } from '../auth/decorators/public.decorator';
import { registry } from './metrics';

export interface HealthResponse {
  status: 'ok';
  database: 'up';
  uptimeSeconds: number;
}

@Controller()
export class MonitoringController {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * GET /api/health -> 200 when the API and the database answer | 503 otherwise.
   * Used by the Docker healthcheck and by Prometheus alerts.
   */
  @Public()
  @Get('health')
  async health(): Promise<HealthResponse> {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'down',
      });
    }
    return {
      status: 'ok',
      database: 'up',
      uptimeSeconds: Math.round(process.uptime()),
    };
  }

  /**
   * GET /api/metrics -> Prometheus text format. Scraped by Prometheus on the
   * compose network; Nginx does not expose it to the browser.
   */
  @Public()
  @Get('metrics')
  @Header('Content-Type', registry.contentType)
  metrics(): Promise<string> {
    return registry.metrics();
  }
}

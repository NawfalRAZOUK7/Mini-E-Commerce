import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import {
  type EnabledFeature,
  FeatureFlagsService,
} from './feature-flags.service';

@Controller('features')
export class FeatureFlagsController {
  constructor(private readonly features: FeatureFlagsService) {}

  /**
   * GET /api/features -> 200 the features that are on, each for everyone
   * (associationIds null) or for some associations (#205). Read once by the frontend.
   */
  @Public()
  @Get()
  list(): Promise<EnabledFeature[]> {
    return this.features.list();
  }
}

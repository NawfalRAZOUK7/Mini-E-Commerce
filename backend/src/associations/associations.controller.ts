import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import {
  type PublicAssociation,
  toPublicAssociation,
} from './association.response';
import { AssociationsService } from './associations.service';

/** Read routes are public; the admin routes (#78) will be protected. */
@Controller('associations')
export class AssociationsController {
  constructor(private readonly associations: AssociationsService) {}

  /** GET /api/associations -> 200 active associations */
  @Public()
  @Get()
  async findAll(): Promise<PublicAssociation[]> {
    const associations = await this.associations.findActive();
    return associations.map(toPublicAssociation);
  }

  /** GET /api/associations/:slug -> 200 association | 404 unknown or inactive */
  @Public()
  @Get(':slug')
  async findOne(@Param('slug') slug: string): Promise<PublicAssociation> {
    return toPublicAssociation(await this.associations.findActiveBySlug(slug));
  }
}

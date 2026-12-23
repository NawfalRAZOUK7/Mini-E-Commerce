import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import {
  type AdminAssociation,
  type ListedAssociation,
  type PublicAssociation,
  toAdminAssociation,
  toPublicAssociation,
} from './association.response';
import { AssociationsService } from './associations.service';
import { CreateAssociationDto } from './dto/create-association.dto';
import { UpdateAssociationDto } from './dto/update-association.dto';

/** Read routes are public (@Public on each one); the others are for admins (D9). */
@Controller('associations')
export class AssociationsController {
  constructor(private readonly associations: AssociationsService) {}

  /** GET /api/associations -> 200 active associations, with their number of products on sale (#121) */
  @Public()
  @Get()
  async findAll(): Promise<ListedAssociation[]> {
    const [associations, counts] = await Promise.all([
      this.associations.findActive(),
      this.associations.countProductsOnSale(),
    ]);
    return associations.map((association) => ({
      ...toPublicAssociation(association),
      productCount: counts.get(association.id) ?? 0,
    }));
  }

  /**
   * GET /api/associations/manage -> 200 every association, active or not (admins).
   * Declared before ":slug", otherwise "manage" would be read as a slug.
   */
  @Roles(UserRole.ADMIN)
  @Get('manage')
  async findAllForAdmin(): Promise<AdminAssociation[]> {
    const associations = await this.associations.findAll();
    return associations.map(toAdminAssociation);
  }

  /** GET /api/associations/:slug -> 200 association | 404 unknown or inactive */
  @Public()
  @Get(':slug')
  async findOne(@Param('slug') slug: string): Promise<PublicAssociation> {
    return toPublicAssociation(await this.associations.findActiveBySlug(slug));
  }

  /** POST /api/associations -> 201 | 400 invalid body | 403 not admin | 409 name or slug taken */
  @Roles(UserRole.ADMIN)
  @Post()
  async create(@Body() dto: CreateAssociationDto): Promise<AdminAssociation> {
    return toAdminAssociation(await this.associations.create(dto));
  }

  /** PATCH /api/associations/:id -> 200 | 400 | 403 | 404 | 409 name or slug taken */
  @Roles(UserRole.ADMIN)
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAssociationDto,
  ): Promise<AdminAssociation> {
    return toAdminAssociation(await this.associations.update(id, dto));
  }
}

import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { Association } from './association.entity';
import type { CreateAssociationDto } from './dto/create-association.dto';
import type { UpdateAssociationDto } from './dto/update-association.dto';

@Injectable()
export class AssociationsService {
  constructor(
    @InjectRepository(Association)
    private readonly associations: Repository<Association>,
  ) {}

  /** The shop only shows active associations, sorted by name. */
  findActive(): Promise<Association[]> {
    return this.associations.find({
      where: { isActive: true },
      order: { name: 'ASC' },
    });
  }

  /**
   * #121: number of products on sale of each active association, by id
   * (one GROUP BY query; an association without product is missing).
   */
  async countProductsOnSale(): Promise<Map<number, number>> {
    const rows = await this.associations
      .createQueryBuilder('association')
      .innerJoin(
        'association.products',
        'product',
        'product.isActive = :active',
        { active: true },
      )
      .where('association.isActive = :active', { active: true })
      .select('association.id', 'id')
      .addSelect('COUNT(product.id)', 'count')
      .groupBy('association.id')
      .getRawMany<{ id: number | string; count: number | string }>();
    // MySQL returns the COUNT as a string
    return new Map(rows.map((row) => [Number(row.id), Number(row.count)]));
  }

  /** An unknown or deactivated association is "not found" for the public. */
  async findActiveBySlug(slug: string): Promise<Association> {
    const association = await this.associations.findOneBy({
      slug,
      isActive: true,
    });
    if (!association) {
      throw new NotFoundException(`Association "${slug}" not found`);
    }
    return association;
  }

  /** Used before linking a product or a manager to an association. */
  existsActive(id: number): Promise<boolean> {
    return this.associations.existsBy({ id, isActive: true });
  }

  /** Admin: every association, active or not. */
  findAll(): Promise<Association[]> {
    return this.associations.find({ order: { name: 'ASC' } });
  }

  async create(dto: CreateAssociationDto): Promise<Association> {
    await this.assertUnique(dto.name, dto.slug);
    return this.associations.save(
      this.associations.create({
        name: dto.name,
        slug: dto.slug,
        initials: dto.initials,
        description: dto.description ?? null,
        pickupLocation: dto.pickupLocation ?? null,
        isActive: true,
      }),
    );
  }

  /** Only the fields sent change. Deactivating hides the association and its products (BR11). */
  async update(id: number, dto: UpdateAssociationDto): Promise<Association> {
    const association = await this.associations.findOneBy({ id });
    if (!association) {
      throw new NotFoundException(`Association ${id} not found`);
    }
    await this.assertUnique(dto.name, dto.slug, id);
    this.associations.merge(association, dto);
    return this.associations.save(association);
  }

  /** 409 instead of a database error when the name or the slug is taken. */
  private async assertUnique(
    name: string | undefined,
    slug: string | undefined,
    exceptId?: number,
  ): Promise<void> {
    const other = exceptId === undefined ? {} : { id: Not(exceptId) };
    if (
      name !== undefined &&
      (await this.associations.existsBy({ name, ...other }))
    ) {
      throw new ConflictException(`An association is already named "${name}"`);
    }
    if (
      slug !== undefined &&
      (await this.associations.existsBy({ slug, ...other }))
    ) {
      throw new ConflictException(`The slug "${slug}" is already used`);
    }
  }
}

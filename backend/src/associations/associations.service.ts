import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Association } from './association.entity';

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
}

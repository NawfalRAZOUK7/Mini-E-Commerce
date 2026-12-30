import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { FeatureFlag } from './feature-flag.entity';
import type { FeatureKey } from './feature-keys';

/** A flag that is on: for everyone (associationIds null) or for these associations. */
export interface EnabledFeature {
  key: string;
  associationIds: number[] | null;
}

/**
 * #205: reads the feature flags. They are read on every request of a guarded route,
 * so the flags that are on are kept in memory for a few seconds; a change made through
 * this backend (admin page, #237) clears the copy at once.
 */
@Injectable()
export class FeatureFlagsService {
  static readonly CACHE_MS = 10_000;

  private cache: { at: number; flags: Map<string, number[] | null> } | null =
    null;

  constructor(
    @InjectRepository(FeatureFlag)
    private readonly flags: Repository<FeatureFlag>,
  ) {}

  /** The flags that are on, by key, each with its associations (null: everyone). */
  private async enabled(): Promise<Map<string, number[] | null>> {
    if (
      this.cache &&
      Date.now() - this.cache.at < FeatureFlagsService.CACHE_MS
    ) {
      return this.cache.flags;
    }
    const rows = await this.flags.find({
      where: { enabled: true },
      relations: { associations: true },
      order: { key: 'ASC' },
    });
    const flags = new Map(
      rows.map((flag): [string, number[] | null] => [
        flag.key,
        flag.associations.length > 0
          ? flag.associations
              .map((link) => link.associationId)
              .sort((a, b) => a - b)
          : null,
      ]),
    );
    this.cache = { at: Date.now(), flags };
    return flags;
  }

  /** GET /api/features: the flags that are on, in the order of their keys. */
  async list(): Promise<EnabledFeature[]> {
    return [...(await this.enabled())].map(([key, associationIds]) => ({
      key,
      associationIds,
    }));
  }

  /** On for at least one association: its routes exist (@Feature guard). */
  async isOn(key: FeatureKey): Promise<boolean> {
    return (await this.enabled()).has(key);
  }

  /** On for the shop of this association: what the services check (a code, an order...). */
  async isOnFor(key: FeatureKey, associationId: number): Promise<boolean> {
    const associationIds = (await this.enabled()).get(key);
    if (associationIds === undefined) return false;
    return associationIds === null || associationIds.includes(associationId);
  }

  /** After a change of a flag: the next request reads the database again. */
  clearCache(): void {
    this.cache = null;
  }
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, type Repository } from 'typeorm';
import { Association } from '../associations/association.entity';
import type { UpdateFeatureFlagDto } from './dto/update-feature-flag.dto';
import { FeatureFlagAssociation } from './feature-flag-association.entity';
import { FeatureFlagChange } from './feature-flag-change.entity';
import { FeatureFlag } from './feature-flag.entity';
import { FeatureFlagsService } from './feature-flags.service';

/** A flag as the admin page shows it, on or off. */
export interface AdminFeature {
  key: string;
  description: string;
  enabled: boolean;
  /** null: for everyone once on. */
  associationIds: number[] | null;
  updatedAt: Date;
}

/** The state of a flag before or after a change. */
export interface FeatureState {
  enabled: boolean;
  associationIds: number[] | null;
}

/** One line of the log of the admin page. */
export interface FeatureChange {
  id: number;
  key: string;
  before: FeatureState;
  after: FeatureState;
  /** null once the account of that admin is gone. */
  by: { id: number; firstName: string; lastName: string } | null;
  at: Date;
}

/** How many changes the admin page shows, newest first. */
export const CHANGES_SHOWN = 50;

const sorted = (ids: number[]): number[] => [...ids].sort((a, b) => a - b);
const toText = (ids: number[] | null): string | null =>
  ids === null ? null : ids.join(',');
const fromText = (text: string | null): number[] | null =>
  text === null ? null : text.split(',').map(Number);
const sameIds = (a: number[] | null, b: number[] | null): boolean =>
  toText(a) === toText(b);

function toAdminFeature(flag: FeatureFlag): AdminFeature {
  return {
    key: flag.key,
    description: flag.description,
    enabled: flag.enabled,
    associationIds:
      flag.associations.length > 0
        ? sorted(flag.associations.map((link) => link.associationId))
        : null,
    updatedAt: flag.updatedAt,
  };
}

/**
 * #237: the admin page of the feature flags. Every change is written with its log
 * line in one transaction, then the copy kept in memory is cleared, so the change
 * applies at the next request.
 */
@Injectable()
export class FeatureFlagsAdminService {
  constructor(
    @InjectRepository(FeatureFlag)
    private readonly flags: Repository<FeatureFlag>,
    @InjectRepository(FeatureFlagChange)
    private readonly changeLog: Repository<FeatureFlagChange>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly features: FeatureFlagsService,
  ) {}

  /** Every flag, on or off, in the order of their keys. */
  async findAll(): Promise<AdminFeature[]> {
    const flags = await this.flags.find({
      relations: { associations: true },
      order: { key: 'ASC' },
    });
    return flags.map(toAdminFeature);
  }

  /**
   * Turns a flag on or off, for everyone (associationIds null or absent) or for
   * some associations. 404 unknown flag, 400 unknown association. A change that
   * changes nothing writes no log line.
   */
  async update(
    key: string,
    dto: UpdateFeatureFlagDto,
    userId: number,
  ): Promise<AdminFeature> {
    const after: FeatureState = {
      enabled: dto.enabled,
      associationIds: dto.associationIds ? sorted(dto.associationIds) : null,
    };

    const changed = await this.dataSource.transaction(async (manager) => {
      // Two admins saving the same flag: the second one waits, so its log line
      // starts from the state the first one left.
      const flag = await manager.findOne(FeatureFlag, {
        where: { key },
        lock: { mode: 'pessimistic_write' },
      });
      if (!flag) throw new NotFoundException(`Feature ${key} does not exist`);

      if (after.associationIds) {
        const found = await manager.find(Association, {
          select: { id: true },
          where: { id: In(after.associationIds) },
        });
        const known = new Set(found.map((association) => association.id));
        const unknown = after.associationIds.filter((id) => !known.has(id));
        if (unknown.length > 0) {
          throw new BadRequestException(
            `Unknown association: ${unknown.join(', ')}`,
          );
        }
      }

      const links = await manager.find(FeatureFlagAssociation, {
        where: { flagKey: key },
      });
      const before: FeatureState = {
        enabled: flag.enabled,
        associationIds:
          links.length > 0
            ? sorted(links.map((link) => link.associationId))
            : null,
      };
      if (
        before.enabled === after.enabled &&
        sameIds(before.associationIds, after.associationIds)
      ) {
        return false;
      }

      await manager.delete(FeatureFlagAssociation, { flagKey: key });
      if (after.associationIds) {
        await manager.insert(
          FeatureFlagAssociation,
          after.associationIds.map((associationId) => ({
            flagKey: key,
            associationId,
          })),
        );
      }
      await manager.update(
        FeatureFlag,
        { key },
        { enabled: after.enabled, updatedAt: new Date() },
      );
      await manager.insert(FeatureFlagChange, {
        flagKey: key,
        userId,
        enabledBefore: before.enabled,
        enabledAfter: after.enabled,
        associationsBefore: toText(before.associationIds),
        associationsAfter: toText(after.associationIds),
      });
      return true;
    });

    if (changed) this.features.clearCache();
    const flag = await this.flags.findOneOrFail({
      where: { key },
      relations: { associations: true },
    });
    return toAdminFeature(flag);
  }

  /** The last changes, newest first. */
  async changes(): Promise<FeatureChange[]> {
    const rows = await this.changeLog.find({
      relations: { user: true },
      order: { id: 'DESC' },
      take: CHANGES_SHOWN,
    });
    return rows.map((row) => ({
      id: row.id,
      key: row.flagKey,
      before: {
        enabled: row.enabledBefore,
        associationIds: fromText(row.associationsBefore),
      },
      after: {
        enabled: row.enabledAfter,
        associationIds: fromText(row.associationsAfter),
      },
      by: row.user
        ? {
            id: row.user.id,
            firstName: row.user.firstName,
            lastName: row.user.lastName,
          }
        : null,
      at: row.createdAt,
    }));
  }
}

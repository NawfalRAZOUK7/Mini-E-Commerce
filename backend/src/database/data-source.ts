/**
 * DataSource used by the TypeORM CLI (migration:run, migration:generate, migration:revert).
 * The NestJS app builds its own connection from the same options in AppModule.
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './database.config';

export default new DataSource(buildDataSourceOptions());

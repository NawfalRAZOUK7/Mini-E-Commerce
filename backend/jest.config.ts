import type { Config } from 'jest';
import { pathsToModuleNameMapper } from 'ts-jest';
import ts from 'typescript';

// Path aliases (e.g. the ones added by `nest g library`) live in tsconfig.json,
// so they are read from there instead of being duplicated here.
const { config: tsconfig } = ts.readConfigFile(
  './tsconfig.json',
  ts.sys.readFile,
);
const paths = tsconfig?.compilerOptions?.paths ?? {};

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  moduleNameMapper: pathsToModuleNameMapper(paths, { prefix: '<rootDir>/' }),
  collectCoverageFrom: [
    'src/**/*.(t|j)s',
    'libs/**/*.(t|j)s',
    'apps/**/*.(t|j)s',
    // Wiring and scripts, covered by the integration tests instead of unit tests
    '!src/main.ts',
    '!src/app.setup.ts',
    '!src/**/*.module.ts',
    '!src/database/**',
  ],
  coverageDirectory: './coverage',
  // The CI fails if coverage goes below these values. Set just under the
  // current level so it can only go up; raised as tests are added (#19, v0.8).
  // Controllers and DTOs are covered by the integration tests (test/, #109).
  coverageThreshold: {
    global: {
      statements: 72,
      branches: 58,
      functions: 56,
      lines: 72,
    },
  },
  testEnvironment: 'node',
};

export default config;

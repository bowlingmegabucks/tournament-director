import { MariaDbContainer } from '@testcontainers/mariadb'
import type { TestProject } from 'vitest/node'
import { createDatabaseClient } from '../shared/database.ts'
import { adminOverrideSchemaSql } from './adminOverrideSchema.ts'
import { authSchemaSql } from './authSchema.ts'
import { averageSchemaSql } from './averageSchema.ts'
import { forcedAdvancerSchemaSql } from './forcedAdvancerSchema.ts'
import { payoutSchemaSql } from './payoutSchema.ts'
import { scoreSchemaSql } from './scoreSchema.ts'
import { smartScholarshipSchemaSql } from './smartScholarshipSchema.ts'
import { superSweeperRatioSchemaSql } from './superSweeperRatioSchema.ts'
import { laneSchemaSql } from './laneSchema.ts'
import { legacySchemaSql } from './legacySchema.ts'

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string
  }
}

/**
 * Start one MariaDB for the whole `db` test run (D-35, D-36). Needs Docker.
 * The version matches production and the Compose file.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const container = await new MariaDbContainer('mariadb:11.4.7').start()
  const databaseUrl = container.getConnectionUri()

  const client = createDatabaseClient(databaseUrl)
  try {
    for (const statement of [
      ...legacySchemaSql,
      ...superSweeperRatioSchemaSql(),
      ...superSweeperRatioSchemaSql(),
      ...authSchemaSql(),
      ...scoreSchemaSql(),
      ...payoutSchemaSql(),
      ...averageSchemaSql(),
      ...averageSchemaSql(),
      ...forcedAdvancerSchemaSql(),
      ...forcedAdvancerSchemaSql(),
      ...smartScholarshipSchemaSql(),
      ...smartScholarshipSchemaSql(),
      ...laneSchemaSql(),
      ...laneSchemaSql(),
      ...adminOverrideSchemaSql(),
      ...adminOverrideSchemaSql(),
    ]) {
      // In order: a table with a foreign key needs the table it points to first.
      await client.$executeRawUnsafe(statement) // NOSONAR: order matters
    }
  } finally {
    await client.$disconnect()
  }

  project.provide('databaseUrl', databaseUrl)
  return async () => {
    await container.stop()
  }
}

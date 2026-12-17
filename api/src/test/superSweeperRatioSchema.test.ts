import { describe, expect, it } from 'vitest'
import { superSweeperRatioSchemaSql } from './superSweeperRatioSchema.ts'

describe('superSweeperRatioSchemaSql', () => {
  it('renames the column only if the old name is there, so the script can run twice', () => {
    const statements = superSweeperRatioSchemaSql()
    expect(statements).toHaveLength(1)
    expect(statements[0]).toMatch(
      /^ALTER TABLE `Tournaments`\s+RENAME COLUMN IF EXISTS `SuperSweperCashRatio` TO `SuperSweeperCashRatio`$/,
    )
  })
})

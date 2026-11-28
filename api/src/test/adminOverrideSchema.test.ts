import { describe, expect, it } from 'vitest'
import { adminOverrideSchemaSql } from './adminOverrideSchema.ts'

describe('adminOverrideSchemaSql', () => {
  it('holds one statement that creates the table only when it is missing', () => {
    const statements = adminOverrideSchemaSql()

    expect(statements).toHaveLength(1)
    expect(statements[0]).toMatch(/^CREATE TABLE IF NOT EXISTS `AdminOverrides`/)
    expect(statements[0]).toMatch(/PRIMARY KEY \(`Id`\)/)
    expect(statements[0]).not.toContain('--')
  })
})

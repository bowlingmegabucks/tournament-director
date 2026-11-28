import { describe, expect, it } from 'vitest'
import { createEditInfo, createSweeper } from '../../mocks/data'
import { refundableSweepers } from './refundable'

const friday = createSweeper({ date: '2026-11-27T18:00:00', complete: true })
const saturday = createSweeper({ date: '2026-11-28T18:00:00' })

const infoOf = (over: Parameters<typeof createEditInfo>[0] = {}) =>
  createEditInfo({
    ...over,
    registration: {
      superSweeper: true,
      sweeperIds: [friday.id, saturday.id],
      ...over.registration,
    },
  })

// SWR-02 to SWR-05.
describe('refundableSweepers', () => {
  const ids = (info = infoOf()) =>
    refundableSweepers(info, [friday, saturday]).map((sweeper) => sweeper.id)

  it('offers only an open sweeper', () => {
    expect(ids()).toEqual([saturday.id])
  })

  it.each([
    ['no super sweeper', infoOf({ registration: { superSweeper: false } })],
    ['only one sweeper', infoOf({ registration: { sweeperIds: [saturday.id] } })],
    ['a score in it', infoOf({ locks: { scoredSessionIds: [saturday.id] } })],
  ])('offers nothing with %s', (_name, info) => {
    expect(ids(info)).toEqual([])
  })
})

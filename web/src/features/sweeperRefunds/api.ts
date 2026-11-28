import { apiFetch } from '../../shared/apiFetch'
import { apiUrl } from '../../shared/apiUrl'
import { field } from '../../shared/field'
import { readJson } from '../../shared/readJson'
import type { Preview, RefundTarget } from './types'

const url = ({ tournamentId, registrationId, sweeperId }: RefundTarget) =>
  apiUrl(
    `/v1/tournaments/${encodeURIComponent(tournamentId)}/registrations/${encodeURIComponent(registrationId)}/sweeper-refunds/${encodeURIComponent(sweeperId)}`,
  )

/** The API's own words for a refusal, or one of ours. */
async function failureOf(response: Response, fallback: string): Promise<Error> {
  if (response.status === 401) return new Error('Sign in to refund this entry.')
  if (response.status === 403) return new Error('Only an admin can refund a sweeper entry.')
  // Stryker disable next-line ArrowFunction: `null` and `undefined` both fail the check below.
  const answer: unknown = await response.json().catch(() => null)
  const message = field(answer, 'message')
  return new Error(typeof message === 'string' ? message : `${fallback} (${response.status})`)
}

function isPreview(value: unknown): value is Preview {
  const sweeper = field(value, 'sweeper')
  return (
    typeof field(sweeper, 'id') === 'string' &&
    typeof field(sweeper, 'date') === 'string' &&
    typeof field(value, 'bowlerName') === 'string' &&
    ['entryFee', 'entriesBefore', 'entriesAfter', 'cashSpotsBefore', 'cashSpotsAfter'].every(
      (key) => typeof field(value, key) === 'number',
    )
  )
}

/** What the refund would change (SWR-07). Saves nothing. */
export async function previewSweeperRefund(target: RefundTarget): Promise<Preview> {
  const failed = 'Failed to check the refund'
  const response = await apiFetch(url(target))
  if (!response.ok) throw await failureOf(response, failed)
  const preview = field(await readJson(response, failed), 'preview')
  if (!isPreview(preview)) throw new Error(`${failed} (unexpected response)`)
  return preview
}

export async function refundSweeper(target: RefundTarget, reason: string): Promise<void> {
  const response = await apiFetch(url(target), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reason }),
  })
  if (!response.ok) throw await failureOf(response, 'Failed to refund the entry')
}

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { bringUp, production, takeDown, type Dependencies } from './season.ts'

const bound = { name: production.hostname, sslState: 'SniEnabled', thumbprint: 'ABC' }
const cert = { canonicalName: production.hostname, thumbprint: 'ABC' }

type Setup = {
  hostnames?: unknown[]
  /** One answer for each `ssl list`; the last one repeats. */
  certificates?: unknown[][]
  cname?: string
  status?: number
  apply?: boolean
}

function fake({
  hostnames = [],
  certificates = [[]],
  cname = production.cnameTarget,
  status = 200,
  apply = true,
}: Setup = {}) {
  const changes: string[] = []
  const logs: string[] = []
  let certificateReads = 0
  const deps: Dependencies = {
    az: (args) => {
      const command = args.join(' ')
      if (command.startsWith('webapp config hostname list')) return JSON.stringify(hostnames)
      if (command.startsWith('webapp config ssl list')) {
        const answer = certificates[Math.min(certificateReads, certificates.length - 1)]
        certificateReads += 1
        return JSON.stringify(answer)
      }
      changes.push(command)
      return ''
    },
    resolveCname: async () => [cname],
    status: async () => status,
    sleep: async () => {},
    log: (message) => logs.push(message),
    apply,
  }
  return { deps, changes, logs }
}

/** The words before the first flag: `appservice plan update`. */
function verbs(changes: string[]): string[] {
  return changes.map((command) => command.slice(0, command.indexOf(' --')))
}

describe('takeDown', () => {
  it('silences monitoring, removes the domain, then moves to Free', async () => {
    const { deps, changes } = fake({ hostnames: [bound], certificates: [[cert]] })

    await takeDown(deps)

    assert.deepEqual(verbs(changes), [
      'monitor metrics alert update',
      'resource update',
      'webapp config ssl unbind',
      'webapp config hostname delete',
      'webapp config ssl delete',
      'webapp config set',
      'appservice plan update',
    ])
    assert.match(changes.at(-1) ?? '', /--sku F1/)
  })

  it('skips the domain and certificate when they are already gone', async () => {
    const { deps, changes } = fake()

    await takeDown(deps)

    assert.deepEqual(verbs(changes), [
      'monitor metrics alert update',
      'resource update',
      'webapp config set',
      'appservice plan update',
    ])
  })

  it('changes nothing in a preview', async () => {
    const { deps, changes, logs } = fake({
      hostnames: [bound],
      certificates: [[cert]],
      apply: false,
    })

    await takeDown(deps)

    assert.deepEqual(changes, [])
    assert.ok(logs.includes('would move the plan to F1'))
  })
})

describe('bringUp', () => {
  it('moves to B1, restores the domain, waits for the certificate, then turns monitoring on', async () => {
    const { deps, changes } = fake({ certificates: [[], [], [cert]] })

    await bringUp(deps)

    assert.deepEqual(verbs(changes), [
      'appservice plan update',
      'webapp config set',
      'webapp update',
      'webapp config hostname add',
      'webapp config ssl create',
      'webapp config ssl bind',
      'resource update',
      'monitor metrics alert update',
    ])
    assert.match(changes[0] ?? '', /--sku B1/)
    assert.match(changes[5] ?? '', /--certificate-thumbprint ABC/)
  })

  it('leaves a bound domain alone when run again', async () => {
    const { deps, changes } = fake({ hostnames: [bound], certificates: [[cert]] })

    await bringUp(deps)

    assert.ok(!verbs(changes).some((verb) => /hostname add|ssl create|ssl bind/.test(verb)))
  })

  it('stops before any change when DNS points elsewhere', async () => {
    const { deps, changes } = fake({ cname: 'old.example.com' })

    await assert.rejects(bringUp(deps), /must be a CNAME/)
    assert.deepEqual(changes, [])
  })

  it('stops when the certificate never arrives', async () => {
    const { deps, changes } = fake()

    await assert.rejects(bringUp(deps), /certificate did not arrive/)
    assert.ok(!verbs(changes).includes('webapp config ssl bind'))
  })

  it('leaves monitoring off when the API is not ready', async () => {
    const { deps, changes } = fake({ certificates: [[cert]], status: 503 })

    await assert.rejects(bringUp(deps), /did not answer 200/)
    assert.ok(!verbs(changes).includes('monitor metrics alert update'))
  })

  it('previews every step without changing or waiting', async () => {
    const { deps, changes, logs } = fake({ apply: false, status: 503 })

    await bringUp(deps)

    assert.deepEqual(changes, [])
    assert.ok(logs.includes('would bind the certificate (SNI)'))
    assert.ok(logs.includes('would turn the alert on'))
  })
})

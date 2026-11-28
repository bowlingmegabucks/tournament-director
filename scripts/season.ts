// Takes the production API down for the off season (App Service plan to Free) and brings it back.
// The values below are the production setup as read from Azure on 2026-11-28.
// See docs/deployment.md, "Off season".

export const production = {
  subscription: 'Bowling Megabucks',
  resourceGroup: 'rg-tournamentdirector-prod',
  plan: 'asp-tournamentdirector-prod',
  app: 'app-tournamentdirector-prod',
  hostname: 'api.bowlingmegabucks.com',
  cnameTarget: 'app-tournamentdirector-prod-hga8gqavefcpc5b2.eastus-01.azurewebsites.net',
  certificateName: 'api.bowlingmegabucks.com-app-tournamentdirector-prod',
  // The availability test and its alert share one name.
  monitor: 'health check-ai-tournamentdirector-prod',
  upSku: 'B1',
  downSku: 'F1',
} as const

export type Direction = 'up' | 'down'

export type Dependencies = {
  /** Runs `az` and returns what it printed. */
  az: (args: string[]) => string
  resolveCname: (hostname: string) => Promise<string[]>
  /** The status of a GET, or undefined when the request fails. */
  status: (url: string) => Promise<number | undefined>
  sleep: (milliseconds: number) => Promise<void>
  log: (message: string) => void
  /** False prints each change without making it. Reads always run. */
  apply: boolean
}

type Hostname = { name: string; sslState: string | null; thumbprint: string | null }
type Certificate = { canonicalName: string | null; thumbprint: string }

const group = ['--resource-group', production.resourceGroup]
const site = [...group, '--name', production.app]
const subscription = ['--subscription', production.subscription]

function readList<T>(deps: Dependencies, args: string[]): T[] {
  const output = deps.az([...args, ...subscription, '--output', 'json'])
  return JSON.parse(output) as T[]
}

function change(deps: Dependencies, label: string, args: string[]): void {
  deps.log(`${deps.apply ? '->' : 'would'} ${label}`)
  if (deps.apply) deps.az([...args, ...subscription, '--output', 'none'])
}

function boundHostname(deps: Dependencies): Hostname | undefined {
  return readList<Hostname>(deps, [
    'webapp',
    'config',
    'hostname',
    'list',
    ...group,
    '--webapp-name',
    production.app,
  ]).find((entry) => entry.name === production.hostname)
}

function certificate(deps: Dependencies): Certificate | undefined {
  return readList<Certificate>(deps, ['webapp', 'config', 'ssl', 'list', ...group]).find(
    (entry) => entry.canonicalName === production.hostname,
  )
}

function setMonitoring(deps: Dependencies, enabled: boolean): void {
  const word = enabled ? 'on' : 'off'
  const test = () =>
    change(deps, `turn the availability test ${word}`, [
      'resource',
      'update',
      ...group,
      '--resource-type',
      'microsoft.insights/webtests',
      '--name',
      production.monitor,
      '--set',
      `properties.Enabled=${enabled}`,
    ])
  const alert = () =>
    change(deps, `turn the alert ${word}`, [
      'monitor',
      'metrics',
      'alert',
      'update',
      ...group,
      '--name',
      production.monitor,
      '--enabled',
      String(enabled),
    ])
  // Off: silence the alert before the test can fail. On: run the test before the alert listens.
  for (const step of enabled ? [test, alert] : [alert, test]) step()
}

function setSku(deps: Dependencies, sku: string): void {
  change(deps, `move the plan to ${sku}`, [
    'appservice',
    'plan',
    'update',
    ...group,
    '--name',
    production.plan,
    '--sku',
    sku,
  ])
}

export async function takeDown(deps: Dependencies): Promise<void> {
  setMonitoring(deps, false)

  const hostname = boundHostname(deps)
  if (hostname?.thumbprint) {
    change(deps, `unbind the certificate from ${production.hostname}`, [
      'webapp',
      'config',
      'ssl',
      'unbind',
      ...site,
      '--certificate-thumbprint',
      hostname.thumbprint,
      '--hostname',
      production.hostname,
    ])
  }
  if (hostname) {
    change(deps, `remove the domain ${production.hostname}`, [
      'webapp',
      'config',
      'hostname',
      'delete',
      ...group,
      '--webapp-name',
      production.app,
      '--hostname',
      production.hostname,
    ])
  }
  const existing = certificate(deps)
  if (existing) {
    change(deps, 'delete the certificate', [
      'webapp',
      'config',
      'ssl',
      'delete',
      ...group,
      '--certificate-thumbprint',
      existing.thumbprint,
    ])
  }

  // Free does not allow Always On, so it goes before the plan moves.
  change(deps, 'turn Always On off', ['webapp', 'config', 'set', ...site, '--always-on', 'false'])
  setSku(deps, production.downSku)
}

async function until<T>(
  deps: Dependencies,
  attempt: () => Promise<T | undefined>,
  tries: number,
  failure: string,
): Promise<T> {
  for (let count = 1; count <= tries; count += 1) {
    const result = await attempt()
    if (result !== undefined) return result
    if (count < tries) await deps.sleep(15_000)
  }
  throw new Error(failure)
}

export async function bringUp(deps: Dependencies): Promise<void> {
  // Checked first: without this record Azure refuses the domain, after B1 has started to bill.
  const targets = await deps.resolveCname(production.hostname)
  if (!targets.some((target) => target.replace(/\.$/, '') === production.cnameTarget)) {
    throw new Error(
      `${production.hostname} must be a CNAME to ${production.cnameTarget}. Fix DNS, then run again.`,
    )
  }

  setSku(deps, production.upSku)
  change(deps, 'restore the app settings (Always On, HTTP/2, TLS, health check, startup)', [
    'webapp',
    'config',
    'set',
    ...site,
    '--always-on',
    'true',
    '--http20-enabled',
    'true',
    '--min-tls-version',
    '1.2',
    '--ftps-state',
    'FtpsOnly',
    '--use-32bit-worker-process',
    'true',
    '--web-sockets-enabled',
    'false',
    '--startup-file',
    'npm start',
    '--generic-configurations',
    '{"healthCheckPath": "/health"}',
  ])
  change(deps, 'require HTTPS and turn client affinity off', [
    'webapp',
    'update',
    ...site,
    '--https-only',
    'true',
    '--client-affinity-enabled',
    'false',
  ])

  const hostname = boundHostname(deps)
  if (!hostname) {
    change(deps, `add the domain ${production.hostname}`, [
      'webapp',
      'config',
      'hostname',
      'add',
      ...group,
      '--webapp-name',
      production.app,
      '--hostname',
      production.hostname,
    ])
  }

  let issued = certificate(deps)
  if (!issued) {
    change(deps, 'ask for a free managed certificate', [
      'webapp',
      'config',
      'ssl',
      'create',
      ...site,
      '--hostname',
      production.hostname,
      '--certificate-name',
      production.certificateName,
    ])
    if (deps.apply) {
      deps.log('waiting for the certificate (this can take several minutes)')
      issued = await until(
        deps,
        async () => certificate(deps),
        80,
        'The certificate did not arrive in 20 minutes. Run again later.',
      )
    }
  }

  if (hostname?.sslState !== 'SniEnabled') {
    change(deps, 'bind the certificate (SNI)', [
      'webapp',
      'config',
      'ssl',
      'bind',
      ...site,
      '--certificate-thumbprint',
      issued?.thumbprint ?? '<new certificate>',
      '--ssl-type',
      'SNI',
      '--hostname',
      production.hostname,
    ])
  }

  const ready = `https://${production.hostname}/ready`
  if (deps.apply) {
    deps.log(`waiting for ${ready}`)
    await until(
      deps,
      async () => ((await deps.status(ready)) === 200 ? true : undefined),
      40,
      `${ready} did not answer 200 in 10 minutes. Monitoring is still off. Check the logs, then run again.`,
    )
  } else {
    deps.log(`would wait for ${ready} to answer 200`)
  }

  setMonitoring(deps, true)
}

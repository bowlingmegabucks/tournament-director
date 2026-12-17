// Run by hand only: `npm run azure:down` or `npm run azure:up`, under your own `az login`.
// Previews by default. Add `-- --apply` to make the changes; it asks you to type the direction.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolveCname } from 'node:dns/promises'
import { createInterface } from 'node:readline/promises'
import { bringUp, takeDown, type Dependencies, type Direction } from './season.ts'

const [direction, ...flags] = process.argv.slice(2)

function isDirection(value: string | undefined): value is Direction {
  return value === 'up' || value === 'down'
}

if (!isDirection(direction) || flags.some((flag) => flag !== '--apply')) {
  console.error('usage: node scripts/setSeason.ts <up|down> [--apply]')
  process.exit(1)
}

const apply = flags.includes('--apply')

if (apply) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await prompt.question(
    `This changes PRODUCTION. Type "${direction}" to take the API ${direction}: `,
  )
  prompt.close()
  if (answer.trim() !== direction) {
    console.error('Nothing changed.')
    process.exit(1)
  }
}

// A fixed path, so a writable directory on PATH cannot supply a different `az`.
const azPath = ['/opt/homebrew/bin/az', '/usr/local/bin/az', '/usr/bin/az'].find((path) =>
  existsSync(path),
)
if (!azPath) {
  console.error('Install the Azure CLI (az) in /opt/homebrew/bin, /usr/local/bin, or /usr/bin.')
  process.exit(1)
}

const deps: Dependencies = {
  az: (args) =>
    execFileSync(azPath, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }),
  resolveCname,
  status: async (url) => {
    try {
      return (await fetch(url, { signal: AbortSignal.timeout(10_000) })).status
    } catch {
      return undefined
    }
  },
  sleep: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  log: (message) => console.log(message),
  apply,
}

try {
  await (direction === 'up' ? bringUp(deps) : takeDown(deps))
  console.log(apply ? `Done: ${direction}.` : 'Preview only. Add `-- --apply` to make the changes.')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}

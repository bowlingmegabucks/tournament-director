import type { Express, Request, Response } from 'express'
import { createApp, type AppDependencies } from '../app.ts'
import { createConfig } from './factories.ts'
import { createCapturedLogger } from './logger.ts'
import type { RoleName } from '../shared/auth/roles.ts'
import { createTestAuth, createTestUser, signInCookie } from './testAuth.ts'
import { createInMemoryDivisionRepository } from '../features/divisions/repository.ts'
import { createInMemoryDivisionWriter } from '../features/divisions/writer.ts'
import { createInMemoryLaneRepository } from '../features/lanes/repository.ts'
import { createInMemoryLaneWriter } from '../features/lanes/writer.ts'
import { createSessionEvents } from '../shared/events/sessionEvents.ts'
import { metrics } from '@opentelemetry/api'
import { createInMemoryBowlerRepository } from '../features/bowlers/repository.ts'
import { createInMemoryRegistrationRepository } from '../features/registrations/repository.ts'
import { createInMemoryRegistrationWriter } from '../features/registrations/writer.ts'
import { createInMemorySweeperRefundStore } from '../features/sweeperRefunds/store.ts'
import { createInMemoryNoShowStore } from '../features/noShows/store.ts'
import { createInMemoryScoreRepository } from '../features/scores/repository.ts'
import { createInMemoryScoreWriter } from '../features/scores/scoreWriter.ts'
import { createInMemoryDnfStore } from '../features/dnf/store.ts'
import { createInMemoryAverageStore } from '../features/averages/store.ts'
import { createInMemoryReportStore } from '../features/reports/store.ts'
import { createInMemoryPayoutStore } from '../features/payouts/store.ts'
import { createInMemorySkipStore } from '../features/skip/store.ts'
import { createInMemorySquadRepository } from '../features/squads/repository.ts'
import { createInMemorySquadWriter } from '../features/squads/writer.ts'
import { createInMemorySweeperRepository } from '../features/sweepers/repository.ts'
import { createInMemorySweeperWriter } from '../features/sweepers/writer.ts'
import { createInMemoryTournamentRepository } from '../features/tournaments/repository.ts'
import { createInMemoryTournamentWriter } from '../features/tournaments/writer.ts'

/** An app with in-memory storage, a database that always answers, and no CORS. Override only what a test cares about. */
export function createTestApp(overrides: Partial<AppDependencies> = {}): Express {
  const logger = createCapturedLogger().logger
  return createApp({
    config: createConfig(),
    logger,
    auth: createTestAuth().auth,
    tournaments: createInMemoryTournamentRepository([]),
    tournamentWriter: createInMemoryTournamentWriter().writer,
    divisions: createInMemoryDivisionRepository([]),
    divisionWriter: createInMemoryDivisionWriter().writer,
    registrations: createInMemoryRegistrationRepository([]),
    registrationWriter: createInMemoryRegistrationWriter().writer,
    bowlers: createInMemoryBowlerRepository([]),
    lanes: createInMemoryLaneRepository([]),
    laneWriter: createInMemoryLaneWriter().writer,
    events: createSessionEvents(logger, metrics.getMeter('test')),
    scores: createInMemoryScoreRepository([]),
    scoreWriter: createInMemoryScoreWriter().writer,
    skipStore: createInMemorySkipStore().store,
    dnfStore: createInMemoryDnfStore().store,
    payoutStore: createInMemoryPayoutStore().store,
    averageStore: createInMemoryAverageStore([]),
    reportStore: createInMemoryReportStore([]),
    noShowStore: createInMemoryNoShowStore().store,
    sweeperRefundStore: createInMemorySweeperRefundStore().store,
    squads: createInMemorySquadRepository([]),
    squadWriter: createInMemorySquadWriter().writer,
    sweepers: createInMemorySweeperRepository([]),
    sweeperWriter: createInMemorySweeperWriter().writer,
    checkDatabase: () => Promise.resolve(),
    ...overrides,
  })
}

/**
 * The same app, with every request sent by a signed-in user who holds `role`. For the routes that
 * need a permission (D-52): a test of what the route returns need not sign in each time. Tests of
 * who may call a route use `createTestApp` and set the cookie or the key themselves.
 */
export function createSignedInTestApp(
  overrides: Partial<AppDependencies> = {},
  role: RoleName = 'director',
): Express {
  const { auth } = createTestAuth()
  const app = createTestApp({ ...overrides, auth })
  const cookie = createTestUser(auth, { role }).then(({ email }) => signInCookie(auth, email))
  // supertest takes any request handler, so wrap the app instead of changing each request.
  const handler = (req: Request, res: Response) => {
    cookie
      .then((value) => {
        // A cookie the test set itself wins, so a test can still act as another user.
        req.headers.cookie ??= value
        app(req, res)
      })
      .catch((error: unknown) => {
        res.statusCode = 500
        res.end(error instanceof Error ? error.message : 'Test sign-in failed')
      })
  }
  return handler as unknown as Express
}

import { metrics, type Meter } from '@opentelemetry/api'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import type { Config } from './config.ts'
import type { Logger } from './shared/logger.ts'
import { HttpError } from './shared/errors.ts'
import { createRateLimiter } from './shared/rateLimit.ts'
import { requestIdHeader, requestLogging } from './shared/requestLogging.ts'
import { createDivisionCreateRouter } from './features/divisions/createRoutes.ts'
import { createDivisionDeleteRouter } from './features/divisions/deleteRoutes.ts'
import { createDivisionUpdateRouter } from './features/divisions/updateRoutes.ts'
import { createDivisionRouter } from './features/divisions/routes.ts'
import type { DivisionRepository } from './features/divisions/repository.ts'
import type { DivisionWriter } from './features/divisions/writer.ts'
import { createMeRouter } from './features/me/routes.ts'
import { createLaneMoveRouter } from './features/lanes/moveRoutes.ts'
import {
  createLaneEventsRouter,
  createLaneRouter,
  findSquad,
  findSweeper,
} from './features/lanes/routes.ts'
import type { LaneWriter } from './features/lanes/writer.ts'
import type { SessionEvents } from './shared/events/sessionEvents.ts'
import type { LaneRepository } from './features/lanes/repository.ts'
import { createRecapSheetRouter } from './features/recapSheets/routes.ts'
import { createBowlerRouter } from './features/bowlers/routes.ts'
import type { BowlerRepository } from './features/bowlers/repository.ts'
import { createRegistrationRouter } from './features/registrations/routes.ts'
import type { RegistrationRepository } from './features/registrations/repository.ts'
import { createDeskRegistrationRouter } from './features/registrations/deskRoutes.ts'
import { createDeskDeleteRouter } from './features/registrations/deskDeleteRoutes.ts'
import { createNoShowRouter } from './features/noShows/routes.ts'
import type { NoShowStore } from './features/noShows/store.ts'
import { createSweeperRefundRouter } from './features/sweeperRefunds/routes.ts'
import type { SweeperRefundStore } from './features/sweeperRefunds/store.ts'
import { createEditRegistrationRouter } from './features/registrations/editRoutes.ts'
import { createVendorRegistrationRouter } from './features/registrations/vendorRoutes.ts'
import { createPublishingRegistrationWriter } from './features/registrations/publishingWriter.ts'
import type { RegistrationWriter } from './features/registrations/writer.ts'
import {
  createFinalsRouter,
  createLiveResultsRouter,
  createResultsRouter,
} from './features/results/routes.ts'
import { createScoreWriteRouter } from './features/scores/scoreRoutes.ts'
import type { ScoreWriter } from './features/scores/scoreWriter.ts'
import { createScoreCache, dropCacheOnPublish } from './features/scores/scoreCache.ts'
import { createGamesRouter } from './features/scores/gamesRoutes.ts'
import { createScoreRouter } from './features/scores/routes.ts'
import type { ScoreRepository } from './features/scores/repository.ts'
import { createSkipRouter } from './features/skip/routes.ts'
import type { SkipStore } from './features/skip/store.ts'
import { createDnfRouter } from './features/dnf/routes.ts'
import { createLiveNotifier } from './features/results/liveEvents.ts'
import { createTournamentEventsRouter } from './shared/events/sseRoute.ts'
import type { DnfStore } from './features/dnf/store.ts'
import { createTtlCache, LIVE_CACHE_MS } from './shared/ttlCache.ts'
import { createAverageReadRouter, createAverageWriteRouter } from './features/averages/routes.ts'
import type { AverageStore } from './features/averages/store.ts'
import { createReportRouter } from './features/reports/routes.ts'
import type { ReportStore } from './features/reports/store.ts'
import { countUnverifiedBowlers } from './features/averages/unverifiedCount.ts'
import type { UnverifiedCounter } from './shared/sessionCompleteRoutes.ts'
import { createPayoutReadRouter, createPayoutWriteRouter } from './features/payouts/routes.ts'
import type { PayoutStore } from './features/payouts/store.ts'
import { createSquadRouter } from './features/squads/routes.ts'
import type { SquadRepository } from './features/squads/repository.ts'
import { createSquadCreateRouter } from './features/squads/createRoutes.ts'
import {
  createSquadCompleteInfoRouter,
  createSquadCompleteRouter,
} from './features/squads/completeRoutes.ts'
import {
  createSquadDeleteInfoRouter,
  createSquadDeleteRouter,
} from './features/squads/deleteRoutes.ts'
import {
  createSquadEditInfoRouter,
  createSquadUpdateRouter,
} from './features/squads/updateRoutes.ts'
import type { SquadWriter } from './features/squads/writer.ts'
import { createSweeperRouter } from './features/sweepers/routes.ts'
import type { SweeperRepository } from './features/sweepers/repository.ts'
import { createSweeperCreateRouter } from './features/sweepers/createRoutes.ts'
import {
  createSweeperCompleteInfoRouter,
  createSweeperCompleteRouter,
} from './features/sweepers/completeRoutes.ts'
import {
  createSweeperDeleteInfoRouter,
  createSweeperDeleteRouter,
} from './features/sweepers/deleteRoutes.ts'
import {
  createSweeperEditInfoRouter,
  createSweeperUpdateRouter,
} from './features/sweepers/updateRoutes.ts'
import type { SweeperWriter } from './features/sweepers/writer.ts'
import {
  createTournamentCompleteInfoRouter,
  createTournamentCompleteRouter,
} from './features/tournaments/completeRoutes.ts'
import { createTournamentDeleteRouter } from './features/tournaments/deleteRoutes.ts'
import { createEditInfoRouter } from './features/tournaments/editInfoRoutes.ts'
import { createTournamentCreateRouter } from './features/tournaments/createRoutes.ts'
import { createTournamentUpdateRouter } from './features/tournaments/updateRoutes.ts'
import { createTournamentRouter } from './features/tournaments/routes.ts'
import type { TournamentWriter } from './features/tournaments/writer.ts'
import type { TournamentRepository } from './features/tournaments/repository.ts'
import { createErrorHandler, notFound } from './shared/middleware.ts'
import { createHealthRouter } from './shared/healthRoutes.ts'
import { createReadyRouter } from './shared/readyRoutes.ts'
import { createRootRouter } from './shared/rootRoutes.ts'
import { createOpenApiRouter } from './openapi/openapi.ts'
import { createReferenceRouter } from './openapi/reference.ts'
import { createAuthRouter } from './features/auth/routes.ts'
import type { InviteMailer } from './features/users/inviteMail.ts'
import { createAccountRouter } from './features/account/routes.ts'
import { createUserRouter } from './features/users/routes.ts'
import type { Auth } from './shared/auth/createAuth.ts'
import { identifyCaller } from './shared/auth/caller.ts'
import { mountRoutes } from './shared/mountRoutes.ts'

export interface AppDependencies {
  config: Config
  logger: Logger
  /** Sign-in (Better Auth). Built in `server.ts`; tests pass one on a memory database. */
  auth: Auth
  /** Mails the set-password link to a new user. `undefined` when the API has no mail settings. */
  invites?: InviteMailer
  tournaments: TournamentRepository
  /** Creates tournaments for the web app (TRN-19). */
  tournamentWriter: TournamentWriter
  divisions: DivisionRepository
  /** Creates and edits divisions for the web app (DIV-12). */
  divisionWriter: DivisionWriter
  registrations: RegistrationRepository
  /** Creates registrations for the registration site and the desk (API-05, D-112). */
  registrationWriter: RegistrationWriter
  /** The desk's bowler search (BWL-14, D-157). */
  bowlers: BowlerRepository
  lanes: LaneRepository
  /** Saves lane moves (LAN-20, D-216). */
  laneWriter: LaneWriter
  /** Tells open screens that a session changed (D-217). */
  events: SessionEvents
  scores: ScoreRepository
  /** Saves and clears one score at a time (SCR-19, D-228). */
  scoreWriter: ScoreWriter
  /** The stored skip of each squad and sweeper (SCR-23, D-235). */
  skipStore: SkipStore
  dnfStore: DnfStore
  /** The payouts (PAY-01): the entry routes write them, the results read the amounts (PAY-20). */
  payoutStore: PayoutStore
  /** The average checks (AVG-01): the Averages page writes them, every handicap reads the one in use (AVG-09). */
  averageStore: AverageStore
  /** The counts the Reports tab shows (AGE-01). */
  reportStore: ReportStore
  /** Writes a no-show move or refund (NSH-04 to NSH-06). */
  noShowStore: NoShowStore
  /** Refunds a sweeper entry and keeps the super sweeper (SWR-06). */
  sweeperRefundStore: SweeperRefundStore
  squads: SquadRepository
  /** Adds squads (SQD-01 to SQD-08, D-167). */
  squadWriter: SquadWriter
  sweepers: SweeperRepository
  /** Adds sweepers (SQD-10 to SQD-13, D-174). */
  sweeperWriter: SweeperWriter
  /** Resolves when the database answers; rejects (a 503) when it does not. Feeds `GET /ready`. */
  checkDatabase: () => Promise<void>
  /** Where custom metrics go. The default sends to the OpenTelemetry SDK, or nowhere if it is off. */
  meter?: Meter
}

/** Build the app without starting it, so tests can call it with fake dependencies. */
export function createApp({
  config,
  logger,
  auth,
  invites,
  tournaments,
  tournamentWriter,
  divisions,
  divisionWriter,
  registrations,
  registrationWriter: storedRegistrationWriter,
  bowlers,
  lanes,
  laneWriter,
  events: sessionEvents,
  scores,
  scoreWriter,
  skipStore,
  dnfStore,
  payoutStore,
  averageStore,
  reportStore,
  noShowStore,
  sweeperRefundStore,
  squads,
  squadWriter,
  sweepers,
  sweeperWriter,
  checkDatabase,
  // Stryker disable next-line StringLiteral: the scope name only labels the metrics.
  meter = metrics.getMeter('tournament-director-api'),
}: AppDependencies): express.Express {
  // One cache for the public scores page. Every change message drops it first, so a refetch after a
  // complete, a lane move, a session edit, or a registration write gets the new page (D-232).
  const scoreCache = createScoreCache()
  const events = dropCacheOnPublish(sessionEvents, scoreCache)
  // A score save, a DNF flag, or a complete tells the TV page which division gained a full game (RES-49).
  const liveNotifier = createLiveNotifier({
    events,
    cache: scoreCache,
    lanes,
    scores,
    divisions,
    dnf: dnfStore,
    logger,
  })
  // Every registration write, desk or vendor, tells the open lane pages of the sessions it touches
  // (LAN-22, D-219). The routes below see only this wrapper.
  const registrationWriter = createPublishingRegistrationWriter(
    storedRegistrationWriter,
    events,
    logger,
    (tournamentId) => tellAveragesChanged(tournamentId),
    (tournamentId) => liveNotifier.entriesChanged(tournamentId),
    (tournamentId) => {
      dropFinalsPages(tournamentId)
      liveNotifier.payoutsSaved(tournamentId)
    },
  )
  // The tournament-wide half of an average change: the finals pages and the TV feed (AVG-19, D-298).
  // A function declaration, so the registration writer above can call it once the pages exist.
  function dropFinalsPages(tournamentId: string): void {
    finalsCache.dropWhere((key) => key.includes(tournamentId.toLowerCase()))
  }
  function tellAveragesChanged(tournamentId: string): void {
    dropFinalsPages(tournamentId)
    liveNotifier.averagesChanged(tournamentId)
  }
  const app = express()
  // Without this, req.ip is the proxy's address.
  app.set('trust proxy', config.trustProxy)

  // First, so every request gets an id and a log line, even one that CORS or a 404 turns away.
  app.use(requestLogging(logger))
  // helmet also removes x-powered-by.
  app.use(helmet())
  // An empty list allows no cross-origin caller.
  // `credentials` lets the browser send the sign-in cookie to an allowed origin (D-99).
  app.use(
    cors({ origin: config.corsOrigins, credentials: true, exposedHeaders: [requestIdHeader] }),
  )

  // After CORS, so a 429 still carries the CORS headers and the browser can read it.
  app.use(createRateLimiter(config.rateLimit, meter))
  // Before the routes, so each one's access label can see who is calling (D-95, D-96).
  app.use(identifyCaller({ apiKey: config.apiKey, auth, logger }))

  const skipSquadRouter = createSkipRouter('squad', {
    store: skipStore,
    findSession: findSquad(squads),
    tournaments,
    events,
    logger,
  })
  const skipSweeperRouter = createSkipRouter('sweeper', {
    store: skipStore,
    findSession: findSweeper(sweepers),
    tournaments,
    events,
    logger,
  })
  // The three finals pages share one cache, so a payout save can drop them (PAY-21).
  const finalsCache = createTtlCache<unknown>(LIVE_CACHE_MS)
  // The five results routes (squad, sweeper, at-large, seeding, super sweeper) read the same data.
  const resultsDeps = {
    tournaments,
    divisions,
    squads,
    sweepers,
    lanes,
    scores,
    dnf: dnfStore,
    payouts: payoutStore,
    logger,
  }

  // The payout routes read the results and the whole payout store (PAY-02 to PAY-06).
  const payoutDeps = { ...resultsDeps, payouts: payoutStore, registrations, logger }
  // A save drops the cached public pages, then tells the screens (PAY-21, D-285). The session
  // stream's `publish` already drops that session's pages; the finals pages and the TV feed are
  // dropped here, before the message that tells a screen to ask again.
  const payoutHooks = {
    saved: ({
      tournamentId,
      source,
      eventId,
    }: {
      tournamentId: string
      source: string
      eventId: string
    }) => {
      dropFinalsPages(tournamentId)
      if (source === 'squad' || source === 'sweeper') {
        events.publish(eventId, 'payouts')
        liveNotifier.payoutsSaved(tournamentId, { kind: source, id: eventId })
      } else {
        liveNotifier.payoutsSaved(tournamentId)
      }
    },
  }

  // A check drops the cached public pages, then tells the screens (AVG-19, D-298), as a payout save does.
  const averageHooks = {
    changed: ({ tournamentId, sessionIds }: { tournamentId: string; sessionIds: string[] }) => {
      for (const sessionId of sessionIds) events.publish(sessionId, 'averages')
      tellAveragesChanged(tournamentId)
    },
  }
  const averageDeps = { averages: averageStore, logger }
  // Handicap bowlers with scores on an average no director checked, for the complete warning (AVG-18, D-297).
  const unverifiedIn: UnverifiedCounter = async (tournamentId, sessionId) =>
    countUnverifiedBowlers(
      ...(await Promise.all([
        lanes.listEntries(sessionId),
        scores.listScores(sessionId),
        divisions.listByTournament(tournamentId),
      ])),
    )

  const noShows = createNoShowRouter(
    {
      tournaments,
      divisions,
      squads,
      sweepers,
      lanes,
      scores,
      payouts: payoutStore,
      writer: storedRegistrationWriter,
    },
    noShowStore,
    {
      // The session stream's publish drops that session's cached pages; the rest is dropped here.
      saved: ({ tournamentId, sessionIds, payoutNotes }) => {
        dropFinalsPages(tournamentId)
        for (const sessionId of sessionIds) events.publish(sessionId, 'entries')
        liveNotifier.entriesChanged(tournamentId)
        if (payoutNotes > 0) liveNotifier.payoutsSaved(tournamentId)
      },
    },
    logger,
  )

  const sweeperRefunds = createSweeperRefundRouter(
    {
      tournaments,
      sweepers,
      lanes,
      scores,
      payouts: payoutStore,
      writer: storedRegistrationWriter,
    },
    sweeperRefundStore,
    {
      saved: ({ tournamentId, sweeperId }) => {
        dropFinalsPages(tournamentId)
        events.publish(sweeperId, 'entries')
        liveNotifier.entriesChanged(tournamentId)
      },
    },
    logger,
  )

  // One router serves every method; the two groups below give each its own access.
  const vendorRegistrations = createVendorRegistrationRouter({
    tournaments,
    divisions,
    squads,
    sweepers,
    writer: registrationWriter,
    logger,
  })

  const deskRegistrations = createDeskRegistrationRouter(
    { tournaments, divisions, sweepers, writer: registrationWriter },
    logger,
  )

  const editRegistrations = createEditRegistrationRouter(
    { tournaments, divisions, sweepers, writer: registrationWriter },
    logger,
  )

  const deskDeleteRegistrations = createDeskDeleteRouter(
    { tournaments, divisions, sweepers, writer: registrationWriter },
    logger,
  )

  // Every group declares its access (D-27). Anything not mounted here is a 404.
  mountRoutes(
    app,
    [
      // Stryker disable next-line StringLiteral: '' and '/' match the same path.
      { path: '/', access: 'public', router: createRootRouter() },
      { path: '/openapi/v1.json', access: 'public', router: createOpenApiRouter() },
      { path: '/reference', access: 'public', router: createReferenceRouter() },
      { path: '/health', access: 'public', router: createHealthRouter() },
      { path: '/ready', access: 'public', router: createReadyRouter(checkDatabase) },
      // Public: a caller with no key learns it is anonymous (D-95).
      { path: '/v1/me', access: 'public', router: createMeRouter() },
      // Public: this is how someone proves who they are. Better Auth reads the body itself, so no
      // express.json() may run before it.
      {
        path: '/v1/auth',
        access: 'public',
        router: createAuthRouter(auth, meter, logger, invites),
      },
      {
        path: '/v1/account',
        access: 'signedIn', // any signed-in user, even with no role; the API key cannot reach it
        router: createAccountRouter({ auth, meter, logger }),
      },
      {
        path: '/v1/users',
        access: { permission: 'users.manage' }, // D-101, D-103: admins only; the API key cannot reach it
        router: createUserRouter({ auth, invites, logger }),
      },
      {
        path: '/v1/tournaments/:id/divisions',
        access: 'public',
        router: createDivisionRouter(divisions, tournaments),
      },
      {
        path: '/v1/tournaments/:id/divisions',
        access: { permission: 'divisions.write' }, // DIV-12, D-138: the API key cannot reach it
        methods: ['POST'],
        router: createDivisionCreateRouter(divisionWriter, logger),
      },
      {
        path: '/v1/tournaments/:id/divisions',
        access: { permission: 'divisions.write' }, // DIV-12, D-150: edit and its edit-info read; no API key
        methods: ['PATCH', 'GET'],
        router: createDivisionUpdateRouter(divisionWriter, logger),
      },
      {
        path: '/v1/tournaments/:id/divisions',
        access: { permission: 'divisions.write' }, // DIV-12, D-151: delete and its delete-info read; no API key
        methods: ['DELETE', 'GET'],
        router: createDivisionDeleteRouter(divisionWriter, logger),
      },
      {
        path: '/v1/tournaments/:id/squads',
        access: 'public',
        router: createSquadRouter(squads, tournaments),
      },
      {
        // Before the other squad writes, so only this permission is asked for here.
        path: '/v1/tournaments/:id/squads/:sessionId/no-shows/:registrationId',
        access: { permission: 'entries.override' }, // NSH-01: admin only; no API key
        methods: ['POST'],
        router: noShows,
      },
      {
        path: '/v1/tournaments/:id/squads',
        access: { permission: 'squads.write' }, // SQD-01 to SQD-08, D-167: the API key cannot reach it
        methods: ['POST'],
        router: createSquadCreateRouter(squadWriter, logger, liveNotifier),
      },
      {
        path: '/v1/tournaments/:id/squads',
        access: { permission: 'squads.write' }, // SQD-23, D-184: edit; no API key
        methods: ['PATCH'],
        router: createSquadUpdateRouter(squadWriter, logger, events, liveNotifier),
      },
      {
        path: '/v1/tournaments/:id/squads',
        access: { permission: 'squads.write' }, // SQD-14, D-187: delete; no API key
        methods: ['DELETE'],
        router: createSquadDeleteRouter(squadWriter, logger, liveNotifier),
      },
      {
        path: '/v1/tournaments/:id/squads',
        access: { permission: 'squads.write' }, // SQD-15, D-193: complete; no API key
        methods: ['POST'],
        router: createSquadCompleteRouter(squadWriter, logger, events, liveNotifier, unverifiedIn),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/complete-info',
        access: { permission: 'squads.write' }, // D-194: no API key
        methods: ['GET'],
        router: createSquadCompleteInfoRouter(squadWriter, unverifiedIn),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/delete-info',
        access: { permission: 'squads.write' }, // D-188: no API key
        methods: ['GET'],
        router: createSquadDeleteInfoRouter(squadWriter),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/edit-info',
        access: { permission: 'squads.write' }, // SQD-26, D-185: no API key
        methods: ['GET'],
        router: createSquadEditInfoRouter(squadWriter),
      },
      {
        path: '/v1/tournaments/:id/sweepers',
        access: 'public',
        router: createSweeperRouter(sweepers, tournaments),
      },
      {
        path: '/v1/tournaments/:id/sweepers',
        access: { permission: 'squads.write' }, // SQD-10 to SQD-13, D-174: the API key cannot reach it
        methods: ['POST'],
        router: createSweeperCreateRouter(sweeperWriter, logger),
      },
      {
        path: '/v1/tournaments/:id/sweepers',
        access: { permission: 'squads.write' }, // SQD-23, D-184: edit; no API key
        methods: ['PATCH'],
        router: createSweeperUpdateRouter(sweeperWriter, logger, events),
      },
      {
        path: '/v1/tournaments/:id/sweepers',
        access: { permission: 'squads.write' }, // SQD-14, D-187: delete; no API key
        methods: ['DELETE'],
        router: createSweeperDeleteRouter(sweeperWriter, logger),
      },
      {
        path: '/v1/tournaments/:id/sweepers',
        access: { permission: 'squads.write' }, // SQD-16, D-193: complete; no API key
        methods: ['POST'],
        router: createSweeperCompleteRouter(
          sweeperWriter,
          logger,
          events,
          liveNotifier,
          unverifiedIn,
        ),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/complete-info',
        access: { permission: 'squads.write' }, // D-194: no API key
        methods: ['GET'],
        router: createSweeperCompleteInfoRouter(sweeperWriter, unverifiedIn),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/delete-info',
        access: { permission: 'squads.write' }, // D-188: no API key
        methods: ['GET'],
        router: createSweeperDeleteInfoRouter(sweeperWriter),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/edit-info',
        access: { permission: 'squads.write' }, // SQD-26, D-185: no API key
        methods: ['GET'],
        router: createSweeperEditInfoRouter(sweeperWriter),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/lanes',
        access: { permission: 'lanes.assign' }, // LAN-20, D-216: director and admin; no API key
        methods: ['PUT'],
        router: createLaneMoveRouter('squad', {
          writer: laneWriter,
          events,
          logger,
          live: liveNotifier,
        }),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/events',
        access: { permission: 'lanes.read' }, // LAN-21, D-217: signed in; the API key cannot reach it
        router: createLaneEventsRouter('squad', findSquad(squads), { tournaments, events, logger }),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/lanes',
        access: { permission: 'lanes.read' }, // D-59, D-52: signed in; the API key cannot reach it
        methods: ['GET'],
        router: createLaneRouter('squad', findSquad(squads), {
          lanes,
          tournaments,
          divisions,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/lanes',
        access: { permission: 'lanes.assign' }, // LAN-20, D-216: director and admin; no API key
        methods: ['PUT'],
        router: createLaneMoveRouter('sweeper', { writer: laneWriter, events, logger }),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/events',
        access: { permission: 'lanes.read' }, // LAN-21, D-217: signed in; the API key cannot reach it
        router: createLaneEventsRouter('sweeper', findSweeper(sweepers), {
          tournaments,
          events,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/lanes',
        access: { permission: 'lanes.read' }, // D-59, D-52: signed in; the API key cannot reach it
        methods: ['GET'],
        router: createLaneRouter('sweeper', findSweeper(sweepers), {
          lanes,
          tournaments,
          divisions,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/skip',
        access: { permission: 'lanes.read' }, // SCR-23, D-235: signed in; the API key cannot reach it
        methods: ['GET'],
        router: skipSquadRouter,
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/skip',
        access: { permission: 'scores.write' }, // SCR-23, D-235: score keeper, director, admin
        methods: ['PUT'],
        router: skipSquadRouter,
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/skip',
        access: { permission: 'lanes.read' }, // SCR-23, D-235
        methods: ['GET'],
        router: skipSweeperRouter,
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/skip',
        access: { permission: 'scores.write' }, // SCR-23, D-235
        methods: ['PUT'],
        router: skipSweeperRouter,
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/scores/events',
        access: 'public', // SCR-20, D-232: bowlers watch scores come in, so no sign-in
        router: createLaneEventsRouter('squad', findSquad(squads), { tournaments, events, logger }),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/scores/events',
        access: 'public', // SCR-20, D-232
        router: createLaneEventsRouter('sweeper', findSweeper(sweepers), {
          tournaments,
          events,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/live-results',
        access: 'public', // RES-47, D-242: the TV page loads this; no sign-in
        router: createLiveResultsRouter(resultsDeps, scoreCache),
      },
      {
        path: '/v1/tournaments/:id/live-results/events',
        access: 'public', // RES-49, D-242, D-243: the TV page and anyone may watch; no sign-in
        router: createTournamentEventsRouter({
          events,
          logger,
          check: async (tournamentId) => {
            if (!(await tournaments.get(tournamentId))) {
              throw new HttpError(404, 'Tournament not found')
            }
          },
        }),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/scores/games',
        access: { permission: 'scores.write' }, // SCR-22, D-234: entry only; the API key cannot reach it
        router: createGamesRouter('squad', findSquad(squads), {
          lanes,
          tournaments,
          divisions,
          scores,
          skipStore,
          dnfStore,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/scores/games',
        access: { permission: 'scores.write' }, // SCR-22, D-234
        router: createGamesRouter('sweeper', findSweeper(sweepers), {
          lanes,
          tournaments,
          divisions,
          scores,
          skipStore,
          dnfStore,
          logger,
        }),
      },
      // The DNF routes come first: `dnf` would otherwise read as a game number.
      {
        path: '/v1/tournaments/:id/squads/:sessionId/scores',
        access: { permission: 'scores.write' }, // SCR-24, D-249: no API key
        methods: ['PUT', 'DELETE'],
        router: createDnfRouter('squad', {
          live: liveNotifier,
          store: dnfStore,
          findSession: findSquad(squads),
          tournaments,
          lanes,
          scores,
          events,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/scores',
        access: { permission: 'scores.write' }, // SCR-24, D-249
        methods: ['PUT', 'DELETE'],
        router: createDnfRouter('sweeper', {
          live: liveNotifier,
          store: dnfStore,
          findSession: findSweeper(sweepers),
          tournaments,
          lanes,
          scores,
          events,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/scores',
        access: { permission: 'scores.write' }, // SCR-19, D-228: no API key
        methods: ['PUT', 'DELETE'],
        router: createScoreWriteRouter('squad', {
          live: liveNotifier,
          writer: scoreWriter,
          cache: scoreCache,
          events,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/scores',
        access: { permission: 'scores.write' }, // SCR-19, D-228
        methods: ['PUT', 'DELETE'],
        router: createScoreWriteRouter('sweeper', {
          live: liveNotifier,
          writer: scoreWriter,
          cache: scoreCache,
          events,
          logger,
        }),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/scores',
        access: 'public', // D-70: public for good, so viewers who are not signed in watch scores
        router: createScoreRouter(
          'squad',
          findSquad(squads),
          { lanes, tournaments, divisions, scores, logger },
          scoreCache,
        ),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/scores',
        access: 'public', // D-70
        router: createScoreRouter(
          'sweeper',
          findSweeper(sweepers),
          { lanes, tournaments, divisions, scores, logger },
          scoreCache,
        ),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/results',
        access: 'public', // D-74: public for good, so bowlers check the standings
        router: createResultsRouter('squad', resultsDeps, scoreCache),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/results',
        access: 'public', // D-74
        router: createResultsRouter('sweeper', resultsDeps, scoreCache),
      },
      {
        path: '/v1/tournaments/:id/at-large',
        access: 'public', // D-85: public for good, so bowlers check the finals field
        router: createFinalsRouter('at-large', resultsDeps, LIVE_CACHE_MS, finalsCache),
      },
      {
        path: '/v1/tournaments/:id/seeding',
        access: 'public', // D-85: public for good, so bowlers check the finals field
        router: createFinalsRouter('seeding', resultsDeps, LIVE_CACHE_MS, finalsCache),
      },
      {
        path: '/v1/tournaments/:id/super-sweeper',
        access: 'public', // D-85: public for good, so bowlers check the finals field
        router: createFinalsRouter('super-sweeper', resultsDeps, LIVE_CACHE_MS, finalsCache),
      },
      {
        path: '/v1/tournaments/:id/squads/:sessionId/recap-sheets',
        access: { permission: 'lanes.read' }, // D-66, D-52: signed in; the API key cannot reach it
        router: createRecapSheetRouter(
          'squad',
          findSquad(squads),
          { lanes, tournaments, divisions },
          skipStore,
        ),
      },
      {
        path: '/v1/tournaments/:id/sweepers/:sessionId/recap-sheets',
        access: { permission: 'lanes.read' }, // D-66, D-52: signed in; the API key cannot reach it
        router: createRecapSheetRouter(
          'sweeper',
          findSweeper(sweepers),
          { lanes, tournaments, divisions },
          skipStore,
        ),
      },
      {
        // Before the other registration groups, so only this permission is asked for here.
        path: '/v1/tournaments/:id/registrations/:registrationId/sweeper-refunds',
        access: { permission: 'entries.override' }, // SWR-01: admin only; no API key
        methods: ['GET', 'POST'],
        router: sweeperRefunds,
      },
      {
        path: '/v1/tournaments/:id/registrations',
        access: { permission: 'registrations.read' }, // D-46, D-52: signed in; the API key cannot reach it
        methods: ['GET'],
        router: createRegistrationRouter(registrations, tournaments, divisions, squads, sweepers),
      },
      {
        path: '/v1/tournaments/:id/registrations',
        access: { permission: 'registrations.write' }, // D-157, D-105: the API key cannot reach it
        methods: ['POST'],
        router: deskRegistrations,
      },
      {
        path: '/v1/tournaments/:id/registrations',
        access: { permission: 'registrations.write' }, // D-197, D-198: the API key cannot reach it
        methods: ['GET', 'PATCH'],
        router: editRegistrations,
      },
      {
        path: '/v1/tournaments/:id/registrations',
        access: { permission: 'registrations.write' }, // D-209: the API key cannot reach it
        methods: ['GET', 'DELETE'],
        router: deskDeleteRegistrations,
      },
      {
        path: '/v1/tournaments/:id/payouts',
        access: { permission: 'payouts.read' }, // PAY-16, D-275: director and admin; no API key
        methods: ['GET'],
        router: createPayoutReadRouter(payoutDeps),
      },
      {
        path: '/v1/tournaments/:id/payouts',
        access: { permission: 'payouts.write' }, // PAY-16, D-275: director and admin; no API key
        methods: ['PUT', 'PATCH'],
        router: createPayoutWriteRouter(payoutDeps, payoutHooks),
      },
      {
        path: '/v1/tournaments/:id/averages',
        access: { permission: 'registrations.read' }, // AVG-02, AVG-10: the API key cannot reach it
        methods: ['GET'],
        router: createAverageReadRouter(averageDeps),
      },
      {
        path: '/v1/tournaments/:id/registrations',
        access: { permission: 'averages.verify' }, // AVG-10, D-292: director and admin; no API key
        methods: ['PUT', 'DELETE'],
        router: createAverageWriteRouter(averageDeps, averageHooks),
      },
      {
        path: '/v1/tournaments/:id/reports',
        access: 'signedIn', // AGE-06: any signed-in user; counts only; the API key cannot reach it
        methods: ['GET'],
        router: createReportRouter(reportStore),
      },
      {
        path: '/v1/bowlers',
        access: { permission: 'bowlers.read' }, // BWL-14, D-157: contact details; the API key cannot reach it
        router: createBowlerRouter(bowlers, registrationWriter, divisions, logger),
      },
      {
        path: '/v1/registrations',
        access: { permission: 'registrations.write', apiKey: true }, // API-05, API-07, API-08, D-105
        methods: ['POST', 'PATCH', 'DELETE'],
        router: vendorRegistrations,
      },
      {
        path: '/v1/registrations',
        access: { permission: 'registrations.read', apiKey: true }, // API-06, D-105
        methods: ['GET'],
        router: vendorRegistrations,
      },
      {
        path: '/v1/tournaments',
        access: { permission: 'tournaments.write' }, // TRN-19, D-121: the API key cannot reach it
        methods: ['POST'],
        router: createTournamentCreateRouter(tournamentWriter, logger),
      },
      {
        path: '/v1/tournaments',
        access: { permission: 'tournaments.write' }, // TRN-24, D-127: the API key cannot reach it
        methods: ['PATCH'],
        router: createTournamentUpdateRouter(tournamentWriter, logger, liveNotifier),
      },
      {
        path: '/v1/tournaments',
        access: { permission: 'tournaments.delete' }, // TRN-32, D-132: admin only; the key cannot reach it
        methods: ['DELETE'],
        router: createTournamentDeleteRouter(tournamentWriter, logger),
      },
      {
        path: '/v1/tournaments/:id/complete',
        access: { permission: 'tournaments.write' }, // TRN-38, D-256: the API key cannot reach it
        methods: ['POST'],
        router: createTournamentCompleteRouter(tournamentWriter, logger, events, liveNotifier),
      },
      {
        path: '/v1/tournaments/:id/complete-info',
        access: { permission: 'tournaments.write' }, // TRN-41, D-259: the API key cannot reach it
        router: createTournamentCompleteInfoRouter(tournamentWriter),
      },
      {
        path: '/v1/tournaments/:id/edit-info',
        access: { permission: 'tournaments.write' }, // TRN-28, D-131: the API key cannot reach it
        router: createEditInfoRouter(tournaments),
      },
      {
        path: '/v1/tournaments',
        access: 'public',
        router: createTournamentRouter(tournaments, divisions, squads, sweepers),
      },
    ],
    meter,
  )

  app.use(notFound)
  app.use(createErrorHandler(logger))
  return app
}

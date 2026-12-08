import { prismaAdapter } from 'better-auth/adapters/prisma'
import { metrics } from '@opentelemetry/api'
import { createApp } from './app.ts'
import { createPrismaScoreWriter } from './features/scores/prismaScoreWriter.ts'
import { createPrismaDnfStore } from './features/dnf/prismaStore.ts'
import { createPrismaAverageStore } from './features/averages/prismaStore.ts'
import { createPrismaReportStore } from './features/reports/prismaStore.ts'
import { createPrismaPayoutStore } from './features/payouts/prismaStore.ts'
import { createPrismaSkipStore } from './features/skip/prismaStore.ts'
import { createPrismaLaneWriter } from './features/lanes/prismaWriter.ts'
import { createSessionEvents } from './shared/events/sessionEvents.ts'
import { loadConfig } from './config.ts'
import { createPrismaDivisionRepository } from './features/divisions/prismaRepository.ts'
import { createPrismaLaneRepository } from './features/lanes/prismaRepository.ts'
import { createPrismaBowlerRepository } from './features/bowlers/prismaRepository.ts'
import { createPrismaRegistrationRepository } from './features/registrations/prismaRepository.ts'
import { createPrismaRegistrationWriter } from './features/registrations/prismaWriter.ts'
import { createPrismaSweeperRefundStore } from './features/sweeperRefunds/prismaStore.ts'
import { createPrismaNoShowStore } from './features/noShows/prismaStore.ts'
import { createPrismaScoreRepository } from './features/scores/prismaRepository.ts'
import { createPrismaSquadRepository } from './features/squads/prismaRepository.ts'
import { createPrismaSquadWriter } from './features/squads/prismaWriter.ts'
import { createPrismaSweeperWriter } from './features/sweepers/prismaWriter.ts'
import { createPrismaSweeperRepository } from './features/sweepers/prismaRepository.ts'
import { createPrismaTournamentRepository } from './features/tournaments/prismaRepository.ts'
import { createInviteMailer } from './features/users/inviteMail.ts'
import { createPrismaDivisionWriter } from './features/divisions/prismaWriter.ts'
import { createPrismaTournamentWriter } from './features/tournaments/prismaWriter.ts'
import { createSmtpMailer } from './shared/mail/mailer.ts'
import { createAuth, createInviteExtender } from './shared/auth/createAuth.ts'
import { createDatabaseClient, pingDatabase } from './shared/database.ts'
import { createLogger } from './shared/logger.ts'
import { handleProcessEvents } from './shared/processEvents.ts'
import { shutdownTelemetry } from './telemetry.ts'

const config = loadConfig()
const logger = createLogger(config)
const database = createDatabaseClient(config.databaseUrl)
// No mail settings, no mailer: the create-user route then refuses, and no invite can go out.
const invites =
  config.mail &&
  createInviteMailer(
    createSmtpMailer(config.mail),
    config.mail.webBaseUrl,
    logger,
    createInviteExtender(() => auth),
  )
const auth = createAuth({
  config: config.auth,
  sendResetPassword: invites?.deliver,
  database: prismaAdapter(database, { provider: 'mysql' }),
  // The pages that may call sign-in from a browser are the same ones CORS lets in.
  trustedOrigins: config.corsOrigins,
  logger,
})
// One hub for the process (D-217, D-221): the routes publish to it and the streams listen.
const events = createSessionEvents(logger, metrics.getMeter('tournament-director-api'))
const app = createApp({
  config,
  logger,
  invites,
  auth,
  tournaments: createPrismaTournamentRepository(database, logger),
  tournamentWriter: createPrismaTournamentWriter(database, logger),
  divisions: createPrismaDivisionRepository(database, logger),
  divisionWriter: createPrismaDivisionWriter(database, logger),
  registrations: createPrismaRegistrationRepository(database, logger),
  registrationWriter: createPrismaRegistrationWriter(database, logger),
  bowlers: createPrismaBowlerRepository(database, logger),
  lanes: createPrismaLaneRepository(database, logger),
  laneWriter: createPrismaLaneWriter(database, logger),
  events,
  scores: createPrismaScoreRepository(database, logger),
  scoreWriter: createPrismaScoreWriter(database, logger),
  skipStore: createPrismaSkipStore(database, logger),
  dnfStore: createPrismaDnfStore(database, logger),
  payoutStore: createPrismaPayoutStore(database, logger),
  averageStore: createPrismaAverageStore(database, logger),
  reportStore: createPrismaReportStore(database, logger),
  noShowStore: createPrismaNoShowStore(database, logger),
  sweeperRefundStore: createPrismaSweeperRefundStore(database, logger),
  squads: createPrismaSquadRepository(database, logger),
  squadWriter: createPrismaSquadWriter(database, logger),
  sweeperWriter: createPrismaSweeperWriter(database, logger),
  sweepers: createPrismaSweeperRepository(database, logger),
  checkDatabase: () => pingDatabase(database, logger),
})

const server = app.listen(config.port, () => {
  logger.info({ port: config.port }, 'API listening')
})

// Finish open requests, close the database, and send buffered telemetry before exit, so a deploy
// does not cut them off. Also logs a crash before the process dies.
handleProcessEvents(process, {
  logger,
  server,
  closeStreams: () => {
    events.closeAll()
  },
  flush: async () => {
    try {
      await database.$disconnect()
    } finally {
      await shutdownTelemetry()
    }
  },
  exit: (code) => process.exit(code),
  forceExitMs: 10_000,
})

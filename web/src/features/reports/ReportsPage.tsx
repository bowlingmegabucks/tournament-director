import { useState } from 'react'
import { useOutletContext, useParams } from 'react-router'
import { Loading } from '../../shared/Loading'
import { QueryError } from '../../shared/QueryError'
import { Toast } from '../../shared/Toast'
import { displayDate } from '../../shared/dateText'
import { TournamentNotFoundError } from '../../shared/tournamentQuery'
import type { Tournament } from '../tournaments/types'
import type { AgeReport } from './types'
import styles from './Reports.module.css'
import { ageLabel } from './sheetRows'
import { useAgeReport } from './useAgeReport'

/**
 * The Reports tab (AGE-06): any signed-in user opens it. The first report is the count of bowlers
 * and entries by age on the tournament's start date. It prints from the browser and downloads as
 * an Excel file (AGE-07, AGE-08). The table holds counts only: no names, no birth dates.
 */
export function ReportsPage() {
  // Stryker disable next-line StringLiteral: the route always has an :id; this only satisfies the type.
  const { id = '' } = useParams()
  const tournament = useOutletContext<Tournament>()
  const { data, isPending, error, refetch } = useAgeReport(id)
  const [failure, setFailure] = useState<string>()

  // A failed reload keeps the report already on screen. A tournament that is gone does not.
  const report = error instanceof TournamentNotFoundError ? undefined : data

  const download = (current: AgeReport) => {
    setFailure(undefined)
    import('./exportXlsx')
      .then(({ downloadAgeSheet }) => downloadAgeSheet(current, tournament.name))
      .catch(() => {
        setFailure('The Excel file could not be made. Try again.')
      })
  }

  let body
  if (isPending) {
    body = <Loading label="Loading report…" rows={5} />
  } else if (error && !report) {
    body =
      error instanceof TournamentNotFoundError ? (
        <p>This tournament does not exist. It may have been removed.</p>
      ) : (
        <QueryError
          error={error}
          onRetry={() => {
            void refetch()
          }}
        />
      )
  } else if (!report || report.rows.length === 0) {
    body = <p>No one has registered yet, so there is nothing to count.</p>
  } else {
    body = (
      <>
        <p className={styles.asOf}>
          Ages as of {displayDate(report.asOf)}, the first day of bowling.
        </p>
        <table className={styles.table}>
          <caption className={styles.caption}>Bowlers and entries by age</caption>
          <thead>
            <tr>
              <th scope="col">Age</th>
              <th scope="col" className={styles.num}>
                Bowlers
              </th>
              <th scope="col" className={styles.num}>
                Squad entries
              </th>
              <th scope="col" className={styles.num}>
                Sweeper entries
              </th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row) => (
              // Stryker disable next-line StringLiteral,LogicalOperator: a list key; nothing shows it
              <tr key={row.age ?? 'none'}>
                <th scope="row">{ageLabel(row.age)}</th>
                <td className={styles.num}>{row.bowlers}</td>
                <td className={styles.num}>{row.squadEntries}</td>
                <td className={styles.num}>{row.sweeperEntries}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className={styles.num}>{report.total.bowlers}</td>
              <td className={styles.num}>{report.total.squadEntries}</td>
              <td className={styles.num}>{report.total.sweeperEntries}</td>
            </tr>
          </tfoot>
        </table>
      </>
    )
  }

  return (
    <div className={styles.sheet}>
      <title>Reports · Tournament Director</title>
      <h1>Reports</h1>
      <h2 className={styles.heading}>Bowlers and entries by age</h2>
      {failure && (
        <Toast
          kind="error"
          onDismiss={() => {
            setFailure(undefined)
          }}
        >
          {failure}
        </Toast>
      )}
      {report && report.rows.length > 0 && (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => {
              window.print()
            }}
          >
            Print
          </button>
          <button
            type="button"
            onClick={() => {
              download(report)
            }}
          >
            Download Excel file
          </button>
        </div>
      )}
      {body}
    </div>
  )
}

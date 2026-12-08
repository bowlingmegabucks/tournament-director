import writeXlsxFile from 'write-excel-file/browser'
import { ageFileName, ageSheetRows } from './sheetRows'
import type { AgeReport } from './types'

/**
 * Build the spreadsheet in the browser and offer it as a download (AGE-08). The API sends the
 * counts; no spreadsheet is made on the server. Loaded only when someone clicks Download, so the
 * writer stays out of the page's first load.
 */
export async function downloadAgeSheet(report: AgeReport, tournamentName: string): Promise<void> {
  await writeXlsxFile(ageSheetRows(report, tournamentName)).toFile(ageFileName(tournamentName))
}

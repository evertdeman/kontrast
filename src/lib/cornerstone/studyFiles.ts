/** The files behind a study: for exporting it, and whether Kontrast made them. */
import { getImageFile } from '@/lib/cornerstone/loadDicom'
import type { StudyInfo } from '@/lib/cornerstone/studies'
import { copyKindOf, type CopyKind, type ExportSeries } from '@/lib/exportZip'

export const COPY_LABELS: Record<CopyKind, string> = {
  anonymised: 'Anonymised copy',
  edited: 'Edited copy',
}

/** How Kontrast made a study, if it is a copy (anonymised or edited) rather than the user's own files. */
export const copyKindOfStudy = (study: StudyInfo): CopyKind | undefined =>
  copyKindOf(getImageFile(study.series[0]?.imageIds[0] ?? ''))

/** Each series' files in display order; multi-frame files appear once. */
export function studyFiles(study: StudyInfo): ExportSeries[] {
  return study.series.map((s) => ({
    seriesUID: s.seriesUID,
    description: s.description,
    files: [...new Set(s.imageIds.map(getImageFile).filter((f): f is File => !!f))],
  }))
}

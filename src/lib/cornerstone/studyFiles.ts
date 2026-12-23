/** The files behind a study: for exporting it, and whether Kontrast made them. */
import { getImageFile } from '@/lib/cornerstone/loadDicom'
import type { SeriesInfo, StudyInfo } from '@/lib/cornerstone/studies'
import { copyKindOf, type CopyKind, type ExportStudy } from '@/lib/exportZip'

export const COPY_LABELS: Record<CopyKind, string> = {
  anonymised: 'Anonymised copy',
  edited: 'Edited copy',
}

/** How Kontrast made a study, if it is a copy (anonymised or edited) rather than the user's own files. */
export const copyKindOfStudy = (study: StudyInfo): CopyKind | undefined =>
  copyKindOf(getImageFile(study.series[0]?.imageIds[0] ?? ''))

/** Identifies a series among several studies, which can hold the same series UID. */
export const seriesKey = (study: StudyInfo, series: SeriesInfo): string =>
  `${study.studyUID}/${series.seriesUID}`

/** Each series' files in display order; multi-frame files appear once. */
export function studyFiles(study: StudyInfo): ExportStudy {
  return {
    description: study.description,
    series: study.series.map((s) => ({
      seriesKey: seriesKey(study, s),
      description: s.description,
      files: [...new Set(s.imageIds.map(getImageFile).filter((f): f is File => !!f))],
    })),
  }
}

/** A name for a zip of these studies, which must not identify the patient. */
export function exportName(kind: string, studies: StudyInfo[]): string {
  if (studies.length > 1) return `${kind}-studies.zip`
  const modality = studies[0].modality.toLowerCase().replace(/[^a-z0-9]/g, '')
  return `${kind}-${modality ? `${modality}-` : ''}study.zip`
}

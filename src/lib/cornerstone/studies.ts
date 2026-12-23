/** Group registered DICOM images into studies → series for the browser view. */
import type { RegisteredInstance } from '@/lib/cornerstone/loadDicom'
import { sortSlices } from '@/lib/dicom/geometry'
import type { DicomTags } from '@/lib/dicom/parse'

export interface SeriesInfo {
  seriesUID: string
  seriesNumber: number | null
  description: string
  modality: string
  imageIds: string[]
  bytes: number
}

export interface StudyInfo {
  studyUID: string
  description: string
  patient: string
  patientId: string
  /** Equal for studies of the same patient; null when the header can't identify one. */
  patientKey: string | null
  date: string
  modality: string
  accession: string
  series: SeriesInfo[]
  imageCount: number
  bytes: number
  /** Source format: 'dicom', or 'nifti' for viewing-only NIfTI volumes. */
  format: 'dicom' | 'nifti'
}

/** Names one series; series UIDs are only looked up within their study. */
export interface SeriesRef {
  studyUID: string
  seriesUID: string
}

export interface PatientInfo {
  key: string
  name: string
  id: string
  /** False for the group of studies that name no patient, which may not belong together. */
  identified: boolean
  /** Newest first. */
  studies: StudyInfo[]
}

/** Shown when a study has no Study Description of its own. */
export const NO_STUDY_DESCRIPTION = 'No study description'

/** Shown when a study names no patient. */
const ANONYMOUS = 'Anonymous'

function formatDate(raw?: string): string {
  if (!raw || raw.length < 8) return raw || '—'
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`
}

/**
 * Studies are only matched when that is safe: IDs can repeat across hospitals
 * and names across people, so an ID must come with the same name, and a name
 * without an ID with the same birth date.
 */
function patientKeyOf(tags: DicomTags): string | null {
  const id = tags.patientId.trim()
  const name = tags.patientName.replace(/\s+/g, ' ').trim().toUpperCase()
  const birthDate = tags.summary.PatientBirthDate ?? ''
  if (id) return JSON.stringify([id, name])
  return name && birthDate ? JSON.stringify([id, name, birthDate]) : null
}

export function groupIntoStudies(instances: RegisteredInstance[]): StudyInfo[] {
  const studies = new Map<string, StudyInfo>()
  const seriesMap = new Map<string, { info: SeriesInfo; instances: RegisteredInstance[] }>()

  instances.forEach((instance, i) => {
    const { tags } = instance
    // Fall back to per-file keys only when a UID is genuinely absent.
    const studyKey = tags.studyUID || `__study_${i}`
    const seriesKey = `${studyKey}::${tags.seriesUID || `__series_${i}`}`

    if (!studies.has(studyKey)) {
      studies.set(studyKey, {
        studyUID: studyKey,
        description: tags.studyDescription || NO_STUDY_DESCRIPTION,
        patient: tags.patientName || ANONYMOUS,
        patientId: tags.patientId.trim(),
        patientKey: patientKeyOf(tags),
        date: formatDate(tags.studyDate),
        modality: tags.modality || '—',
        accession: tags.accession || '',
        series: [],
        imageCount: 0,
        bytes: 0,
        format: tags.format,
      })
    }

    if (!seriesMap.has(seriesKey)) {
      const info: SeriesInfo = {
        seriesUID: tags.seriesUID || seriesKey,
        seriesNumber: tags.seriesNumber,
        description: tags.seriesDescription || 'Series',
        modality: tags.modality || '—',
        imageIds: [],
        bytes: 0,
      }
      seriesMap.set(seriesKey, { info, instances: [] })
      studies.get(studyKey)!.series.push(info)
    }
    seriesMap.get(seriesKey)!.instances.push(instance)
  })

  for (const { info, instances: members } of seriesMap.values()) {
    const sorted = sortSlices(members, ({ tags }) => ({
      orientation: tags.imageOrientation,
      position: tags.imagePosition,
      instanceNumber: tags.instanceNumber,
    }))
    info.imageIds = sorted.flatMap((m) => m.imageIds)
    info.bytes = sorted.reduce((sum, m) => sum + m.bytes, 0)
  }

  for (const study of studies.values()) {
    study.series.sort((a, b) => (a.seriesNumber ?? 0) - (b.seriesNumber ?? 0))
    study.imageCount = study.series.reduce((n, s) => n + s.imageIds.length, 0)
    study.bytes = study.series.reduce((n, s) => n + s.bytes, 0)
  }

  return Array.from(studies.values())
}

/** Whether a study says who the patient is, by name or ID. */
export const namesPatient = (study: StudyInfo): boolean =>
  study.patientKey !== null || study.patient !== ANONYMOUS

/** Group studies by patient, in the order they were opened; unidentified studies go last. */
export function groupByPatient(studies: StudyInfo[]): PatientInfo[] {
  const patients = new Map<string, PatientInfo>()
  const unidentified: StudyInfo[] = []

  for (const study of studies) {
    if (!namesPatient(study)) {
      unidentified.push(study)
      continue
    }
    // A name alone is not enough to match on, so such a study stands by itself.
    const key = study.patientKey ?? `study:${study.studyUID}`
    const patient = patients.get(key)
    if (patient) patient.studies.push(study)
    else {
      patients.set(key, {
        key,
        name: study.patient,
        id: study.patientId,
        identified: true,
        studies: [study],
      })
    }
  }

  const groups = [...patients.values()]
  if (unidentified.length > 0) {
    groups.push({
      key: 'unidentified',
      name: 'No patient details',
      id: '',
      identified: false,
      studies: unidentified,
    })
  }
  const sortKey = (study: StudyInfo) => (study.date === '—' ? '' : study.date)
  for (const { studies: members } of groups) {
    members.sort((a, b) => sortKey(b).localeCompare(sortKey(a)))
  }
  return groups
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(0)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

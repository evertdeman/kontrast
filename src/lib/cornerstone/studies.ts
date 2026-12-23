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

/** What the header says about who the patient is; empty when absent. */
export interface PatientIdentity {
  id: string
  name: string
  birthDate: string
}

export interface StudyInfo {
  studyUID: string
  description: string
  patient: string
  identity: PatientIdentity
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

function patientOf(tags: DicomTags): PatientIdentity {
  return {
    id: tags.patientId.trim(),
    name: tags.patientName.replace(/\s+/g, ' ').trim(),
    birthDate: (tags.summary.PatientBirthDate ?? '').trim(),
  }
}

const identifiers = (identity: PatientIdentity) => Object.values(identity).filter(Boolean).length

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
        patient: ANONYMOUS,
        identity: { id: '', name: '', birthDate: '' },
        date: formatDate(tags.studyDate),
        modality: tags.modality || '—',
        accession: tags.accession || '',
        series: [],
        imageCount: 0,
        bytes: 0,
        format: tags.format,
      })
    }

    // Some files, such as secondary captures, can lack patient tags the others have.
    const study = studies.get(studyKey)!
    const identity = patientOf(tags)
    if (identifiers(identity) > identifiers(study.identity)) {
      study.identity = identity
      study.patient = identity.name || ANONYMOUS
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
      study.series.push(info)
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
export const namesPatient = ({ identity }: StudyInfo): boolean => !!(identity.id || identity.name)

/**
 * Whether an ID is a long hexadecimal code, such as a hash or UUID, which two
 * people won't share. Anything with a counter or a hospital number in it, such as
 * "sub-0001" or "12345678", can turn up in several datasets.
 */
const isUniqueCode = (id: string) => /^[0-9a-f]{16,}$/i.test(id.replaceAll('-', '')) && new Set(id).size > 4

/**
 * A key shared by studies that may be of the same patient, or null if a study
 * can't be matched. Most IDs repeat across hospitals and names across people,
 * so two identifiers must agree, unless the ID is a unique code and there is no
 * name to compare.
 */
function matchKey({ id, name, birthDate }: PatientIdentity): string | null {
  const normalized = name.toUpperCase()
  if (id && (name || isUniqueCode(id))) return JSON.stringify([id, normalized])
  return birthDate && (id || name) ? JSON.stringify([id, normalized, birthDate]) : null
}

/** Group studies by patient, in the order they were opened; unidentified studies go last. */
export function groupByPatient(studies: StudyInfo[]): PatientInfo[] {
  const birthDates = new Map<string, Set<string>>()
  for (const { identity } of studies) {
    const key = matchKey(identity)
    if (!key || !identity.birthDate) continue
    birthDates.set(key, (birthDates.get(key) ?? new Set()).add(identity.birthDate))
  }

  const patients = new Map<string, PatientInfo>()
  const unidentified: StudyInfo[] = []

  for (const study of studies) {
    if (!namesPatient(study)) {
      unidentified.push(study)
      continue
    }
    const { birthDate } = study.identity
    let key = matchKey(study.identity)
    // Different birth dates mean different people, such as placeholder IDs and
    // names. A study without one could then be either's, so it stands by itself.
    if (key && (birthDates.get(key)?.size ?? 0) > 1) key = birthDate ? `${key}:${birthDate}` : null
    key ??= `study:${study.studyUID}`

    const patient = patients.get(key)
    if (patient) patient.studies.push(study)
    else {
      patients.set(key, {
        key,
        name: study.patient,
        id: study.identity.id,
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

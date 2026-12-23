import { describe, expect, test } from 'vitest'
import type { RegisteredInstance } from '@/lib/cornerstone/loadDicom'
import type { DicomTags } from '@/lib/dicom/parse'
import { formatBytes, groupByPatient, groupIntoStudies } from './studies'

function tags(overrides: Partial<DicomTags> = {}): DicomTags {
  return {
    studyUID: 'study-1',
    seriesUID: 'series-1',
    sopUID: '',
    sopClassUID: '',
    modality: 'CT',
    studyDescription: 'Chest',
    seriesDescription: 'Axial',
    studyDate: '20240131',
    patientName: 'Doe Jane',
    patientId: 'PID-1',
    patientSex: 'F',
    seriesNumber: 1,
    instanceNumber: null,
    rows: 512,
    columns: 512,
    numberOfFrames: 1,
    imageOrientation: null,
    imagePosition: null,
    patientOrientation: null,
    accession: 'ACC1',
    burnedInAnnotation: '',
    format: 'dicom',
    summary: {},
    ...overrides,
  }
}

function instance(id: string, overrides: Partial<DicomTags> = {}, bytes = 100): RegisteredInstance {
  return { imageIds: [id], bytes, tags: tags(overrides) }
}

describe('groupIntoStudies', () => {
  test('groups instances into studies and series', () => {
    const studies = groupIntoStudies([
      instance('a', { seriesUID: 's1' }),
      instance('b', { seriesUID: 's2', seriesNumber: 2 }),
      instance('c', { studyUID: 'study-2', seriesUID: 's3' }),
      instance('d', { seriesUID: 's1' }),
    ])
    expect(studies).toHaveLength(2)
    const [first, second] = studies
    expect(first.series.map((s) => [s.seriesUID, s.imageIds])).toEqual([
      ['s1', ['a', 'd']],
      ['s2', ['b']],
    ])
    expect(second.series.map((s) => s.seriesUID)).toEqual(['s3'])
  })

  test('summarises the study for the studies table', () => {
    const [study] = groupIntoStudies([instance('a', {}, 1000), instance('b', {}, 500)])
    expect(study).toMatchObject({
      studyUID: 'study-1',
      description: 'Chest',
      patient: 'Doe Jane',
      date: '2024-01-31',
      modality: 'CT',
      accession: 'ACC1',
      imageCount: 2,
      bytes: 1500,
    })
  })

  test('orders series by series number', () => {
    const [study] = groupIntoStudies([
      instance('a', { seriesUID: 's3', seriesNumber: 3 }),
      instance('b', { seriesUID: 's1', seriesNumber: 1 }),
      instance('c', { seriesUID: 's2', seriesNumber: 2 }),
    ])
    expect(study.series.map((s) => s.seriesNumber)).toEqual([1, 2, 3])
  })

  test('orders slices by position along the slice normal', () => {
    const axial = [1, 0, 0, 0, 1, 0]
    const [study] = groupIntoStudies([
      instance('z20', { instanceNumber: 1, imageOrientation: axial, imagePosition: [0, 0, 20] }),
      instance('z0', { instanceNumber: 2, imageOrientation: axial, imagePosition: [0, 0, 0] }),
      instance('z10', { instanceNumber: 3, imageOrientation: axial, imagePosition: [0, 0, 10] }),
    ])
    expect(study.series[0].imageIds).toEqual(['z20', 'z10', 'z0'])
  })

  test('multi-frame instances contribute every frame, in order', () => {
    const multiFrame: RegisteredInstance = {
      imageIds: ['mf?frame=1', 'mf?frame=2', 'mf?frame=3'],
      bytes: 3000,
      tags: tags({ numberOfFrames: 3, instanceNumber: 2 }),
    }
    const [study] = groupIntoStudies([multiFrame, instance('single', { instanceNumber: 1 })])
    expect(study.series[0].imageIds).toEqual(['single', 'mf?frame=1', 'mf?frame=2', 'mf?frame=3'])
    expect(study.imageCount).toBe(4)
  })

  test('files without UIDs each become their own study', () => {
    const studies = groupIntoStudies([
      instance('a', { studyUID: '', seriesUID: '' }),
      instance('b', { studyUID: '', seriesUID: '' }),
    ])
    expect(studies).toHaveLength(2)
  })

  test('falls back to readable labels when tags are missing', () => {
    const [study] = groupIntoStudies([
      instance('a', { studyDescription: '', seriesDescription: '', patientName: '', modality: '', studyDate: '' }),
    ])
    expect(study).toMatchObject({ description: 'No study description', patient: 'Anonymous', modality: '—', date: '—' })
    expect(study.series[0]).toMatchObject({ description: 'Series', modality: '—' })
  })

  test('says so when the study has no description, rather than borrowing a series one', () => {
    const [study] = groupIntoStudies([instance('a', { studyDescription: '' })])
    expect(study.description).toBe('No study description')
  })
})

describe('groupByPatient', () => {
  /** Group one single-image study per set of tags; returns the study UIDs per patient. */
  const group = (...studies: Partial<DicomTags>[]) =>
    groupByPatient(
      groupIntoStudies(studies.map((t, i) => instance(`${i}`, { studyUID: `${i}`, ...t }))),
    )
  const born = (PatientBirthDate: string) => ({ summary: { PatientBirthDate } })
  const uids = (patients: ReturnType<typeof group>) =>
    patients.map((p) => p.studies.map((s) => s.studyUID))

  test('groups studies by patient, in the order they were opened', () => {
    const patients = group({}, { patientId: 'PID-2', patientName: 'Roe Richard' }, {})
    expect(uids(patients)).toEqual([['0', '2'], ['1']])
    expect(patients[0]).toMatchObject({ name: 'Doe Jane', id: 'PID-1', identified: true })
  })

  test('orders studies newest first, undated ones last', () => {
    const patients = group({ studyDate: '' }, { studyDate: '20230101' }, { studyDate: '20250101' })
    expect(uids(patients)).toEqual([['2', '1', '0']])
  })

  test('ignores case and spacing in names', () => {
    expect(group({}, { patientName: 'DOE  JANE ' })).toHaveLength(1)
  })

  test('keeps patients apart when only the ID or only the name matches', () => {
    expect(group({}, { patientName: 'Roe Richard' })).toHaveLength(2)
    expect(group({}, { patientId: 'PID-2' })).toHaveLength(2)
  })

  test('without an ID, matches on name and birth date but not on name alone', () => {
    const noId = (birthDate: string) => ({ patientId: '', ...born(birthDate) })
    expect(group(noId('19800101'), noId('19800101'))).toHaveLength(1)
    expect(group(noId('19800101'), noId('19900101'))).toHaveLength(2)
    expect(group({ patientId: '' }, { patientId: '' })).toHaveLength(2)
  })

  test('without a name, matches on an ordinary ID only if the birth date matches too', () => {
    const nameless = { patientId: '1', patientName: '' }
    expect(group(nameless, nameless)).toHaveLength(2)
    const dated = { ...nameless, ...born('19800101') }
    expect(group(dated, dated)).toHaveLength(1)
  })

  test.each(['a024f8a6f8d3cd6535770dbe5e638a02', '3F2504E0-4F89-41D3-9A0C-0305E82C3301'])(
    'without a name, matches on the unique code %s, unless the birth dates differ',
    (patientId) => {
      const coded = { patientId, patientName: '' }
      expect(group(coded, coded)).toHaveLength(1)
      expect(group(coded, { ...coded, ...born('19800101') })).toHaveLength(1)
      expect(group({ ...coded, ...born('19500101') }, { ...coded, ...born('19800101') })).toHaveLength(2)
    },
  )

  test.each([
    '0',
    'ANONYMOUS',
    'sub-0001',
    'PATIENT-00000001',
    '12345678',
    '0000000000000001',
  ])(
    'without a name, does not match on the ID %s alone',
    (patientId) => {
      const coded = { patientId, patientName: '' }
      expect(group(coded, coded)).toHaveLength(2)
    },
  )

  test('keeps patients apart when their birth dates differ, in any order', () => {
    const [a, b, unknown] = [born('19500101'), born('20100101'), {}]
    expect(uids(group(a, b, a))).toEqual([['0', '2'], ['1']])
    // Without a birth date the study could be either patient's.
    expect(group(a, b, unknown)).toHaveLength(3)
    expect(group(unknown, a, b)).toHaveLength(3)
  })

  test('a missing birth date does not split a patient', () => {
    expect(group({}, born('19800101'), born('19800101'))).toHaveLength(1)
  })

  test('identifies the patient even if the first file lacks patient tags', () => {
    const untagged = { patientId: '', patientName: '' }
    const [patient, ...others] = groupByPatient(
      groupIntoStudies([
        instance('capture', { studyUID: 'a', seriesUID: 'x', ...untagged }),
        instance('slice', { studyUID: 'a' }),
        instance('other', { studyUID: 'b' }),
      ]),
    )
    expect(others).toEqual([])
    expect(patient).toMatchObject({ name: 'Doe Jane', id: 'PID-1' })
    expect(patient.studies).toHaveLength(2)
  })

  test('collects studies without patient details last', () => {
    const nobody = { patientId: '', patientName: '' }
    const patients = group(nobody, {}, nobody)
    expect(uids(patients)).toEqual([['1'], ['0', '2']])
    expect(patients.map((p) => p.identified)).toEqual([true, false])
  })
})

describe('formatBytes', () => {
  test.each([
    [512, '512 B'],
    [2048, '2 KB'],
    [5 * 1024 * 1024, '5 MB'],
    [1.5 * 1024 * 1024 * 1024, '1.5 GB'],
  ])('%i → %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected)
  })
})

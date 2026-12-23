import { useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import {
  Plus,
  Trash2,
  ChevronRight,
  ArrowRight,
  Loader2,
  FolderOpen,
  VenetianMask,
  ListX,
  Ellipsis,
  Info,
  FilePen,
  Download,
  User,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, type Confirmation } from '@/components/ConfirmDialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { AnonymizeDialog } from '@/components/AnonymizeDialog'
import { ProgressBar } from '@/components/ProgressBar'
import { SeriesThumbnail } from '@/components/SeriesThumbnail'
import { StudyDetailsDialog } from '@/components/StudyDetailsDialog'
import { EditTagsDialog } from '@/components/EditTagsDialog'
import { COPY_LABELS, copyKindOfStudy, exportName, studyFiles } from '@/lib/cornerstone/studyFiles'
import {
  type CopyKind,
  downloadSink,
  isAbortError,
  pickFileSink,
  writeFilesZip,
} from '@/lib/exportZip'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import {
  NO_STUDY_DESCRIPTION,
  formatBytes,
  groupByPatient,
  type PatientInfo,
  type SeriesRef,
  type StudyInfo,
  type SeriesInfo,
} from '@/lib/cornerstone/studies'
import type { IndexingProgress } from '@/lib/cornerstone/loadDicom'

interface StudiesProps {
  studies: StudyInfo[]
  indexing: IndexingProgress | null
  /** Open these studies in the viewer, starting on one of their series. */
  onOpen: (studies: StudyInfo[], initialSeries: SeriesRef) => void
  onAddFiles: (files: File[]) => void
  /** Remove series from the session; `name` is what the user removed: a series, study or patient. */
  onRemoveSeries: (series: SeriesInfo[], name: string) => void
  onClearSession: () => void
}

const toFiles = (list: FileList | null): File[] => (list ? Array.from(list) : [])

const isCopy = (study: StudyInfo) => !!copyKindOfStudy(study)

const FILES_KEPT = 'Your files are not changed, and you can open them again.'
const COPIES_LOST =
  'Copies made in Kontrast exist only here, so download any you want to keep first.'

const COLS =
  'grid-cols-[72px_minmax(0,1fr)_110px_72px_84px_84px_128px]'

export function Studies({
  studies,
  indexing,
  onOpen,
  onAddFiles,
  onRemoveSeries,
  onClearSession,
}: StudiesProps) {
  const patients = useMemo(() => groupByPatient(studies), [studies])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [anonymizing, setAnonymizing] = useState<StudyInfo[] | null>(null)
  const [describing, setDescribing] = useState<StudyInfo | null>(null)
  const [editing, setEditing] = useState<StudyInfo[] | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  // Clearing throws away everything indexed so far, so ask first when there is something to lose.
  const requestClear = () => {
    if (studies.length === 0 && !indexing) return onClearSession()
    setConfirmation({
      title: 'Clear all studies?',
      description: `${
        studies.length === 0
          ? 'Indexing stops and nothing is kept.'
          : `${studies.length === 1 ? 'The study' : `All ${studies.length} studies`} will be removed from Kontrast.`
      } ${FILES_KEPT}${studies.some(isCopy) ? ` ${COPIES_LOST}` : ''}`,
      confirmLabel: 'Clear all',
      onConfirm: onClearSession,
    })
  }

  /** Save a copy Kontrast made (anonymised or edited) as a zip again. */
  async function downloadStudy(study: StudyInfo) {
    const fileName = exportName(copyKindOfStudy(study) ?? 'kontrast', [study])
    let sink
    try {
      // The save picker needs the click's user activation, so ask first.
      sink = (await pickFileSink(fileName)) ?? downloadSink(fileName)
    } catch (err) {
      if (!isAbortError(err)) toast.error('Could not open the file for saving.')
      return
    }
    const id = toast.loading('Saving the zip…')
    try {
      const { written } = await writeFilesZip([studyFiles(study)], sink)
      toast.success(`Saved ${written.toLocaleString()} file${written === 1 ? '' : 's'}.`, { id })
    } catch (err) {
      console.error(err)
      toast.error('Could not save the zip.', {
        id,
        description: err instanceof Error ? err.message : undefined,
      })
    }
  }

  const requestRemoveSeries = (study: StudyInfo, series: SeriesInfo) =>
    setConfirmation({
      title: 'Remove this series?',
      description: `${
        isCopy(study)
          ? `“${series.description}” is part of a copy made in Kontrast and exists only here. Download the study first if you want to keep it.`
          : `“${series.description}” will be removed from Kontrast. ${FILES_KEPT}`
      }${study.series.length === 1 ? ' It is the only series in its study, so the study goes too.' : ''}`,
      confirmLabel: 'Remove',
      onConfirm: () => onRemoveSeries([series], series.description),
    })

  const requestRemoveStudy = (study: StudyInfo) =>
    setConfirmation({
      title: 'Remove this study?',
      description: isCopy(study)
        ? `“${study.description}” is a copy made in Kontrast and exists only here. Download it first if you want to keep it.`
        : `“${study.description}” will be removed from Kontrast. ${FILES_KEPT}`,
      confirmLabel: 'Remove',
      onConfirm: () => onRemoveSeries(study.series, study.description),
    })

  const requestRemovePatient = (patient: PatientInfo) =>
    setConfirmation({
      title: 'Remove this patient?',
      description: `All ${patient.studies.length} studies of ${patient.name} will be removed from Kontrast. ${FILES_KEPT}${
        patient.studies.some(isCopy) ? ` ${COPIES_LOST}` : ''
      }`,
      confirmLabel: 'Remove',
      onConfirm: () => onRemoveSeries(patient.studies.flatMap((s) => s.series), patient.name),
    })

  const fileInput = useRef<HTMLInputElement>(null)
  const folderInput = useRef<HTMLInputElement>(null)

  /** Open studies together, starting on the first series of the first one. */
  const openStudies = (opened: StudyInfo[]) => {
    const [{ studyUID, series }] = opened
    onOpen(opened, { studyUID, seriesUID: series[0].seriesUID })
  }

  const toggle = (uid: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(uid)) next.delete(uid)
      else next.add(uid)
      return next
    })

  const pct =
    indexing && indexing.total > 0
      ? Math.round((indexing.done / indexing.total) * 100)
      : 0

  return (
    <div className="flex min-h-full flex-col bg-background text-foreground">
      {/* Header */}
      <SiteHeader section="Studies" home={{ onClick: requestClear }} />

      {/* Main */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 py-10 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[28px] font-semibold tracking-tight">Studies</h1>
            <p className="text-sm text-muted-foreground">
              Grouped by patient. Held in memory until you close this tab.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => folderInput.current?.click()} disabled={!!indexing}>
              <FolderOpen className="size-4" />
              Add folder
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileInput.current?.click()}
              disabled={!!indexing}
            >
              <Plus className="size-4" />
              Add files
            </Button>
            <Button variant="secondary" onClick={requestClear}>
              <Trash2 className="size-4" />
              Clear all
            </Button>
          </div>
        </div>

        {/* Indexing progress */}
        {indexing && (
          <div className="flex flex-col gap-3 rounded-xl border border-line-strong bg-card p-4">
            <div className="flex flex-wrap justify-between gap-3 text-[13px]">
              <span className="flex items-center gap-2">
                <Loader2 className="size-3.5 animate-spin" />
                {indexing.unpacking ? 'Unpacking zip archives' : 'Indexing DICOM headers'}
              </span>
              {indexing.total > 0 && (
                <span className="font-mono text-muted-foreground">
                  {indexing.done} / {indexing.total} files · {pct}%
                </span>
              )}
            </div>
            <ProgressBar value={pct} />
          </div>
        )}

        {/* One table per patient */}
        {patients.length > 0 ? (
          patients.map((patient) => (
            <section
              key={patient.key}
              aria-label={patient.name}
              className="overflow-hidden rounded-xl border border-line-strong"
            >
              <PatientHeader
                patient={patient}
                onOpenAll={() => openStudies(patient.studies)}
                onAnonymize={() => setAnonymizing(patient.studies)}
                onEditTags={() => setEditing(patient.studies)}
                onRemove={() => requestRemovePatient(patient)}
              />
              <div className="overflow-x-auto">
                <div className="min-w-[720px]">
                  <div
                    className={cn(
                      'grid items-center gap-3 border-b border-line px-3 py-2 text-xs text-muted-foreground',
                      COLS,
                    )}
                  >
                    <span>Modality</span>
                    <span>Description</span>
                    <span>Date</span>
                    <span>Series</span>
                    <span>Images</span>
                    <span>Size</span>
                    <span />
                  </div>
                  {patient.studies.map((study) => (
                    <StudyRow
                      key={study.studyUID}
                      study={study}
                      expanded={expanded.has(study.studyUID)}
                      onToggle={() => toggle(study.studyUID)}
                      onOpenStudy={() => openStudies([study])}
                      onOpenSeries={(seriesUID) =>
                        onOpen([study], { studyUID: study.studyUID, seriesUID })
                      }
                      onAnonymize={() => setAnonymizing([study])}
                      onShowDetails={() => setDescribing(study)}
                      onEditTags={() => setEditing([study])}
                      copyKind={copyKindOfStudy(study)}
                      onDownload={isCopy(study) ? () => downloadStudy(study) : undefined}
                      onRemove={() => requestRemoveStudy(study)}
                      onRemoveSeries={(series) => requestRemoveSeries(study, series)}
                    />
                  ))}
                </div>
              </div>
            </section>
          ))
        ) : (
          !indexing && (
            <div className="rounded-xl border border-dashed border-line-strong px-6 py-16 text-center text-sm text-muted-foreground">
              No studies loaded. Use “Add folder” or “Add files” to open DICOM or NIfTI data.
            </div>
          )
        )}
      </main>

      <SiteFooter newTab />

      <AnonymizeDialog
        studies={anonymizing}
        onClose={() => setAnonymizing(null)}
        onOpenFiles={onAddFiles}
      />
      <StudyDetailsDialog study={describing} onClose={() => setDescribing(null)} />
      <EditTagsDialog
        studies={editing}
        onClose={() => setEditing(null)}
        onOpenFiles={onAddFiles}
      />

      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />

      {/* Hidden inputs — fully local, no upload */}
      <input
        ref={fileInput}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          onAddFiles(toFiles(e.target.files))
          e.target.value = ''
        }}
      />
      <input
        ref={folderInput}
        type="file"
        multiple
        className="hidden"
        // @ts-expect-error non-standard but widely supported folder picker
        webkitdirectory=""
        directory=""
        onChange={(e) => {
          onAddFiles(toFiles(e.target.files))
          e.target.value = ''
        }}
      />
    </div>
  )
}

/** An overflow menu; its items open dialogs. */
function ActionsMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    // Not modal, so the dialogs these items open get focus cleanly.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="flex size-8 items-center justify-center rounded-md border border-line-strong text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground data-[state=open]:bg-secondary data-[state=open]:text-foreground"
        >
          <Ellipsis className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function PatientHeader({
  patient,
  onOpenAll,
  onAnonymize,
  onEditTags,
  onRemove,
}: {
  patient: PatientInfo
  onOpenAll: () => void
  onAnonymize: () => void
  onEditTags: () => void
  onRemove: () => void
}) {
  const count = patient.studies.length
  return (
    <div className="flex min-h-13 items-center justify-between gap-3 border-b border-line-strong bg-card px-3 py-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <User className="size-4 flex-none text-muted-foreground" />
        <h2
          className={cn(
            'truncate text-sm font-semibold',
            !patient.identified && 'text-muted-foreground',
          )}
        >
          {patient.name}
        </h2>
        {/* Anonymised copies use the same pseudonym for both. */}
        {patient.id && patient.id !== patient.name && (
          <span className="truncate font-mono text-xs text-muted-foreground">{patient.id}</span>
        )}
        <span className="flex-none text-xs text-muted-foreground">
          {count} {count === 1 ? 'study' : 'studies'}
        </span>
      </div>
      {/* A single study has its own buttons, and studies without patient details may
          belong to different people. */}
      {patient.identified && count > 1 && (
        <div className="flex flex-none items-center gap-2">
          <ActionsMenu label={`Actions for all studies of ${patient.name}`}>
            <DropdownMenuItem onSelect={onAnonymize}>
              <VenetianMask />
              Anonymise all studies…
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onEditTags}>
              <FilePen />
              Edit tags in all studies…
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onRemove}>
              <ListX />
              Remove all studies from session
            </DropdownMenuItem>
          </ActionsMenu>
          {/* Small screens have no series list to switch studies with. */}
          <button
            type="button"
            onClick={onOpenAll}
            aria-label={`Open all studies of ${patient.name}`}
            className="hidden h-8 items-center gap-1.5 rounded-md border border-line-strong bg-secondary px-3 text-[13px] font-medium transition-colors hover:brightness-110 md:flex"
          >
            Open all
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  )
}

function StudyRow({
  study,
  expanded,
  onToggle,
  onOpenStudy,
  onOpenSeries,
  onAnonymize,
  onShowDetails,
  onEditTags,
  copyKind,
  onDownload,
  onRemove,
  onRemoveSeries,
}: {
  study: StudyInfo
  copyKind: CopyKind | undefined
  expanded: boolean
  onToggle: () => void
  onOpenStudy: () => void
  onOpenSeries: (seriesUID: string) => void
  onAnonymize: () => void
  onShowDetails: () => void
  onEditTags: () => void
  /** Only for copies Kontrast made, which exist nowhere else. */
  onDownload?: () => void
  onRemove: () => void
  onRemoveSeries: (series: SeriesInfo) => void
}) {
  return (
    <div className="border-b border-line last:border-b-0">
      <div className={cn('grid items-center gap-3 px-3 py-3 text-sm', COLS)}>
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-1.5 justify-self-start rounded-md border border-line-strong px-2 py-0.5 font-mono text-xs font-medium"
        >
          <ChevronRight
            className={cn('size-3 transition-transform', expanded && 'rotate-90')}
          />
          {study.modality}
        </button>
        <div className="flex min-w-0 items-center gap-2 pr-3">
          <button
            type="button"
            onClick={onShowDetails}
            title="Show study details"
            className={cn(
              'truncate text-left underline-offset-4 hover:underline',
              study.description === NO_STUDY_DESCRIPTION ? 'text-muted-foreground' : 'font-medium',
            )}
          >
            {study.description}
          </button>
          {copyKind && (
            <span className="flex-none rounded-md border border-line-strong px-1.5 py-px text-[11px] text-muted-foreground">
              {COPY_LABELS[copyKind]}
            </span>
          )}
        </div>
        <span className="font-mono text-[13px] text-muted-foreground">
          {study.date}
        </span>
        <span className="font-mono text-[13px]">{study.series.length}</span>
        <span className="font-mono text-[13px]">
          {study.imageCount.toLocaleString()}
        </span>
        <span className="font-mono text-[13px] text-muted-foreground">
          {formatBytes(study.bytes)}
        </span>
        <div className="flex items-center gap-2 justify-self-end">
          <ActionsMenu label="Study actions">
            <DropdownMenuItem onSelect={onShowDetails}>
              <Info />
              Details
            </DropdownMenuItem>
            {/* Anonymise and edit rewrite DICOM headers; NIfTI is view-only. */}
            {study.format !== 'nifti' && (
              <>
                <DropdownMenuItem onSelect={onAnonymize}>
                  <VenetianMask />
                  Anonymise…
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onEditTags}>
                  <FilePen />
                  Edit tags…
                </DropdownMenuItem>
              </>
            )}
            {onDownload && (
              <DropdownMenuItem onSelect={onDownload}>
                <Download />
                Download zip
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onRemove}>
              <ListX />
              Remove from session
            </DropdownMenuItem>
          </ActionsMenu>
          <button
            type="button"
            onClick={onOpenStudy}
            className="flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-secondary px-3 text-[13px] font-medium transition-colors hover:brightness-110"
          >
            Open
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="grid gap-2.5 bg-card px-3 pb-4 pl-[84px] pt-1 sm:grid-cols-2 lg:grid-cols-4">
          {study.series.map((series) => (
            <SeriesCard
              key={series.seriesUID}
              series={series}
              onOpen={() => onOpenSeries(series.seriesUID)}
              onRemove={() => onRemoveSeries(series)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function SeriesCard({
  series,
  onOpen,
  onRemove,
}: {
  series: SeriesInfo
  onOpen: () => void
  onRemove: () => void
}) {
  return (
    <div className="flex items-center rounded-[10px] border border-line-strong bg-background transition-colors hover:border-ring">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] p-2 text-left"
      >
        <SeriesThumbnail imageIds={series.imageIds} className="size-13" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[13px] font-medium">
            {series.description}
          </span>
          <span className="font-mono text-xs text-muted-foreground">
            {series.modality} · {series.imageIds.length} img
          </span>
        </div>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove series ${series.description}`}
        title="Remove from session"
        className="mr-2 flex size-8 flex-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Search, User } from 'lucide-react'
import { SeriesThumbnail } from '@/components/SeriesThumbnail'
import { cn } from '@/lib/utils'
import { COPY_LABELS, copyKindOfStudy } from '@/lib/cornerstone/studyFiles'
import {
  namesPatient,
  type SeriesInfo,
  type SeriesRef,
  type StudyInfo,
} from '@/lib/cornerstone/studies'

interface SeriesRailProps {
  studies: StudyInfo[]
  active: SeriesRef
  onSelect: (series: SeriesRef) => void
}

export function SeriesRail({ studies, active, onSelect }: SeriesRailProps) {
  const [filter, setFilter] = useState('')

  // Studies opened together always belong to the same patient.
  const { patient, identity } = studies[0]
  const filterLabel = studies.length > 1 ? 'Filter studies and series' : 'Filter series'

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return studies
    const matches = (...values: (string | number | null)[]) =>
      values.join(' ').toLowerCase().includes(q)
    return studies
      .map((study) =>
        // A matching study keeps all its series. With one study open, that would filter nothing.
        studies.length > 1 && matches(study.description, study.date)
          ? study
          : {
              ...study,
              series: study.series.filter((s) => matches(s.description, s.modality, s.seriesNumber)),
            },
      )
      .filter((study) => study.series.length > 0)
  }, [studies, filter])

  return (
    <aside
      aria-label="Series"
      className="hidden w-[248px] flex-none flex-col border-r border-line md:flex"
    >
      <div className="border-b border-line p-3">
        <label className="flex h-[34px] items-center gap-2 rounded-lg border border-line-strong px-2.5 text-muted-foreground">
          <Search className="size-3.5" />
          <input
            type="text"
            placeholder={filterLabel}
            aria-label={filterLabel}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>
      {namesPatient(studies[0]) && (
        <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5">
          <User className="size-4 flex-none text-muted-foreground" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="truncate text-sm font-semibold" title={patient}>
              {patient}
            </h2>
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              {[
                identity.id !== patient && identity.id,
                `${studies.length} ${studies.length === 1 ? 'study' : 'studies'}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        </div>
      )}
      <div className="flex justify-between px-3 pb-1.5 pt-3 text-xs text-muted-foreground">
        <span>Series</span>
        <span className="font-mono">{studies.reduce((n, s) => n + s.series.length, 0)}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2">
        {visible.map((study) => {
          const buttons = study.series.map((s) => (
            <SeriesButton
              key={s.seriesUID}
              series={s}
              active={study.studyUID === active.studyUID && s.seriesUID === active.seriesUID}
              onSelect={() => onSelect({ studyUID: study.studyUID, seriesUID: s.seriesUID })}
            />
          ))
          // The top bar already names a single study.
          if (studies.length === 1) return buttons
          const copyKind = copyKindOfStudy(study)
          return (
            <section
              key={study.studyUID}
              aria-label={`${study.description}, ${study.date}`}
              className="flex flex-col gap-1"
            >
              <div className="sticky top-0 z-10 flex flex-col gap-0.5 bg-background px-2 py-2">
                <h3 className="truncate text-xs font-medium" title={study.description}>
                  {study.description}
                </h3>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {study.date}
                  {copyKind && ` · ${COPY_LABELS[copyKind]}`}
                </span>
              </div>
              {buttons}
            </section>
          )
        })}
        {visible.length === 0 && (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">
            {studies.length > 1 ? 'No studies or series' : 'No series'} match “{filter}”.
          </p>
        )}
      </div>
    </aside>
  )
}

function SeriesButton({
  series,
  active,
  onSelect,
}: {
  series: SeriesInfo
  active: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-current={active ? 'true' : undefined}
      onClick={onSelect}
      className={cn(
        'flex items-center gap-2.5 rounded-[10px] border p-2 text-left transition-colors',
        active
          ? 'border-line-strong bg-elevated'
          : 'border-transparent hover:bg-elevated/60',
      )}
    >
      <SeriesThumbnail imageIds={series.imageIds} className="size-14" />
      <div className="flex min-w-0 flex-col gap-1">
        <span className="truncate text-[13px] font-medium">{series.description}</span>
        <span className="font-mono text-xs text-muted-foreground">
          {series.seriesNumber != null && `#${series.seriesNumber} · `}
          {series.modality} · {series.imageIds.length} img
        </span>
      </div>
    </button>
  )
}

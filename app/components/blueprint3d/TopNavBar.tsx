'use client'

import { useState } from 'react'
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Ruler,
  Camera,
  Download,
  Layers,
  X,
  ArrowDownToLine,
  Compass,
  Plus,
  Crosshair
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { useIsMobile } from '@/hooks/use-media-query'
import type { ViewMode } from '@/types/view-mode'
import { CameraPanel } from './CameraPanel'
import type { Vec3 } from './perspectives'

interface TopNavBarProps {
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  /** When false, hide the view toggle (e.g. projects tab) */
  showViewToggle?: boolean
  onZoomIn?: () => void
  onZoomOut?: () => void
  onFitView?: () => void
  /** 3D measure mode — click two points for a length */
  measureActive?: boolean
  onMeasureToggle?: () => void
  /** Copy chrome-free viewport screenshot (header/footer) to clipboard */
  onCopyScreenshot?: () => void
  /** Download the same framed screenshot (header/footer) as a PNG file */
  onDownloadScreenshot?: () => void
  /** Blueprint: green landscaping / movable footprints */
  landscapingVisible?: boolean
  onLandscapingVisibleChange?: (visible: boolean) => void
  /** 3D: show/hide tree meshes */
  treesVisible?: boolean
  onTreesVisibleChange?: (visible: boolean) => void
  /** 3D: show/hide door leaves (windows stay) */
  doorsVisible?: boolean
  onDoorsVisibleChange?: (visible: boolean) => void
  strengthEquipmentVisible?: boolean
  onStrengthEquipmentVisibleChange?: (visible: boolean) => void
  cardioEquipmentVisible?: boolean
  onCardioEquipmentVisibleChange?: (visible: boolean) => void
  vehiclesVisible?: boolean
  onVehiclesVisibleChange?: (visible: boolean) => void
  turfFramingVisible?: boolean
  onTurfFramingVisibleChange?: (visible: boolean) => void
  turfCeilingVisible?: boolean
  onTurfCeilingVisibleChange?: (visible: boolean) => void
  /** 3D: walls at 10% height (cabinets stay full) */
  shortWalls?: boolean
  onShortWallsChange?: (on: boolean) => void
  /** 3D: named areas for layer toggles */
  areaNames?: string[]
  /** Area names currently hidden (unchecked) */
  hiddenAreas?: string[]
  onHiddenAreasChange?: (hidden: string[]) => void
  /** 3D: saved camera perspectives (Compass panel). Omit `onPerspectiveGo` to hide the button. */
  perspectives?: { id: string; label: string }[]
  onPerspectiveGo?: (id: string) => void
  onPerspectiveSave?: (label: string) => void
  onPerspectiveDelete?: (id: string) => void
  /** 3D: read / set the exact camera pose (Camera panel). Omit either to hide the button. */
  onCameraGet?: () => { position: Vec3; target: Vec3 } | null
  onCameraSet?: (position: Vec3, target: Vec3) => void
}

const VIEW_OPTIONS: { mode: ViewMode; label: string }[] = [
  { mode: '2d', label: '2D' },
  { mode: 'blueprint', label: 'Blueprint' },
  { mode: '3d', label: '3D' }
]

/** Minimal chrome: 2D / Blueprint / 3D (+ 3D zoom) pinned top-right. */
export function TopNavBar({
  viewMode,
  onViewModeChange,
  showViewToggle = true,
  onZoomIn,
  onZoomOut,
  onFitView,
  measureActive = false,
  onMeasureToggle,
  onCopyScreenshot,
  onDownloadScreenshot,
  landscapingVisible = true,
  onLandscapingVisibleChange,
  treesVisible = true,
  onTreesVisibleChange,
  doorsVisible = true,
  onDoorsVisibleChange,
  strengthEquipmentVisible = true,
  onStrengthEquipmentVisibleChange,
  cardioEquipmentVisible = true,
  onCardioEquipmentVisibleChange,
  vehiclesVisible = true,
  onVehiclesVisibleChange,
  turfFramingVisible = true,
  onTurfFramingVisibleChange,
  turfCeilingVisible = true,
  onTurfCeilingVisibleChange,
  shortWalls = false,
  onShortWallsChange,
  areaNames = [],
  hiddenAreas = [],
  onHiddenAreasChange,
  perspectives = [],
  onPerspectiveGo,
  onPerspectiveSave,
  onPerspectiveDelete,
  onCameraGet,
  onCameraSet
}: TopNavBarProps) {
  const isMobile = useIsMobile()
  /** Collapse the Trees/Areas layer card without leaving 3D. */
  const [layersOpen, setLayersOpen] = useState(true)
  /** Compass panel: closed until the toolbar compass is clicked. */
  const [perspectivesOpen, setPerspectivesOpen] = useState(false)
  /** Name typed for a new perspective; null while the save row is closed. */
  const [perspectiveName, setPerspectiveName] = useState<string | null>(null)
  /** Camera panel: closed until the toolbar crosshair is clicked. */
  const [cameraOpen, setCameraOpen] = useState(false)

  if (!showViewToggle) return null

  const showZoom = !!(onZoomIn || onZoomOut || onFitView)
  const showMeasure = !!onMeasureToggle
  const measureHint =
    viewMode === '3d'
      ? 'Measure — click two points'
      : 'Measure — click an item (Shift-click to add more)'
  const showShortWallsToggle = viewMode === '3d' && typeof onShortWallsChange === 'function'
  const showPerspectives = viewMode === '3d' && typeof onPerspectiveGo === 'function'
  const showCamera =
    viewMode === '3d' && typeof onCameraGet === 'function' && typeof onCameraSet === 'function'
  const showScreenshot = !!onCopyScreenshot
  const showBlueprintPanel =
    viewMode === 'blueprint' && typeof onLandscapingVisibleChange === 'function'
  const show3dPanel =
    viewMode === '3d' &&
    (typeof onTreesVisibleChange === 'function' ||
      typeof onDoorsVisibleChange === 'function' ||
      typeof onStrengthEquipmentVisibleChange === 'function' ||
      typeof onCardioEquipmentVisibleChange === 'function' ||
      typeof onVehiclesVisibleChange === 'function' ||
      typeof onTurfFramingVisibleChange === 'function' ||
      typeof onTurfCeilingVisibleChange === 'function' ||
      typeof onHiddenAreasChange === 'function')
  const hiddenSet = new Set(hiddenAreas)
  const sortedAreas = [...areaNames].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  )
  const hiddenCount = hiddenAreas.length

  return (
    // h-0 so a tall Layers card cannot vertically-center the toolbar off-screen
    <div className="pointer-events-none relative h-0">
      <div className="pointer-events-auto absolute right-3 top-3 z-[100] flex flex-col items-end gap-2 md:right-4">
        <div
          className={cn(
            'flex items-center rounded-full border border-border/50 bg-background/80 shadow-sm backdrop-blur-sm',
            isMobile ? 'gap-1 px-2 py-1.5' : 'gap-1.5 px-2.5 py-1.5'
          )}
        >
          {showCamera && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(
                      isMobile ? 'h-7 w-7' : 'h-8 w-8',
                      cameraOpen && 'bg-background text-foreground shadow-sm'
                    )}
                    onClick={() => setCameraOpen((open) => !open)}
                    aria-pressed={cameraOpen}
                    aria-label="Camera"
                  >
                    <Crosshair className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  Camera — move to any X / Y / Z and direction
                </TooltipContent>
              </Tooltip>
              <div className="mx-0.5 h-5 w-px bg-border/60" aria-hidden />
            </>
          )}
          {showZoom && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(isMobile ? 'h-7 w-7' : 'h-8 w-8')}
                    onClick={onZoomOut}
                    aria-label="Zoom out"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Zoom out</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(isMobile ? 'h-7 w-7' : 'h-8 w-8')}
                    onClick={onZoomIn}
                    aria-label="Zoom in"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Zoom in</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(isMobile ? 'h-7 w-7' : 'h-8 w-8')}
                    onClick={onFitView}
                    aria-label="Fit plan"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Fit plan</TooltipContent>
              </Tooltip>
              <div className="mx-0.5 h-5 w-px bg-border/60" aria-hidden />
            </>
          )}
          <div
            role="group"
            aria-label="View mode"
            className={cn(
              'flex items-center rounded-full bg-muted/60 p-0.5',
              isMobile ? 'gap-0' : 'gap-0.5'
            )}
          >
            {VIEW_OPTIONS.map(({ mode, label }) => {
              const active = viewMode === mode
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onViewModeChange(mode)}
                  aria-pressed={active}
                  className={cn(
                    'rounded-full font-medium transition-colors',
                    isMobile ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-sm',
                    active
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {label}
                </button>
              )
            })}
            {showMeasure && (
              <>
                <div className="mx-0.5 h-4 w-px bg-border/60" aria-hidden />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={onMeasureToggle}
                      aria-pressed={measureActive}
                      aria-label="Measure"
                      title={measureHint}
                      className={cn(
                        'rounded-full flex items-center justify-center transition-colors',
                        isMobile ? 'h-7 w-7' : 'h-8 w-8',
                        measureActive
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Ruler className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {measureActive ? 'Exit measure' : measureHint}
                  </TooltipContent>
                </Tooltip>
              </>
            )}
            {showPerspectives && (
              <>
                <div className="mx-0.5 h-4 w-px bg-border/60" aria-hidden />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => setPerspectivesOpen((open) => !open)}
                      aria-pressed={perspectivesOpen}
                      aria-label="Perspectives"
                      className={cn(
                        'rounded-full flex items-center justify-center transition-colors',
                        isMobile ? 'h-7 w-7' : 'h-8 w-8',
                        perspectivesOpen
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Compass className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    Perspectives — jump to a saved camera view
                  </TooltipContent>
                </Tooltip>
              </>
            )}
            {showShortWallsToggle && (
              <>
                <div className="mx-0.5 h-4 w-px bg-border/60" aria-hidden />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onShortWallsChange?.(!shortWalls)}
                      aria-pressed={shortWalls}
                      aria-label="Short walls"
                      title="Short walls — walls & doors at 10% height; cabinets stay full"
                      className={cn(
                        'rounded-full flex items-center justify-center gap-0.5 transition-colors',
                        isMobile ? 'h-7 px-1.5' : 'h-8 px-2',
                        shortWalls
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <ArrowDownToLine className="h-4 w-4" />
                      <span className={cn('font-medium', isMobile ? 'text-[10px]' : 'text-xs')}>
                        10%
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {shortWalls
                      ? 'Short walls on — click for full height'
                      : 'Short walls — see into rooms; cabinets stay full'}
                  </TooltipContent>
                </Tooltip>
              </>
            )}
            {showScreenshot && (
              <>
                <div className="mx-0.5 h-4 w-px bg-border/60" aria-hidden />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={onCopyScreenshot}
                      aria-label="Copy screenshot"
                      title="Copy screenshot — no toolbar chrome"
                      className={cn(
                        'rounded-full flex items-center justify-center transition-colors',
                        isMobile ? 'h-7 w-7' : 'h-8 w-8',
                        'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    Copy screenshot (clean view + header/footer)
                  </TooltipContent>
                </Tooltip>
                {onDownloadScreenshot && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={onDownloadScreenshot}
                        aria-label="Download image"
                        title="Download image — PNG with header and footer"
                        className={cn(
                          'rounded-full flex items-center justify-center transition-colors',
                          isMobile ? 'h-7 w-7' : 'h-8 w-8',
                          'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      Download image (PNG with header/footer)
                    </TooltipContent>
                  </Tooltip>
                )}
              </>
            )}
          </div>
        </div>
        {showCamera && cameraOpen && (
          <CameraPanel
            getView={() => onCameraGet?.() ?? null}
            setView={(position, target) => onCameraSet?.(position, target)}
            onClose={() => setCameraOpen(false)}
          />
        )}
        {showPerspectives && perspectivesOpen && (
          <div
            className="max-h-[25vh] w-max min-w-[14rem] max-w-[18rem] overflow-y-auto rounded-lg border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur-sm"
            role="dialog"
            aria-label="Perspectives"
            title="Click a view to put the camera exactly there"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Perspectives
              </span>
              <button
                type="button"
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setPerspectivesOpen(false)}
                aria-label="Hide perspectives"
                title="Hide panel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <ul className="flex flex-col gap-0.5">
              {perspectives.map((p) => (
                <li key={p.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    className="flex-1 truncate rounded px-1.5 py-1 text-left text-xs font-medium text-foreground hover:bg-accent"
                    onClick={() => onPerspectiveGo?.(p.id)}
                    title={p.label}
                  >
                    {p.label}
                  </button>
                  {typeof onPerspectiveDelete === 'function' && (
                    <button
                      type="button"
                      className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => onPerspectiveDelete(p.id)}
                      aria-label={`Delete ${p.label}`}
                      title="Delete this perspective"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {typeof onPerspectiveSave === 'function' &&
              (perspectiveName === null ? (
                <button
                  type="button"
                  className="mt-1.5 flex w-full items-center gap-1.5 rounded border border-border px-2 py-1 text-xs font-medium text-foreground hover:bg-accent"
                  onClick={() => setPerspectiveName('')}
                  title="Save the camera exactly where it is now"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save current view
                </button>
              ) : (
                <form
                  className="mt-1.5 flex items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const name = perspectiveName.trim()
                    if (!name) return
                    onPerspectiveSave(name)
                    setPerspectiveName(null)
                  }}
                >
                  <input
                    autoFocus
                    value={perspectiveName}
                    onChange={(e) => setPerspectiveName(e.target.value)}
                    onKeyDown={(e) => {
                      // Typing here must not pan the camera (arrow keys).
                      e.stopPropagation()
                      if (e.key === 'Escape') setPerspectiveName(null)
                    }}
                    placeholder="Name"
                    aria-label="Perspective name"
                    className="h-7 min-w-0 flex-1 rounded border border-border bg-background px-1.5 text-xs text-foreground"
                  />
                  <button
                    type="submit"
                    disabled={!perspectiveName.trim()}
                    className="rounded border border-border px-2 py-1 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40"
                  >
                    Save
                  </button>
                </form>
              ))}
          </div>
        )}
        {showBlueprintPanel && (
          <div
            className="w-max rounded-lg border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur-sm"
            role="dialog"
            aria-label="Blueprint layers"
          >
            <label
              className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
              title="Green footprints: plants, rocks, planters, chairs, loungers"
            >
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-emerald-700"
                checked={landscapingVisible}
                onChange={(e) => onLandscapingVisibleChange?.(e.target.checked)}
              />
              Landscaping / movable
            </label>
          </div>
        )}
        {show3dPanel && !layersOpen && (
          <button
            type="button"
            className="flex items-center gap-1.5 rounded-lg border border-border bg-background/95 px-2.5 py-1.5 text-xs font-medium shadow-lg backdrop-blur-sm hover:bg-accent"
            onClick={() => setLayersOpen(true)}
            aria-label="Show layers"
            title="Show Trees & Areas"
          >
            <Layers className="h-3.5 w-3.5" />
            Layers
            {hiddenCount > 0 && (
              <span className="rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground">
                {hiddenCount} off
              </span>
            )}
          </button>
        )}
        {show3dPanel && layersOpen && (
          <div
            className="max-h-[25vh] w-max max-w-[14rem] overflow-y-auto rounded-lg border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur-sm"
            role="dialog"
            aria-label="3D layers"
            title="Turn areas off to declutter — floors, walls, and fixtures in that zone hide"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Layers
              </span>
              <button
                type="button"
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setLayersOpen(false)}
                aria-label="Hide layers"
                title="Hide panel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {typeof onTreesVisibleChange === 'function' && (
              <label
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                title="Pine, palm, cypress, and other trees"
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-zinc-800"
                  checked={treesVisible}
                  onChange={(e) => onTreesVisibleChange(e.target.checked)}
                />
                Trees
              </label>
            )}
            {typeof onDoorsVisibleChange === 'function' && (
              <label
                className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                title="Door leaves. Windows stay."
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-zinc-800"
                  checked={doorsVisible}
                  onChange={(e) => onDoorsVisibleChange(e.target.checked)}
                />
                Doors
              </label>
            )}
            {typeof onStrengthEquipmentVisibleChange === 'function' && (
              <label
                className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                title="Dumbbell rack, Flash F90 smith, and gym TV over the rack (north wall)"
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-zinc-800"
                  checked={strengthEquipmentVisible}
                  onChange={(e) => onStrengthEquipmentVisibleChange(e.target.checked)}
                />
                Smith, DB rack & gym TV
              </label>
            )}
            {typeof onCardioEquipmentVisibleChange === 'function' && (
              <label
                className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                title="Peloton tread and NordicTrack bike"
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-zinc-800"
                  checked={cardioEquipmentVisible}
                  onChange={(e) => onCardioEquipmentVisibleChange(e.target.checked)}
                />
                Peloton & NordicTrack
              </label>
            )}
            {typeof onVehiclesVisibleChange === 'function' && (
              <label
                className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                title="Escalade, F-150, and Jeep only. Hides the vehicles so the garage is clear."
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-zinc-800"
                  checked={vehiclesVisible}
                  onChange={(e) => onVehiclesVisibleChange(e.target.checked)}
                />
                Vehicles
              </label>
            )}
            {typeof onTurfFramingVisibleChange === 'function' && (
              <label
                className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                title="Batting cage framing: stud walls with wood sill plates, joists, Rockwool, pegboard, stair header. Lights stay."
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-zinc-800"
                  checked={turfFramingVisible}
                  onChange={(e) => onTurfFramingVisibleChange(e.target.checked)}
                />
                Turf Framing
              </label>
            )}
            {typeof onTurfCeilingVisibleChange === 'function' && (
              <label
                className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                title="Batting cage ceiling: joists, ceiling Rockwool, ceiling pegboard, and the 4 ft lights."
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-zinc-800"
                  checked={turfCeilingVisible}
                  onChange={(e) => onTurfCeilingVisibleChange(e.target.checked)}
                />
                Turf Ceiling
              </label>
            )}
            {typeof onHiddenAreasChange === 'function' && sortedAreas.length > 0 && (
              <div className="mt-2 border-t border-border/60 pt-2">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-foreground">
                    Areas
                  </span>
                  <span className="flex gap-1.5 text-[10px] font-bold">
                    <button
                      type="button"
                      className="text-foreground/70 hover:text-foreground"
                      onClick={() => onHiddenAreasChange([])}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      className="text-foreground/70 hover:text-foreground"
                      onClick={() => onHiddenAreasChange([...sortedAreas])}
                    >
                      None
                    </button>
                  </span>
                </div>
                <div className="flex flex-col gap-1 pr-0.5">
                  {sortedAreas.map((name) => {
                    const on = !hiddenSet.has(name)
                    return (
                      <label
                        key={name}
                        className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                      >
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 shrink-0 accent-zinc-800"
                          checked={on}
                          onChange={(e) => {
                            if (e.target.checked) {
                              onHiddenAreasChange(hiddenAreas.filter((n) => n !== name))
                            } else {
                              onHiddenAreasChange(
                                hiddenAreas.includes(name) ? hiddenAreas : [...hiddenAreas, name]
                              )
                            }
                          }}
                        />
                        <span className="truncate">{name}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

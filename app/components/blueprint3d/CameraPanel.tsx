'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { Vec3 } from './perspectives'

export interface CameraPanelProps {
  getView: () => { position: Vec3; target: Vec3 } | null
  setView: (position: Vec3, target: Vec3) => void
  onClose: () => void
}

interface Pose {
  x: number
  y: number
  z: number
  /** Compass degrees: 0 north (−z), 90 east (+x), 180 south (+z), 270 west (−x). */
  heading: number
  /** Degrees; positive looks up. */
  pitch: number
}

type PoseField = keyof Pose
type Nudge =
  'fwd' | 'back' | 'left' | 'right' | 'up' | 'down' | 'turnL' | 'turnR' | 'lookUp' | 'lookDown'

const DEG = Math.PI / 180
/** Same floor as saved perspectives (see perspectives.ts): keeps walls drawing. */
const MIN_TARGET_CM = 600

const FIELDS: { key: PoseField; label: string; unit: string; title: string }[] = [
  { key: 'x', label: 'X', unit: 'cm', title: 'X — east is larger' },
  { key: 'y', label: 'Y', unit: 'cm', title: 'Y — height; the floor is about −89' },
  { key: 'z', label: 'Z', unit: 'cm', title: 'Z — south is larger' },
  {
    key: 'heading',
    label: 'Heading',
    unit: '°',
    title: 'Heading — 0 north, 90 east, 180 south, 270 west'
  },
  {
    key: 'pitch',
    label: 'Pitch',
    unit: '°',
    title: 'Pitch — positive looks up, negative looks down'
  }
]

function poseFromView(v: { position: Vec3; target: Vec3 }): Pose {
  const dx = v.target[0] - v.position[0]
  const dy = v.target[1] - v.position[1]
  const dz = v.target[2] - v.position[2]
  const len = Math.hypot(dx, dy, dz) || 1
  return {
    x: v.position[0],
    y: v.position[1],
    z: v.position[2],
    heading: (Math.atan2(dx, -dz) / DEG + 360) % 360,
    pitch: Math.asin(Math.max(-1, Math.min(1, dy / len))) / DEG
  }
}

function viewFromPose(p: Pose, dist: number): { position: Vec3; target: Vec3 } {
  const h = p.heading * DEG
  const a = p.pitch * DEG
  return {
    position: [p.x, p.y, p.z],
    target: [
      p.x + Math.cos(a) * Math.sin(h) * dist,
      p.y + Math.sin(a) * dist,
      p.z - Math.cos(a) * Math.cos(h) * dist
    ]
  }
}

const round1 = (n: number) => Math.round(n * 10) / 10
const display = (n: number) => String(round1(n))

function normalizePose(p: Pose): Pose {
  return {
    ...p,
    heading: ((p.heading % 360) + 360) % 360,
    pitch: Math.max(-89, Math.min(89, p.pitch))
  }
}

/** Fires once on press, then repeats while held. */
function HoldButton({
  label,
  title,
  onStep
}: {
  label: string
  title: string
  onStep: () => void
}) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const stop = () => {
    if (timer.current) {
      clearInterval(timer.current)
      timer.current = null
    }
  }
  useEffect(() => stop, [])
  return (
    <button
      type="button"
      title={title}
      className="rounded border border-border px-1.5 py-1 text-xs font-medium text-foreground hover:bg-accent active:bg-muted"
      onPointerDown={(e) => {
        e.preventDefault()
        stop()
        onStep()
        timer.current = setInterval(onStep, 90)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      // keyboard activation (Enter/Space) arrives as a click with detail 0
      onClick={(e) => {
        if (e.detail === 0) onStep()
      }}
    >
      {label}
    </button>
  )
}

export function CameraPanel({ getView, setView, onClose }: CameraPanelProps) {
  const [pose, setPose] = useState<Pose | null>(null)
  /** Text being typed per field; committed on Enter/blur, then cleared. */
  const [drafts, setDrafts] = useState<Partial<Record<PoseField, string>>>({})
  const [moveCm, setMoveCm] = useState('30')
  const [turnDeg, setTurnDeg] = useState('10')

  // Latest props/values for the hold-repeat timers (their closures never refresh).
  const live = useRef({ getView, setView, moveCm, turnDeg })
  live.current = { getView, setView, moveCm, turnDeg }

  // Follow the camera while the panel is open (mouse orbit, perspectives, nudges).
  useEffect(() => {
    const read = () => {
      const v = live.current.getView()
      if (v) setPose(poseFromView(v))
    }
    read()
    const id = setInterval(read, 150)
    return () => clearInterval(id)
  }, [])

  /** Put the camera at `next`; the orbit target stays at least MIN_TARGET_CM down the line of sight. */
  const apply = (next: Pose) => {
    const cur = live.current.getView()
    const curDist = cur
      ? Math.hypot(
          cur.target[0] - cur.position[0],
          cur.target[1] - cur.position[1],
          cur.target[2] - cur.position[2]
        )
      : 0
    const p = normalizePose(next)
    const v = viewFromPose(p, Math.max(curDist, MIN_TARGET_CM))
    live.current.setView(v.position, v.target)
    setPose(p)
  }

  const nudge = (kind: Nudge) => {
    const cur = live.current.getView()
    if (!cur) return
    const p = poseFromView(cur)
    const move = Number(live.current.moveCm) || 0
    const turn = Number(live.current.turnDeg) || 0
    const h = p.heading * DEG
    const fx = Math.sin(h)
    const fz = -Math.cos(h)
    // right-hand vector in the floor plane: heading 0 (north) → east
    const rx = Math.cos(h)
    const rz = Math.sin(h)
    switch (kind) {
      case 'fwd':
        apply({ ...p, x: p.x + fx * move, z: p.z + fz * move })
        break
      case 'back':
        apply({ ...p, x: p.x - fx * move, z: p.z - fz * move })
        break
      case 'right':
        apply({ ...p, x: p.x + rx * move, z: p.z + rz * move })
        break
      case 'left':
        apply({ ...p, x: p.x - rx * move, z: p.z - rz * move })
        break
      case 'up':
        apply({ ...p, y: p.y + move })
        break
      case 'down':
        apply({ ...p, y: p.y - move })
        break
      case 'turnR':
        apply({ ...p, heading: p.heading + turn })
        break
      case 'turnL':
        apply({ ...p, heading: p.heading - turn })
        break
      case 'lookUp':
        apply({ ...p, pitch: p.pitch + turn })
        break
      case 'lookDown':
        apply({ ...p, pitch: p.pitch - turn })
        break
    }
  }

  const commit = (key: PoseField) => {
    const text = drafts[key]
    setDrafts((d) => {
      const { [key]: _gone, ...rest } = d
      return rest
    })
    if (text === undefined || !pose) return
    const value = Number(text)
    if (text.trim() === '' || !Number.isFinite(value)) return
    apply({ ...pose, [key]: value })
  }

  const numberInput =
    'h-7 w-[4.5rem] rounded border border-border bg-background px-1.5 text-xs tabular-nums text-foreground'

  return (
    <div
      className="max-h-[25vh] w-max max-w-[19rem] overflow-y-auto rounded-lg border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur-sm"
      role="dialog"
      aria-label="Camera"
      title="Move the camera anywhere, then save the view from Perspectives"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Camera
        </span>
        <button
          type="button"
          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={onClose}
          aria-label="Hide camera"
          title="Hide panel"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-x-2 gap-y-1.5">
        {FIELDS.map(({ key, label, unit, title }) => (
          <label
            key={key}
            className="flex flex-col gap-0.5 text-[10px] text-muted-foreground"
            title={title}
          >
            <span>
              {label} <span className="opacity-70">{unit}</span>
            </span>
            <input
              type="text"
              inputMode="decimal"
              className={numberInput}
              value={drafts[key] ?? (pose ? display(pose[key]) : '')}
              onChange={(e) => setDrafts((d) => ({ ...d, [key]: e.target.value }))}
              onBlur={() => commit(key)}
              onKeyDown={(e) => {
                // Keep typing in a field from panning the camera with the arrow keys.
                e.stopPropagation()
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                if (e.key === 'Escape') {
                  setDrafts((d) => {
                    const { [key]: _gone, ...rest } = d
                    return rest
                  })
                  ;(e.target as HTMLInputElement).blur()
                }
              }}
            />
          </label>
        ))}
      </div>

      <div className="mt-2 flex items-end gap-2 border-t border-border/60 pt-2">
        <label
          className="flex flex-col gap-0.5 text-[10px] text-muted-foreground"
          title="Distance per Move press"
        >
          <span>
            Move <span className="opacity-70">cm</span>
          </span>
          <input
            type="text"
            inputMode="decimal"
            className={numberInput}
            value={moveCm}
            onChange={(e) => setMoveCm(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
          />
        </label>
        <label
          className="flex flex-col gap-0.5 text-[10px] text-muted-foreground"
          title="Angle per Turn / Look press"
        >
          <span>
            Turn <span className="opacity-70">°</span>
          </span>
          <input
            type="text"
            inputMode="decimal"
            className={numberInput}
            value={turnDeg}
            onChange={(e) => setTurnDeg(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
          />
        </label>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1">
        <HoldButton
          label="Forward"
          title="Move forward along the heading (hold to repeat)"
          onStep={() => nudge('fwd')}
        />
        <HoldButton
          label="Up"
          title="Raise the camera (hold to repeat)"
          onStep={() => nudge('up')}
        />
        <HoldButton
          label="Back"
          title="Move backward (hold to repeat)"
          onStep={() => nudge('back')}
        />
        <HoldButton label="Left" title="Slide left (hold to repeat)" onStep={() => nudge('left')} />
        <HoldButton
          label="Down"
          title="Lower the camera (hold to repeat)"
          onStep={() => nudge('down')}
        />
        <HoldButton
          label="Right"
          title="Slide right (hold to repeat)"
          onStep={() => nudge('right')}
        />
      </div>
      <div className="mt-1 grid grid-cols-4 gap-1">
        <HoldButton
          label="Turn ◀"
          title="Turn left (hold to repeat)"
          onStep={() => nudge('turnL')}
        />
        <HoldButton
          label="Turn ▶"
          title="Turn right (hold to repeat)"
          onStep={() => nudge('turnR')}
        />
        <HoldButton
          label="Look ▲"
          title="Look up (hold to repeat)"
          onStep={() => nudge('lookUp')}
        />
        <HoldButton
          label="Look ▼"
          title="Look down (hold to repeat)"
          onStep={() => nudge('lookDown')}
        />
      </div>
    </div>
  )
}

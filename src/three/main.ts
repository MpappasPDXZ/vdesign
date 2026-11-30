import * as THREE from 'three'
import { animate } from 'animejs'
import { EventEmitter } from '../core/events'
import { Controller } from './controller'
import { FloorplanThree } from './floorplan'
import { Lights } from './lights'
import { Skybox } from './skybox'
import { Controls } from './controls'
import { HUD } from './hud'
import { MeasureTool } from './measure_tool'
import { areaNameAt, roomFullyHidden } from './area_layers'
import type { AreaLabel } from '../floorplanner/area_label'
import type { Model } from '../model/model'
import type { Scene } from '../model/scene'
import type { Item } from '../items/item'
import type { HalfEdge } from '../model/half_edge'
import type { Room } from '../model/room'

interface MainOptions {
  resize?: boolean
  pushHref?: boolean
  spin?: boolean
  spinSpeed?: number
  clickPan?: boolean
  canMoveFixedItems?: boolean
  enableWheelZoom?: boolean
  alwaysSpin?: boolean // Keep spinning even after user interaction
}

export class Main {
  public readonly element: HTMLElement
  public controls!: Controls
  public heightMargin!: number
  public widthMargin!: number
  public elementHeight!: number
  public elementWidth!: number

  public itemSelectedCallbacks = new EventEmitter<Item>() // item
  public itemUnselectedCallbacks = new EventEmitter<void>()
  /** Fired after a 3D drag/rotate actually moved an item (Edit mode). */
  public itemEditedCallbacks = new EventEmitter<Item>()
  public wallClicked = new EventEmitter<HalfEdge>() // wall
  public floorClicked = new EventEmitter<Room>() // floor
  public nothingClicked = new EventEmitter<void>()

  private readonly options: Required<MainOptions>
  public readonly scene: Scene
  private readonly model: Model
  private domElement!: HTMLElement
  public camera!: THREE.PerspectiveCamera
  public renderer!: THREE.WebGLRenderer
  private controller!: Controller
  // @ts-ignore - floorplan is declared but not used, keeping for future use
  private floorplan!: FloorplanThree
  private _needsUpdate = false
  private lastRender = Date.now()
  private mouseOver = false
  private hasClicked = false
  private hud!: HUD
  public measureTool!: MeasureTool
  private viewMode: '2d' | '3d' = '3d'
  private saved3DPosition: THREE.Vector3 | null = null
  // @ts-ignore - saved3DRotation is declared but not used, keeping for future use
  private saved3DRotation: { theta: number; phi: number } | null = null
  /** True after we've fitted to a real (non-empty) floorplan once. */
  private hasFittedToPlan = false

  /** 3D layer: show/hide tree meshes (pine, palm, cypress, …). */
  private treesVisible = true
  /** Door leaves (not windows). Off hides them the same way Trees hides trees. */
  private doorsVisible = true
  /** North gym wall: DB/KB dumbbell rack, Flash F90 smith, Gym TV over the rack. */
  private strengthEquipmentVisible = true
  /** Cardio: Peloton tread + NordicTrack bike. */
  private cardioEquipmentVisible = true
  /** Vehicles only (Escalade, F-150, Jeep). Other garage items stay visible. */
  private vehiclesVisible = true
  /** Batting cage turf framing: stud walls (+ wood sill plates), joists, Rockwool, pegboard, stair header. */
  private turfFramingVisible = true
  /** Batting cage ceiling: joists, ceiling Rockwool, ceiling pegboard, lights. */
  private turfCeilingVisible = true

  /** Session: area names currently turned off in the layers panel. */
  private hiddenAreaNames = new Set<string>()
  /** Area labels used to map rooms / items → named zones. */
  private areaLabelsForVisibility: AreaLabel[] = []

  /**
   * Opt-in fixture pick/move. Off by default so orbit/pan/zoom aren't stolen
   * by dense cabinets. Toggle from the 3D bottom toolbar.
   */
  private itemSelectEnabled = false

  constructor(
    model: Model,
    element: HTMLElement | string,
    canvasElement?: HTMLElement,
    opts?: MainOptions
  ) {
    this.model = model
    this.scene = model.scene
    // Convert string selector to DOM element if needed
    this.element =
      typeof element === 'string' ? (document.querySelector(element) as HTMLElement) : element

    const defaultOptions: Required<MainOptions> = {
      resize: true,
      pushHref: false,
      // Off by default — auto-orbit fights selecting/dragging furniture
      spin: false,
      spinSpeed: 0.00002,
      clickPan: true,
      canMoveFixedItems: false,
      enableWheelZoom: true,
      alwaysSpin: false
    }

    // override with manually set options
    this.options = { ...defaultOptions, ...opts }

    this.init()
  }

  private init(): void {
    this.domElement = this.element // Container
    // far must stay ahead of controls.maxDistance or zoom-out clips the plan
    this.camera = new THREE.PerspectiveCamera(45, 1, 1, 200000)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true, // required to support .toDataURL()
      // Large plans (cm units, far=200k) crush depth precision → floor z-fighting
      logarithmicDepthBuffer: true
    })
    this.renderer.autoClear = false
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap // Optimized: PCFShadowMap is faster than PCFSoftShadowMap
    // Fix color space for proper color saturation (matching legacy behavior)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    // Get skybox colors from CSS variables (if available)
    const { topColor, bottomColor } = this.getSkyboxColors()
    // @ts-ignore - Item is imported but not used, keeping for future use
    const skybox = new Skybox(this.scene.getScene(), topColor, bottomColor)

    this.controls = new Controls(this.camera, this.domElement, this.options.enableWheelZoom)

    this.hud = new HUD(this)
    this.measureTool = new MeasureTool(this)

    this.controller = new Controller(
      this,
      this.model,
      this.camera,
      this.element,
      this.controls,
      this.hud
    )

    this.domElement.appendChild(this.renderer.domElement)

    // handle window resizing
    this.updateWindowSize()
    if (this.options.resize) {
      window.addEventListener('resize', this.updateWindowSize.bind(this))
    }

    // Fit empty scene first; when a real plan loads, refit to full drawing centroid + zoom-out
    this.centerCamera()
    this.model.floorplan.fireOnUpdatedRooms(() => {
      const size = this.model.floorplan.getSize()
      const span = Math.max(size.x, size.z, 0)
      if (!this.hasFittedToPlan && span > 200) {
        this.centerCamera()
      }
      // Floors/edges were rebuilt — reapply Trees + Areas layers
      this.refreshLayerVisibility()
    })

    // @ts-ignore - Item is imported but not used, keeping for future use
    const lights = new Lights(this.scene.getScene(), this.model.floorplan)

    this.floorplan = new FloorplanThree(this.scene.getScene(), this.model.floorplan, this.controls, this.renderer)

    // Keep Trees + Areas layer visibility when items load / reload
    this.scene.itemLoadedCallbacks.add(() => {
      this.refreshLayerVisibility()
    })

    this.animate()

    this.element.addEventListener('mouseenter', () => {
      this.mouseOver = true
    })
    this.element.addEventListener('mouseleave', () => {
      this.mouseOver = false
    })
    this.element.addEventListener('click', () => {
      this.hasClicked = true
    })
  }

  /**
   * Get skybox colors from CSS variables or use defaults
   * Reads from --background CSS variable for bottom color (cream white)
   * Uses pure white for top color
   */
  private getSkyboxColors(): { topColor: number; bottomColor: number } {
    // Default colors (fallback if CSS variables are not available)
    // Using subtle sky gradient for better wall contrast
    const defaultTopColor = 0xE8F4F8 // Very light sky blue
    const defaultBottomColor = 0xD5D5D0 // Light warm gray

    // Try to read from CSS variables (browser environment only)
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return { topColor: defaultTopColor, bottomColor: defaultBottomColor }
    }

    try {
      const rootStyles = getComputedStyle(document.documentElement)

      // Read --muted CSS variable for bottom (darker than background for better contrast)
      const mutedHSL = rootStyles.getPropertyValue('--muted').trim()

      if (mutedHSL) {
        // Parse HSL string "30 25% 93%" to individual values
        const hslMatch = mutedHSL.match(/(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/)

        if (hslMatch) {
          const h = parseFloat(hslMatch[1])
          const s = parseFloat(hslMatch[2]) / 100
          const l = parseFloat(hslMatch[3]) / 100

          // Darken slightly for more contrast (reduce lightness by 5%)
          const darkenedL = Math.max(0, l - 0.05)

          // Convert HSL to RGB
          const rgb = this.hslToRgb(h, s, darkenedL)
          const bottomColor = (rgb.r << 16) | (rgb.g << 8) | rgb.b

          return { topColor: defaultTopColor, bottomColor }
        }
      }
    } catch (error) {
      console.warn('Failed to read CSS variables for skybox colors, using defaults:', error)
    }

    return { topColor: defaultTopColor, bottomColor: defaultBottomColor }
  }

  /**
   * Convert HSL color to RGB
   * @param h - Hue (0-360)
   * @param s - Saturation (0-1)
   * @param l - Lightness (0-1)
   * @returns RGB object with r, g, b values (0-255)
   */
  private hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
    h = h / 360 // Normalize hue to 0-1

    const hue2rgb = (p: number, q: number, t: number): number => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }

    let r: number, g: number, b: number

    if (s === 0) {
      r = g = b = l // Achromatic
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s
      const p = 2 * l - q
      r = hue2rgb(p, q, h + 1 / 3)
      g = hue2rgb(p, q, h)
      b = hue2rgb(p, q, h - 1 / 3)
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    }
  }

  private spin(): void {
    // If alwaysSpin is enabled, spin continuously regardless of user interaction
    const shouldSpin = this.options.spin && (this.options.alwaysSpin || (!this.mouseOver && !this.hasClicked))

    if (shouldSpin) {
      const theta = 2 * Math.PI * this.options.spinSpeed * (Date.now() - this.lastRender)
      this.controls.rotateLeft(theta)
      this.controls.update()
    }
  }

  public dataUrl(): string {
    const dataUrl = this.renderer.domElement.toDataURL('image/png')
    return dataUrl
  }

  /**
   * Force a scene-only frame (no HTML chrome, no HUD gizmos) for clipboard screenshots.
   */
  public captureViewportPng(): string {
    this.renderer.clear()
    this.renderer.render(this.scene.getScene(), this.camera)
    return this.renderer.domElement.toDataURL('image/png')
  }

  public stopSpin(): void {
    this.hasClicked = true
  }

  public getOptions(): Required<MainOptions> {
    return this.options
  }

  public getModel(): Model {
    return this.model
  }

  public getScene(): Scene {
    return this.scene
  }

  public getController(): Controller {
    return this.controller
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera
  }

  public needsUpdate(): void {
    this._needsUpdate = true
  }

  private shouldRender(): boolean {
    // Do we need to draw a new frame
    if (
      this.controls.needsUpdate ||
      this.controller.needsUpdate ||
      this._needsUpdate ||
      this.model.scene.needsUpdate
    ) {
      this.controls.needsUpdate = false
      this.controller.needsUpdate = false
      this._needsUpdate = false
      this.model.scene.needsUpdate = false
      return true
    } else {
      return false
    }
  }

  private render(): void {
    this.spin()
    if (this.shouldRender()) {
      this.renderer.clear()
      this.renderer.render(this.scene.getScene(), this.camera)
      this.renderer.clearDepth()
      this.renderer.render(this.hud.getScene(), this.camera)
    }
    this.lastRender = Date.now()
  }

  private animate(): void {
    requestAnimationFrame(this.animate.bind(this))
    this.render()
  }

  public setCursorStyle(cursorStyle: string): void {
    this.domElement.style.cursor = cursorStyle
  }

  public updateWindowSize(): void {
    const rect = this.element.getBoundingClientRect()
    this.heightMargin = rect.top
    this.widthMargin = rect.left

    this.elementWidth = this.element.clientWidth
    if (this.options.resize) {
      this.elementHeight = window.innerHeight - this.heightMargin
    } else {
      this.elementHeight = this.element.clientHeight
    }

    this.camera.aspect = this.elementWidth / this.elementHeight
    this.camera.updateProjectionMatrix()

    this.renderer.setSize(this.elementWidth, this.elementHeight)
    this._needsUpdate = true
  }

  /**
   * Default 3D orbit: from ESE (~75° azimuth), 45° elevation.
   * Puts west/turf toward the far-top of the frame and util/SE toward bottom-left.
   */
  private static readonly DEFAULT_3D_POLAR = Math.PI / 4
  private static readonly DEFAULT_3D_AZIMUTH = (75 * Math.PI) / 180
  /** Orbit distance = plan span × this — higher = more zoomed out over full drawing. */
  private static readonly DEFAULT_3D_DIST_FACTOR = 3.2

  public centerCamera(): void {
    const yOffset = 150.0
    const pan = this.model.floorplan.getCenter()
    pan.y = yOffset
    this.controls.target.copy(pan)

    const size = this.model.floorplan.getSize()
    const span = Math.max(size.x, size.z, 100)
    this.controls.maxDistance = Math.max(100000, span * 40)
    this.camera.far = Math.max(this.camera.far, this.controls.maxDistance * 2)
    this.camera.updateProjectionMatrix()

    const distance = span * Main.DEFAULT_3D_DIST_FACTOR
    const polar = Main.DEFAULT_3D_POLAR
    const azimuth = Main.DEFAULT_3D_AZIMUTH
    this.controls.setSpherical(azimuth, polar, distance)
    if (span > 200) this.hasFittedToPlan = true
    this._needsUpdate = true
  }

  /** Zoom camera toward the orbit target (see less of the plan). */
  public zoomIn(steps = 2): void {
    for (let i = 0; i < steps; i++) this.controls.dollyOut()
    this.controls.update()
    this._needsUpdate = true
  }

  /** Zoom camera away from the orbit target (see more of the plan). */
  public zoomOut(steps = 2): void {
    for (let i = 0; i < steps; i++) this.controls.dollyIn()
    this.controls.update()
    this._needsUpdate = true
  }

  /** Re-fit the camera to the current floorplan bounds (full drawing centroid + zoom-out). */
  public fitCamera(): void {
    this.hasFittedToPlan = false
    this.centerCamera()
    this._needsUpdate = true
  }

  /** Current camera pose (world cm) — what a saved perspective stores. */
  public getCameraView(): { position: [number, number, number]; target: [number, number, number] } {
    const p = this.camera.position
    const t = this.controls.target
    return { position: [p.x, p.y, p.z], target: [t.x, t.y, t.z] }
  }

  /**
   * Jump to a saved perspective: exact camera position + orbit target.
   * Looking up from below the target needs the polar clamp lifted; the clamp is
   * restored the next time the view mode changes (see the 2D/3D switch above).
   */
  public setCameraView(position: [number, number, number], target: [number, number, number]): void {
    this.controls.minPolarAngle = 0
    this.controls.maxPolarAngle = position[1] < target[1] ? Math.PI : Math.PI / 2
    this.hasFittedToPlan = true
    this.controls.setView(position, target)
    this._needsUpdate = true
  }

  // projects the object's center point into x,y screen coords
  // x,y are relative to top left corner of viewer
  public projectVector(vec3: THREE.Vector3, ignoreMargin?: boolean): THREE.Vector2 {
    const _ignoreMargin = ignoreMargin ?? false

    const widthHalf = this.elementWidth / 2
    const heightHalf = this.elementHeight / 2

    const vector = new THREE.Vector3()
    vector.copy(vec3)
    vector.project(this.camera)

    const vec2 = new THREE.Vector2()

    vec2.x = vector.x * widthHalf + widthHalf
    vec2.y = -(vector.y * heightHalf) + heightHalf

    if (!_ignoreMargin) {
      vec2.x += this.widthMargin
      vec2.y += this.heightMargin
    }

    return vec2
  }

  public getViewMode(): '2d' | '3d' {
    return this.viewMode
  }

  public setMeasureMode(on: boolean): void {
    this.measureTool.setEnabled(on)
  }

  public isMeasureMode(): boolean {
    return this.measureTool.isEnabled()
  }

  /** When false, 3D clicks never pick/drag fixtures — camera only. */
  public setItemSelectEnabled(on: boolean): void {
    this.itemSelectEnabled = on
    if (!on && this.controller) {
      this.controller.exitItemSelectMode()
    }
  }

  public isItemSelectEnabled(): boolean {
    return this.itemSelectEnabled
  }

  /**
   * Tool flows that need 3D wall/floor picks outside Edit (Adjust Floor texture,
   * Areas & floor wall selection). Edit toolbar still gates everything else.
   */
  private structurePickOverride = false

  public setStructurePickOverride(on: boolean): void {
    this.structurePickOverride = on
  }

  public isStructurePickOverride(): boolean {
    return this.structurePickOverride
  }

  /** Toggle pine / palm / cypress / oak / maple / named trees in the 3D scene. */
  public setTreesVisible(show: boolean): void {
    this.treesVisible = show
    this.refreshLayerVisibility()
  }

  public getTreesVisible(): boolean {
    return this.treesVisible
  }

  /** Toggle door leaves in the 3D scene. Windows stay. */
  public setDoorsVisible(show: boolean): void {
    this.doorsVisible = show
    this.refreshLayerVisibility()
  }

  public getDoorsVisible(): boolean {
    return this.doorsVisible
  }

  /** Toggle smith, dumbbell rack, and gym TV in the 3D scene. */
  public setStrengthEquipmentVisible(show: boolean): void {
    this.strengthEquipmentVisible = show
    this.refreshLayerVisibility()
  }

  public getStrengthEquipmentVisible(): boolean {
    return this.strengthEquipmentVisible
  }

  /** Toggle Peloton + NordicTrack in the 3D scene. */
  public setCardioEquipmentVisible(show: boolean): void {
    this.cardioEquipmentVisible = show
    this.refreshLayerVisibility()
  }

  public getCardioEquipmentVisible(): boolean {
    return this.cardioEquipmentVisible
  }

  /** Toggle vehicle meshes only (Escalade, F-150, Jeep) in the 3D scene. */
  public setVehiclesVisible(show: boolean): void {
    this.vehiclesVisible = show
    this.refreshLayerVisibility()
  }

  public getVehiclesVisible(): boolean {
    return this.vehiclesVisible
  }

  /** Toggle the batting cage turf framing (walls, joists, Rockwool, pegboard) in the 3D scene. */
  public setTurfFramingVisible(show: boolean): void {
    this.turfFramingVisible = show
    this.refreshLayerVisibility()
  }

  public getTurfFramingVisible(): boolean {
    return this.turfFramingVisible
  }

  /** Toggle the batting cage ceiling (joists, ceiling Rockwool, ceiling pegboard, lights) in the 3D scene. */
  public setTurfCeilingVisible(show: boolean): void {
    this.turfCeilingVisible = show
    this.refreshLayerVisibility()
  }

  public getTurfCeilingVisible(): boolean {
    return this.turfCeilingVisible
  }

  /**
   * Short walls (10% height) — layout stubs stay; cabinets/appliances stay full size.
   * Door leaves (pantry pocket, swing, etc.) shrink with the walls.
   */
  public setShortWalls(on: boolean): void {
    if (!this.floorplan) return
    this.floorplan.setWallHeightScale(on ? 0.1 : 1)
    this.applyShortWallsToDoors(on)
    this._needsUpdate = true
  }

  public getShortWalls(): boolean {
    return !!this.floorplan && this.floorplan.getWallHeightScale() < 0.99
  }

  /**
   * Door / entrance leaves only — not cabinets, appliances, or stairs openings.
   * Measured from floor: scale Y so the leaf is 10% of full height.
   */
  private static isDoorLeafItem(item: Item): boolean {
    const kind = item.metadata?.entranceKind
    if (kind === 'stairs') return false
    if (kind === 'door') return true
    const name = item.metadata?.itemName || ''
    // Basement door leaves are named "<Room> entrance" (no "door", no entranceKind after plan load).
    if (/\bentrance\b/i.test(name) && !/stair/i.test(name)) return true
    if (!/door/i.test(name)) return false
    // Procedural cabinets/appliances sometimes say “door” in notes — names do not.
    if (
      /cabinet|fridge|freezer|oven|dishwasher|micro|sauna|nuvio|ice\b|openshelf|counter/i.test(
        name
      )
    ) {
      return false
    }
    return true
  }

  /** Door leaves the Layers panel can hide. Windows stay (they read as openings). */
  private static isHideableDoorItem(item: Item): boolean {
    const name = item.metadata?.itemName || ''
    if (/\bwindow\b/i.test(name)) return false
    if (Main.isDoorLeafItem(item)) return true
    // Overhead garage doors don't say "door" in the name.
    return /\bOHD\b/i.test(name)
  }

  private applyShortWallsToDoors(on: boolean): void {
    const target = on ? 0.1 : 1
    for (const item of this.model.scene.getItems()) {
      if (!Main.isDoorLeafItem(item)) continue
      const tagged = item as Item & { __shortWallsY?: number }
      const cur = tagged.__shortWallsY ?? 1
      if (Math.abs(cur - target) < 1e-6) continue
      const ratio = target / cur
      item.setScale(1, ratio, 1)
      tagged.__shortWallsY = target
    }
  }

  /** Keep area label list in sync after plan load / Areas & floor edits. */
  public setAreaLabelsForVisibility(areas: AreaLabel[]): void {
    this.areaLabelsForVisibility = areas || []
    this.refreshLayerVisibility()
  }

  /** Session layer: hide named areas (floors, walls, fixtures inside). */
  public setHiddenAreas(names: string[]): void {
    this.hiddenAreaNames = new Set(names)
    this.refreshLayerVisibility()
  }

  public getHiddenAreas(): string[] {
    return [...this.hiddenAreaNames]
  }

  /**
   * Apply Trees + Areas layer toggles to floors, walls, items, finish overlays.
   * Unlabeled rooms / fixtures stay visible.
   */
  public refreshLayerVisibility(): void {
    if (!this.floorplan) return
    const areas = this.areaLabelsForVisibility
    const hidden = this.hiddenAreaNames
    const rooms = this.model.floorplan.getRooms()

    for (const floor of this.floorplan.floors) {
      floor.setVisible(!roomFullyHidden(floor.room, areas, hidden))
    }

    for (const edge of this.floorplan.edges) {
      const room = edge.getRoom()
      const hide = room != null && roomFullyHidden(room, areas, hidden)
      edge.setAreaLayerVisible(!hide)
    }

    for (const item of this.model.scene.getItems()) {
      const name = areaNameAt(item.position.x, item.position.z, areas, rooms)
      const areaOn = !name || !hidden.has(name)
      const isTree = Main.isTreeItemName(item.metadata?.itemName || '')
      const isDoor = Main.isHideableDoorItem(item)
      const itemName = item.metadata?.itemName || ''
      const isStrength = Main.isStrengthEquipmentItemName(itemName)
      const isCardio = Main.isCardioEquipmentItemName(itemName)
      const isVehicle = Main.isVehicleItemName(itemName)
      const isTurf = Main.isTurfFramingItemName(itemName)
      const isTurfCeiling = Main.isTurfCeilingItemName(itemName)
      item.visible =
        areaOn &&
        (!isTree || this.treesVisible) &&
        (!isDoor || this.doorsVisible) &&
        (!isStrength || this.strengthEquipmentVisible) &&
        (!isCardio || this.cardioEquipmentVisible) &&
        (!isVehicle || this.vehiclesVisible) &&
        (!isTurf || this.turfFramingVisible) &&
        (!isTurfCeiling || this.turfCeilingVisible)
    }

    // Late-loaded doors pick up short-walls scale
    this.applyShortWallsToDoors(this.getShortWalls())

    const scene = this.scene.getScene()
    const overlays = scene.getObjectByName('__floorFinishOverlays')
    if (overlays) {
      overlays.children.forEach((child) => {
        const label = child.name.startsWith('floorFinish:')
          ? child.name.slice('floorFinish:'.length)
          : ''
        child.visible = !label || !hidden.has(label)
      })
    }

    this._needsUpdate = true
  }

  private static isTreeItemName(name: string): boolean {
    return /\b(pine|palm|cypress|oak|maple|tree)\b/i.test(name)
  }

  private static isStrengthEquipmentItemName(name: string): boolean {
    return /\b(DB\/KB Rack|Flash F90)\b|Gym TV.{1,3}over DB rack/i.test(name)
  }

  private static isCardioEquipmentItemName(name: string): boolean {
    return /\b(Peloton Tread|NordicTrack X24)\b/i.test(name)
  }

  /** "Cage frame — …" items except the ceiling lights (lights are not framing). */
  private static isTurfFramingItemName(name: string): boolean {
    return /^Cage frame — (?!Light\b)/.test(name)
  }

  /** Cage ceiling: E-W joists, ceiling Rockwool bays, ceiling pegboard, and the 4 ft lights. */
  private static isTurfCeilingItemName(name: string): boolean {
    return /^Cage frame — (Light\b|E-W ceiling joists|Rockwool 5\.5in — ceiling|Perforated pegboard — ceiling)/.test(name)
  }

  /** Full vehicle names only, so "Escalade bay — …" fixtures stay visible. */
  private static isVehicleItemName(name: string): boolean {
    return /\b(Cadillac Escalade|Ford F-150|Jeep Wrangler)\b/i.test(name)
  }

  public setViewMode(mode: '2d' | '3d'): void {
    if (this.viewMode === mode) return

    this.viewMode = mode
    if (mode !== '3d') this.measureTool.setEnabled(false)

    if (mode === '2d') {
      this.saved3DPosition = this.camera.position.clone()

      const center = this.model.floorplan.getCenter()
      const size = this.model.floorplan.getSize()
      const maxDim = Math.max(size.x, size.z)
      const distance = maxDim * 1.5

      const targetPosition = { x: center.x, y: distance, z: center.z }
      const targetLookAt = { x: center.x, y: 0, z: center.z }

      animate(this.camera.position, {
        x: targetPosition.x,
        y: targetPosition.y,
        z: targetPosition.z,
        duration: 800,
        ease: 'inOut(2)',
        onUpdate: () => {
          this.controls.update()
          this._needsUpdate = true
        }
      })

      animate(this.controls.target, {
        x: targetLookAt.x,
        y: targetLookAt.y,
        z: targetLookAt.z,
        duration: 800,
        ease: 'inOut(2)'
      })

      this.controls.noRotate = true
      this.controls.maxPolarAngle = 0
      this.controls.minPolarAngle = 0
    } else {
      this.controls.noRotate = false
      this.controls.maxPolarAngle = Math.PI / 2
      this.controls.minPolarAngle = 0
      // Always frame the full drawing centroid + zoom-out (don't restore a
      // stale near-origin camera from empty init before the plan loaded).
      this.centerCamera()
    }

    this._needsUpdate = true
  }
}

import {
  FaceLandmarker,
  FilesetResolver,
  PoseLandmarker,
} from '@mediapipe/tasks-vision'

type Scope = typeof globalThis & {
  importScripts?: (...urls: string[]) => void
  import?: (url: string) => Promise<{ default?: unknown }>
  ModuleFactory?: unknown
  __hejaClassicWorker?: number
}

type Inbound = {
  type: string
  wasm?: string
  pose?: string
  face?: string
  bitmap?: ImageBitmap
  ts?: number
}

let pose: PoseLandmarker | null = null
let face: FaceLandmarker | null = null
let clock = 0

self.onmessage = (event: MessageEvent<Inbound>) => {
  const data = event.data
  if (data.type === 'init') {
    void boot(
      data.wasm ?? '/mediapipe',
      data.pose ?? '',
      data.face ?? '',
    ).catch((error: unknown) => {
      pose = null
      face = null
      postMessage({ type: 'fail', message: messageOf(error) })
    })
    return
  }
  if (data.type !== 'frame' || !data.bitmap) return
  const bitmap = data.bitmap
  if (!pose || !face) {
    bitmap.close()
    return
  }
  try {
    const stamp = nextStamp(data.ts ?? 0)
    const posed = pose.detectForVideo(bitmap, stamp)
    const faced = face.detectForVideo(bitmap, stamp)
    const rawPose = firstGroup(posed.landmarks)
    const landmarks = rawPose
      ? rawPose.map((item) => ({
          x: item.x,
          y: item.y,
          visibility: item.visibility,
        }))
      : null
    const blend: Record<string, number> = {}
    for (const category of faced.faceBlendshapes[0]?.categories ?? []) {
      blend[category.categoryName] = category.score
    }
    postMessage({
      type: 'result',
      landmarks,
      blend,
      face: faced.faceLandmarks.some((marks) => marks.length > 0),
      pose: Boolean(landmarks?.some((item) => item.visibility >= 0.5)),
    })
  } catch (error) {
    postMessage({ type: 'detect-error', message: messageOf(error) })
  } finally {
    bitmap.close()
  }
}

async function boot(wasm: string, poseUrl: string, faceUrl: string) {
  if (!poseUrl || !faceUrl) throw new Error('Modellsökvägar saknas.')
  const moduleWorker = needsModuleWasmLoader()
  if (moduleWorker) installModuleWasmLoader()
  const vision = await FilesetResolver.forVisionTasks(wasm, moduleWorker)
  pose = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: poseUrl, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numPoses: 1,
  })
  face = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: faceUrl, delegate: 'CPU' },
    runningMode: 'VIDEO',
    outputFaceBlendshapes: true,
    numFaces: 1,
  })
  postMessage({ type: 'ready' })
}

// Module workers still have importScripts, but calling it throws. MediaPipe
// then dynamic-imports the classic wasm file, which never publishes
// ModuleFactory. The ES module build does. Each task also clears that global,
// and the module is evaluated once, so the loader has to put it back.
function needsModuleWasmLoader() {
  const scope = self as Scope
  if (typeof scope.importScripts !== 'function') return true
  try {
    scope.importScripts('data:text/javascript,self.__hejaClassicWorker=1')
    return scope.__hejaClassicWorker !== 1
  } catch (error) {
    return error instanceof TypeError
  }
}

function installModuleWasmLoader() {
  const scope = self as Scope
  scope.import = async (url: string) => {
    const loaded = await import(/* @vite-ignore */ url)
    const factory = loaded.default ?? scope.ModuleFactory
    if (typeof factory === 'function') scope.ModuleFactory = factory
    return loaded
  }
}

function nextStamp(requested: number) {
  const stamp = Math.max(clock + 1, Math.round(requested) || 0)
  clock = stamp
  return stamp
}

function firstGroup<T>(groups: readonly T[][]): T[] | undefined {
  return groups[0]
}

function messageOf(error: unknown) {
  if (error instanceof Error && error.message) return error.message
  return 'Modellerna gick inte att ladda.'
}

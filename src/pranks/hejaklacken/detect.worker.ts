import { FaceLandmarker, FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'

let pose: PoseLandmarker | null = null
let face: FaceLandmarker | null = null

self.onmessage = (event: MessageEvent<{ type: string; wasm?: string; pose?: string; face?: string; bitmap?: ImageBitmap; ts?: number }>) => {
  const data = event.data
  if (data.type === 'init') {
    void boot(data.wasm ?? '/mediapipe', data.pose ?? '', data.face ?? '').catch((error: unknown) => {
      postMessage({ type: 'fail', message: error instanceof Error ? error.message : 'init' })
    })
    return
  }
  if (data.type === 'frame' && data.bitmap && pose && face) {
    const ts = data.ts ?? 0
    const posed = pose.detectForVideo(data.bitmap, ts)
    const faced = face.detectForVideo(data.bitmap, ts)
    data.bitmap.close()
    const landmarks = posed.landmarks[0]?.map((item) => ({
      x: item.x,
      y: item.y,
      visibility: item.visibility,
    })) ?? null
    const blend: Record<string, number> = {}
    for (const category of faced.faceBlendshapes[0]?.categories ?? []) {
      blend[category.categoryName] = category.score
    }
    postMessage({
      type: 'result',
      landmarks,
      blend,
      face: (faced.faceLandmarks[0]?.length ?? 0) > 0,
    })
  }
}

async function boot(wasm: string, poseUrl: string, faceUrl: string) {
  const vision = await FilesetResolver.forVisionTasks(wasm)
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

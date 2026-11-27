import * as faceapi from "@vladmandic/face-api";
let modelsLoaded = false;
let modelsLoadingPromise = null;
async function ensureFaceModelsLoaded() {
  if (modelsLoaded) return;
  if (!modelsLoadingPromise) {
    modelsLoadingPromise = (async () => {
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models"),
        faceapi.nets.faceRecognitionNet.loadFromUri("/models")
      ]);
      modelsLoaded = true;
    })();
  }
  return modelsLoadingPromise;
}
function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}
function computeEyeAspectRatio(pts) {
  if (pts.length < 6) return 0;
  const v1 = dist(pts[1], pts[5]);
  const v2 = dist(pts[2], pts[4]);
  const h = dist(pts[0], pts[3]);
  if (h <= 1e-3) return 0;
  return (v1 + v2) / (2 * h);
}
let probeCanvas = null;
function measureVideoLighting(videoEl) {
  if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
    return { lightingScore: 0, meanLuma: 0 };
  }
  if (!probeCanvas) {
    probeCanvas = document.createElement("canvas");
  }
  const w = 96;
  const h = 72;
  probeCanvas.width = w;
  probeCanvas.height = h;
  const ctx = probeCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { lightingScore: 60, meanLuma: 120 };
  ctx.drawImage(videoEl, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let sum = 0;
  const count = w * h;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += luma;
  }
  const meanLuma = sum / Math.max(1, count);
  const score = Math.max(0, Math.min(100, Math.round(meanLuma / 155 * 100)));
  return { lightingScore: score, meanLuma };
}
async function analyzeVideoFrame(videoEl, options = {}) {
  const includeDescriptor = options.includeDescriptor !== false;
  await ensureFaceModelsLoaded();
  const { lightingScore, meanLuma } = measureVideoLighting(videoEl);
  if (videoEl.readyState < 2 || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
    return {
      faceDetected: false,
      faceCount: 0,
      box: null,
      detectionScore: 0,
      descriptor: null,
      eyeRegionDetected: false,
      leftEar: 0,
      rightEar: 0,
      avgEar: 0,
      leftEyePoints: [],
      rightEyePoints: [],
      lightingScore,
      imageQuality: "UNAVAILABLE",
      guidanceMessage: "Camera stream initializing — wait a moment for video frames."
    };
  }
  const baseTask = faceapi.detectAllFaces(
    videoEl,
    new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.4 })
  ).withFaceLandmarks(true);
  const detections = includeDescriptor ? await baseTask.withFaceDescriptors() : await baseTask;
  const faceCount = detections.length;
  if (faceCount === 0) {
    const poorLight2 = meanLuma < 36 || lightingScore < 22;
    return {
      faceDetected: false,
      faceCount: 0,
      box: null,
      detectionScore: 0,
      descriptor: null,
      eyeRegionDetected: false,
      leftEar: 0,
      rightEar: 0,
      avgEar: 0,
      leftEyePoints: [],
      rightEyePoints: [],
      lightingScore,
      imageQuality: poorLight2 ? "POOR_LIGHTING" : "GOOD",
      guidanceMessage: poorLight2 ? "Insufficient front lighting detected. Increase room brightness so your face is clearly visible." : "No face detected. Position your face centered inside the camera guide."
    };
  }
  const sorted = [...detections].sort(
    (a, b) => b.detection.box.width * b.detection.box.height - a.detection.box.width * a.detection.box.height
  );
  const primary = sorted[0];
  const box = primary.detection.box;
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  const landmarks = primary.landmarks;
  const leftEye = landmarks.getLeftEye().map((p) => ({ x: p.x, y: p.y }));
  const rightEye = landmarks.getRightEye().map((p) => ({ x: p.x, y: p.y }));
  const leftEar = computeEyeAspectRatio(leftEye);
  const rightEar = computeEyeAspectRatio(rightEye);
  const avgEar = (leftEar + rightEar) / 2;
  const eyeRegionDetected = leftEye.length >= 6 && rightEye.length >= 6;
  const tooSmall = box.width < vw * 0.14 || box.height < vh * 0.16;
  const clipped = box.x < 6 || box.y < 6 || box.x + box.width > vw - 6 || box.y + box.height > vh - 6;
  const poorLight = meanLuma < 36 || lightingScore < 22;
  let imageQuality = "GOOD";
  let guidanceMessage = "Face aligned and landmarks locked. Ready for verification.";
  if (faceCount > 1) {
    imageQuality = "PARTIAL_FACE";
    guidanceMessage = `${faceCount} faces visible in frame. Ensure only one person stands in front of the sensor camera.`;
  } else if (poorLight) {
    imageQuality = "POOR_LIGHTING";
    guidanceMessage = `Low lighting (${lightingScore}/100). Add front light to improve biometric reliability.`;
  } else if (tooSmall) {
    imageQuality = "PARTIAL_FACE";
    guidanceMessage = "Move closer to the camera so your face fills the center guide box.";
  } else if (clipped || !eyeRegionDetected) {
    imageQuality = "PARTIAL_FACE";
    guidanceMessage = "Partial face detected — center both eyes clearly within the frame.";
  } else if (primary.detection.score < 0.55) {
    imageQuality = "PARTIAL_FACE";
    guidanceMessage = "Look straight at the camera without obstructions or sunglasses.";
  }
  return {
    faceDetected: true,
    faceCount,
    box: { x: box.x, y: box.y, width: box.width, height: box.height },
    detectionScore: Number(primary.detection.score.toFixed(3)),
    descriptor: includeDescriptor && primary.descriptor ? Array.from(primary.descriptor) : null,
    eyeRegionDetected,
    leftEar: Number(leftEar.toFixed(3)),
    rightEar: Number(rightEar.toFixed(3)),
    avgEar: Number(avgEar.toFixed(3)),
    leftEyePoints: leftEye,
    rightEyePoints: rightEye,
    lightingScore,
    imageQuality,
    guidanceMessage
  };
}
function drawFaceOverlay(canvasEl, videoEl, analysis) {
  if (!canvasEl || !videoEl) return;
  const w = videoEl.videoWidth || 640;
  const h = videoEl.videoHeight || 480;
  if (canvasEl.width !== w) canvasEl.width = w;
  if (canvasEl.height !== h) canvasEl.height = h;
  const ctx = canvasEl.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 2;
  const padX = w * 0.24;
  const padY = h * 0.14;
  const guideW = w - padX * 2;
  const guideH = h - padY * 2;
  const corner = 20;
  const drawCorner = (x, y, dx, dy) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * corner);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * corner, y);
    ctx.stroke();
  };
  drawCorner(padX, padY, 1, 1);
  drawCorner(padX + guideW, padY, -1, 1);
  drawCorner(padX, padY + guideH, 1, -1);
  drawCorner(padX + guideW, padY + guideH, -1, -1);
  if (!analysis || !analysis.faceDetected || !analysis.box) return;
  const b = analysis.box;
  const ok = analysis.imageQuality === "GOOD" && analysis.faceCount === 1;
  const stroke = ok ? "#10B981" : "#F59E0B";
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(b.x, b.y, b.width, b.height);
  const label = `Face (${Math.round(analysis.detectionScore * 100)}%) · EAR ${analysis.avgEar.toFixed(2)}`;
  ctx.font = "600 13px ui-sans-serif, system-ui, sans-serif";
  const textW = ctx.measureText(label).width + 14;
  ctx.fillStyle = ok ? "rgba(16, 185, 129, 0.9)" : "rgba(245, 158, 11, 0.92)";
  ctx.fillRect(b.x, Math.max(0, b.y - 24), textW, 22);
  ctx.fillStyle = "#0B101D";
  ctx.fillText(label, b.x + 7, Math.max(15, b.y - 8));
  const drawEye = (pts) => {
    if (pts.length < 6) return;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };
  drawEye(analysis.leftEyePoints);
  drawEye(analysis.rightEyePoints);
}
function createBlinkTracker() {
  return {
    blinkCount: 0,
    isEyeClosed: false,
    closedFrames: 0,
    openBaselineEar: 0.29,
    minEarObserved: 0.5,
    earSamples: []
  };
}
function stepBlinkTracker(tracker, analysis) {
  if (!analysis.faceDetected || !analysis.eyeRegionDetected) {
    return { blinkTriggeredNow: false, snapshot: { ...tracker } };
  }
  const ear = analysis.avgEar;
  tracker.earSamples.push(ear);
  if (tracker.earSamples.length > 50) tracker.earSamples.shift();
  if (ear < tracker.minEarObserved) tracker.minEarObserved = ear;
  if (tracker.earSamples.length < 4) {
    const sum = tracker.earSamples.reduce((s, v) => s + v, 0);
    tracker.openBaselineEar = sum / tracker.earSamples.length;
    return { blinkTriggeredNow: false, snapshot: { ...tracker } };
  }
  if (!tracker.isEyeClosed) {
    const recent = tracker.earSamples.slice(-24);
    const sorted = [...recent].sort((a, b) => b - a);
    const topSlice = sorted.slice(0, Math.max(2, Math.floor(sorted.length * 0.5)));
    tracker.openBaselineEar = topSlice.reduce((s, v) => s + v, 0) / topSlice.length;
  }
  const closeThreshold = Math.max(0.12, Math.min(tracker.openBaselineEar * 0.86, tracker.openBaselineEar - 0.032));
  const reopenThreshold = Math.min(tracker.openBaselineEar * 0.94, closeThreshold + 0.018);
  let blinkTriggeredNow = false;
  if (!tracker.isEyeClosed && ear < closeThreshold) {
    tracker.isEyeClosed = true;
    tracker.closedFrames = 1;
  } else if (tracker.isEyeClosed) {
    if (ear >= reopenThreshold) {
      if (tracker.closedFrames >= 1) {
        tracker.blinkCount += 1;
        blinkTriggeredNow = true;
      }
      tracker.isEyeClosed = false;
      tracker.closedFrames = 0;
    } else {
      tracker.closedFrames += 1;
    }
  }
  return { blinkTriggeredNow, snapshot: { ...tracker } };
}
export {
  analyzeVideoFrame,
  computeEyeAspectRatio,
  createBlinkTracker,
  drawFaceOverlay,
  ensureFaceModelsLoaded,
  measureVideoLighting,
  stepBlinkTracker
};

import { useEffect, useRef, useState, useCallback } from "react";
import { Eye, ShieldCheck, Zap, Crosshair, Sparkles } from "lucide-react";

/**
 * HolographicEyeVisualizer
 * 
 * Ultra-futuristic, interactive 60fps Biometric Eye HUD visualizer.
 * Features:
 * - High-tech electric cyan/indigo radiant iris with 160+ radial striae
 * - Realistic dilating pupil with interactive cursor gaze tracking
 * - 68-Point facial landmark mesh overlay (Dlib points 36-47 + brow + cheek vectors)
 * - Rotating optical compass reticles with angle coordinates (0° to 315°)
 * - Animated sweeping laser scanline with glow wake & landmark excitation
 * - Real-time oscillating Eye Aspect Ratio (EAR) waveform
 * - Interactive click-to-blink simulation with liveness verdict flash
 */
export function HolographicEyeVisualizer({
  className = "",
  theme = "dark",
  showTelemetry = true,
  interactive = true,
  onBlinkTrigger,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const [earValue, setEarValue] = useState(0.318);
  const [blinkState, setBlinkState] = useState("OPEN"); // OPEN | BLINKING | VERIFIED
  const [livenessScore, setLivenessScore] = useState(99.8);
  const [reticleAngle, setReticleAngle] = useState(0);

  // Gaze tracking state (relative offset -1 to 1)
  const gazeRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const blinkAnimRef = useRef({ progress: 0, isBlinking: false });

  // Trigger simulated blink
  const triggerBlink = useCallback(() => {
    if (blinkAnimRef.current.isBlinking) return;
    blinkAnimRef.current.isBlinking = true;
    blinkAnimRef.current.progress = 0;
    setBlinkState("BLINKING");
    if (onBlinkTrigger) onBlinkTrigger();
  }, [onBlinkTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId;
    let width = 0;
    let height = 0;
    let isVisible = true;
    let time = 0;

    // Laser scan tracking (0 to 1)
    let laserPos = 0;
    let laserDir = 1;

    const handleMouseMove = (e) => {
      if (!interactive || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      gazeRef.current.targetX = Math.max(-0.6, Math.min(0.6, nx * 0.5));
      gazeRef.current.targetY = Math.max(-0.5, Math.min(0.5, ny * 0.4));
    };

    const handleMouseLeave = () => {
      gazeRef.current.targetX = 0;
      gazeRef.current.targetY = 0;
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener("mousemove", handleMouseMove, { passive: true });
      container.addEventListener("mouseleave", handleMouseLeave, { passive: true });
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.scale(dpr, dpr);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    intersectionObserver.observe(canvas);

    // Pre-calculate iris striations for consistent beautiful structure
    const striaeCount = 140;
    const striae = [];
    for (let i = 0; i < striaeCount; i++) {
      const angle = (i / striaeCount) * Math.PI * 2;
      const lenFactor = 0.55 + Math.sin(i * 7) * 0.25 + (Math.random() * 0.2);
      const alpha = 0.35 + Math.random() * 0.5;
      const colorType = i % 5;
      striae.push({ angle, lenFactor, alpha, colorType });
    }

    // Auto-blink timer every 4.5 seconds
    let lastAutoBlink = 0;

    const render = () => {
      animId = requestAnimationFrame(render);
      if (!isVisible || width === 0 || height === 0) return;

      time += 0.016;

      // Laser sweep animation
      laserPos += 0.007 * laserDir;
      if (laserPos > 1) {
        laserPos = 1;
        laserDir = -1;
      } else if (laserPos < 0) {
        laserPos = 0;
        laserDir = 1;
      }

      // Smooth gaze tracking damping
      gazeRef.current.x += (gazeRef.current.targetX - gazeRef.current.x) * 0.08;
      gazeRef.current.y += (gazeRef.current.targetY - gazeRef.current.y) * 0.08;

      // Blink animation physics
      let blinkClosure = 0; // 0 = fully open, 1 = fully closed
      if (blinkAnimRef.current.isBlinking) {
        blinkAnimRef.current.progress += 0.07;
        const p = blinkAnimRef.current.progress;
        if (p < 0.5) {
          // Closing
          blinkClosure = Math.sin(p * Math.PI);
        } else if (p < 1.0) {
          // Opening
          blinkClosure = Math.sin(p * Math.PI);
        } else {
          // Finished blink
          blinkAnimRef.current.isBlinking = false;
          blinkClosure = 0;
          setBlinkState("OPEN");
          setEarValue(0.318 + (Math.random() * 0.015 - 0.007));
        }
      } else {
        // Subtle micro-tremor in natural EAR
        if (Math.floor(time * 30) % 15 === 0) {
          setEarValue(0.315 + Math.sin(time * 3) * 0.012);
        }
        // Periodic auto-blink
        if (time - lastAutoBlink > 5.5) {
          lastAutoBlink = time;
          triggerBlink();
        }
      }

      // Update state EAR during blink
      if (blinkClosure > 0.05) {
        setEarValue(Math.max(0.08, 0.32 * (1 - blinkClosure * 0.85)));
      }

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const eyeWidth = Math.min(width * 0.76, 360);
      const eyeHeight = eyeWidth * 0.52 * (1 - blinkClosure * 0.92);
      const irisRadius = eyeWidth * 0.23;
      const pupilRadius = irisRadius * (0.34 + Math.sin(time * 1.5) * 0.04);

      // Gaze offset center
      const gazeOffsetX = gazeRef.current.x * (irisRadius * 0.38);
      const gazeOffsetY = gazeRef.current.y * (irisRadius * 0.32);
      const irisCx = cx + gazeOffsetX;
      const irisCy = cy + gazeOffsetY;

      // -----------------------------------------------------------------
      // 1. Holographic Cyber Ambient Backdrop
      // -----------------------------------------------------------------
      const bgGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, eyeWidth * 0.85);
      bgGrad.addColorStop(0, "rgba(8, 28, 58, 0.85)");
      bgGrad.addColorStop(0.5, "rgba(5, 15, 34, 0.95)");
      bgGrad.addColorStop(1, "rgba(2, 6, 18, 1)");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle cyber grid
      ctx.strokeStyle = "rgba(6, 182, 212, 0.07)";
      ctx.lineWidth = 1;
      const gridSize = 24;
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // -----------------------------------------------------------------
      // 2. Outer Rotating HUD Targeting Reticles
      // -----------------------------------------------------------------
      const reticleRadius = eyeWidth * 0.44;
      const rotAngle = time * 0.22;

      ctx.save();
      ctx.translate(cx, cy);

      // Outer degree ring
      ctx.strokeStyle = "rgba(6, 182, 212, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, reticleRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Degree tick marks (every 15 deg)
      for (let d = 0; d < 360; d += 15) {
        const rad = (d * Math.PI) / 180 + rotAngle;
        const isMajor = d % 45 === 0;
        const tickLen = isMajor ? 9 : 4;
        const r1 = reticleRadius;
        const r2 = reticleRadius - tickLen;
        ctx.strokeStyle = isMajor ? "rgba(34, 211, 238, 0.75)" : "rgba(6, 182, 212, 0.35)";
        ctx.lineWidth = isMajor ? 1.5 : 0.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * r1, Math.sin(rad) * r1);
        ctx.lineTo(Math.cos(rad) * r2, Math.sin(rad) * r2);
        ctx.stroke();

        if (isMajor && eyeWidth > 260) {
          ctx.fillStyle = "rgba(34, 211, 238, 0.65)";
          ctx.font = "9px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const rText = reticleRadius + 14;
          ctx.fillText(`${d}°`, Math.cos(rad) * rText, Math.sin(rad) * rText);
        }
      }

      // Counter-rotating inner segmented arc
      ctx.save();
      ctx.rotate(-rotAngle * 1.4);
      ctx.strokeStyle = "rgba(168, 85, 247, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, reticleRadius * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Crosshairs
      ctx.strokeStyle = "rgba(6, 182, 212, 0.35)";
      ctx.lineWidth = 1;
      const chLen = reticleRadius + 18;
      ctx.beginPath();
      // Horizontal
      ctx.moveTo(-chLen, 0);
      ctx.lineTo(-irisRadius * 1.1, 0);
      ctx.moveTo(irisRadius * 1.1, 0);
      ctx.lineTo(chLen, 0);
      // Vertical
      ctx.moveTo(0, -chLen * 0.7);
      ctx.lineTo(0, -irisRadius * 1.1);
      ctx.moveTo(0, irisRadius * 1.1);
      ctx.lineTo(0, chLen * 0.7);
      ctx.stroke();

      ctx.restore(); // end reticle translate

      // -----------------------------------------------------------------
      // 3. Eye Contour Anatomy (Sclera + Eyeball Clipping Region)
      // -----------------------------------------------------------------
      ctx.save();

      // Create realistic curved eyelid path (Anatomical Almond Contour)
      const pOuter = { x: cx - eyeWidth * 0.48, y: cy };
      const pInner = { x: cx + eyeWidth * 0.48, y: cy };
      const topPeakY = cy - eyeHeight * 0.58;
      const btmPeakY = cy + eyeHeight * 0.58;

      ctx.beginPath();
      ctx.moveTo(pOuter.x, pOuter.y);
      // Upper lid curve (outer to inner)
      ctx.bezierCurveTo(
        cx - eyeWidth * 0.22, topPeakY,
        cx + eyeWidth * 0.22, topPeakY,
        pInner.x, pInner.y
      );
      // Lower lid curve (inner to outer)
      ctx.bezierCurveTo(
        cx + eyeWidth * 0.22, btmPeakY,
        cx - eyeWidth * 0.22, btmPeakY,
        pOuter.x, pOuter.y
      );
      ctx.closePath();

      // Clip inside eye socket for realistic iris placement
      ctx.save();
      ctx.clip();

      // Sclera gradient (eyeball white with cyber cyan-blue depth)
      const scleraGrad = ctx.createRadialGradient(irisCx, irisCy, irisRadius * 0.8, cx, cy, eyeWidth * 0.5);
      scleraGrad.addColorStop(0, "#0e223d");
      scleraGrad.addColorStop(0.5, "#091629");
      scleraGrad.addColorStop(0.85, "#040b17");
      scleraGrad.addColorStop(1, "#02060f");
      ctx.fillStyle = scleraGrad;
      ctx.fill();

      // Cyber micro retinal vascular threads on sclera
      ctx.strokeStyle = "rgba(6, 182, 212, 0.16)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(pOuter.x + 8, pOuter.y);
      ctx.quadraticCurveTo(cx - eyeWidth * 0.32, cy - eyeHeight * 0.2, irisCx - irisRadius * 0.95, irisCy - 6);
      ctx.moveTo(pInner.x - 8, pInner.y);
      ctx.quadraticCurveTo(cx + eyeWidth * 0.32, cy + eyeHeight * 0.18, irisCx + irisRadius * 0.95, irisCy + 5);
      ctx.stroke();

      // -----------------------------------------------------------------
      // 4. Ultra-Realistic Glowing Neon Iris
      // -----------------------------------------------------------------
      // Outer limbal ring (deep border of iris)
      const limbusGrad = ctx.createRadialGradient(irisCx, irisCy, irisRadius * 0.85, irisCx, irisCy, irisRadius);
      limbusGrad.addColorStop(0, "rgba(6, 182, 212, 0.9)");
      limbusGrad.addColorStop(0.7, "rgba(59, 130, 246, 0.95)");
      limbusGrad.addColorStop(1, "rgba(2, 6, 23, 1)");
      ctx.fillStyle = limbusGrad;
      ctx.beginPath();
      ctx.arc(irisCx, irisCy, irisRadius, 0, Math.PI * 2);
      ctx.fill();

      // Iris Body Gradient
      const irisBodyGrad = ctx.createRadialGradient(irisCx, irisCy, pupilRadius, irisCx, irisCy, irisRadius);
      irisBodyGrad.addColorStop(0, "#083344");
      irisBodyGrad.addColorStop(0.25, "#0891b2");
      irisBodyGrad.addColorStop(0.55, "#0284c7");
      irisBodyGrad.addColorStop(0.8, "#4f46e5");
      irisBodyGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = irisBodyGrad;
      ctx.beginPath();
      ctx.arc(irisCx, irisCy, irisRadius * 0.97, 0, Math.PI * 2);
      ctx.fill();

      // 140+ Radial Iris Striae (Fibrous texture)
      striae.forEach((st) => {
        const cos = Math.cos(st.angle + time * 0.04);
        const sin = Math.sin(st.angle + time * 0.04);
        const rStart = pupilRadius * 1.05;
        const rEnd = pupilRadius + (irisRadius - pupilRadius) * st.lenFactor;

        ctx.beginPath();
        ctx.moveTo(irisCx + cos * rStart, irisCy + sin * rStart);
        ctx.lineTo(irisCx + cos * rEnd, irisCy + sin * rEnd);

        let strokeCol;
        if (st.colorType === 0) strokeCol = `rgba(34, 211, 238, ${st.alpha * 0.75})`;
        else if (st.colorType === 1) strokeCol = `rgba(56, 189, 248, ${st.alpha * 0.65})`;
        else if (st.colorType === 2) strokeCol = `rgba(168, 85, 247, ${st.alpha * 0.6})`;
        else strokeCol = `rgba(255, 255, 255, ${st.alpha * 0.4})`;

        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Inner Collarette Ring
      ctx.strokeStyle = "rgba(34, 211, 238, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(irisCx, irisCy, pupilRadius * 1.6, 0, Math.PI * 2);
      ctx.stroke();

      // Deep Black Pupil with Subtle Glow
      ctx.fillStyle = "#010409";
      ctx.beginPath();
      ctx.arc(irisCx, irisCy, pupilRadius, 0, Math.PI * 2);
      ctx.fill();

      // Pupil Aperture Ring
      ctx.strokeStyle = "rgba(6, 182, 212, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(irisCx, irisCy, pupilRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Specular Corneal Light Reflections (Glossy 3D shine)
      const specGrad1 = ctx.createRadialGradient(
        irisCx - irisRadius * 0.32,
        irisCy - irisRadius * 0.32,
        1,
        irisCx - irisRadius * 0.32,
        irisCy - irisRadius * 0.32,
        irisRadius * 0.22
      );
      specGrad1.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      specGrad1.addColorStop(0.5, "rgba(34, 211, 238, 0.5)");
      specGrad1.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = specGrad1;
      ctx.beginPath();
      ctx.arc(irisCx - irisRadius * 0.32, irisCy - irisRadius * 0.32, irisRadius * 0.22, 0, Math.PI * 2);
      ctx.fill();

      const specGrad2 = ctx.createRadialGradient(
        irisCx + irisRadius * 0.26,
        irisCy + irisRadius * 0.24,
        0.5,
        irisCx + irisRadius * 0.26,
        irisCy + irisRadius * 0.24,
        irisRadius * 0.12
      );
      specGrad2.addColorStop(0, "rgba(255, 255, 255, 0.7)");
      specGrad2.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = specGrad2;
      ctx.beginPath();
      ctx.arc(irisCx + irisRadius * 0.26, irisCy + irisRadius * 0.24, irisRadius * 0.12, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore(); // end eye clip

      // -----------------------------------------------------------------
      // 5. Eyelid Contours & Eyelashes vector glow
      // -----------------------------------------------------------------
      // Glowing Eyelid Outlines
      ctx.strokeStyle = "rgba(34, 211, 238, 0.75)";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#06b6d4";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      // Upper Lid
      ctx.moveTo(pOuter.x, pOuter.y);
      ctx.bezierCurveTo(
        cx - eyeWidth * 0.22, topPeakY,
        cx + eyeWidth * 0.22, topPeakY,
        pInner.x, pInner.y
      );
      ctx.stroke();

      // Lower Lid
      ctx.strokeStyle = "rgba(139, 92, 246, 0.7)";
      ctx.shadowColor = "#8b5cf6";
      ctx.beginPath();
      ctx.moveTo(pInner.x, pInner.y);
      ctx.bezierCurveTo(
        cx + eyeWidth * 0.22, btmPeakY,
        cx - eyeWidth * 0.22, btmPeakY,
        pOuter.x, pOuter.y
      );
      ctx.stroke();
      ctx.shadowBlur = 0; // reset shadow

      // -----------------------------------------------------------------
      // 6. 68-Point Facial Landmark Mesh Overlay (Dlib 36-41 + Eyebrows)
      // -----------------------------------------------------------------
      // Standard landmark positions based on current eye geometry
      const landmarks = [
        { id: 36, x: pOuter.x, y: pOuter.y, label: "P36" }, // Outer canthus
        { id: 37, x: cx - eyeWidth * 0.24, y: topPeakY + eyeHeight * 0.08, label: "P37" }, // Upper lid outer
        { id: 38, x: cx + eyeWidth * 0.16, y: topPeakY + eyeHeight * 0.05, label: "P38" }, // Upper lid inner
        { id: 39, x: pInner.x, y: pInner.y, label: "P39" }, // Inner canthus
        { id: 40, x: cx + eyeWidth * 0.16, y: btmPeakY - eyeHeight * 0.06, label: "P40" }, // Lower lid inner
        { id: 41, x: cx - eyeWidth * 0.24, y: btmPeakY - eyeHeight * 0.09, label: "P41" }, // Lower lid outer
      ];

      // Eyebrow guides (Points 17-21)
      const browY = topPeakY - eyeHeight * 0.38;
      const browPoints = [
        { x: cx - eyeWidth * 0.44, y: browY + 8 },
        { x: cx - eyeWidth * 0.22, y: browY - 4 },
        { x: cx, y: browY - 6 },
        { x: cx + eyeWidth * 0.24, y: browY },
        { x: cx + eyeWidth * 0.42, y: browY + 12 },
      ];

      // Draw eyebrow landmark line
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(browPoints[0].x, browPoints[0].y);
      for (let i = 1; i < browPoints.length; i++) {
        ctx.lineTo(browPoints[i].x, browPoints[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      browPoints.forEach((bp) => {
        ctx.fillStyle = "rgba(148, 163, 184, 0.6)";
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw Landmark Connecting Mesh
      ctx.strokeStyle = "rgba(6, 182, 212, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(landmarks[0].x, landmarks[0].y);
      for (let i = 1; i < landmarks.length; i++) {
        ctx.lineTo(landmarks[i].x, landmarks[i].y);
      }
      ctx.closePath();
      ctx.stroke();

      // EAR vertical measurement lines: P37-P41 and P38-P40
      ctx.strokeStyle = "rgba(16, 185, 129, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      // Vector 1 (P37 to P41)
      ctx.beginPath();
      ctx.moveTo(landmarks[1].x, landmarks[1].y);
      ctx.lineTo(landmarks[5].x, landmarks[5].y);
      ctx.stroke();
      // Vector 2 (P38 to P40)
      ctx.beginPath();
      ctx.moveTo(landmarks[2].x, landmarks[2].y);
      ctx.lineTo(landmarks[4].x, landmarks[4].y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Landmark Nodes
      landmarks.forEach((lm) => {
        // Distance to laser beam
        const laserX = width * laserPos;
        const distToLaser = Math.abs(lm.x - laserX);
        const isLaserExcited = distToLaser < 22;

        const nodeRadius = isLaserExcited ? 4.5 : 3;
        ctx.fillStyle = isLaserExcited ? "#ffffff" : "#22d3ee";
        ctx.shadowColor = isLaserExcited ? "#22d3ee" : "transparent";
        ctx.shadowBlur = isLaserExcited ? 10 : 0;

        ctx.beginPath();
        ctx.arc(lm.x, lm.y, nodeRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isLaserExcited ? "#06b6d4" : "rgba(255,255,255,0.7)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(lm.x, lm.y, nodeRadius + 2.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowBlur = 0;

        // Landmark ID tag
        if (eyeWidth > 280) {
          ctx.fillStyle = isLaserExcited ? "#22d3ee" : "rgba(148, 163, 184, 0.75)";
          ctx.font = "9px monospace";
          ctx.fillText(lm.label, lm.x + 6, lm.y - 4);
        }
      });

      // -----------------------------------------------------------------
      // 7. Sweeping Laser Scanline Beam
      // -----------------------------------------------------------------
      const laserX = width * laserPos;
      const laserGrad = ctx.createLinearGradient(laserX - 25, 0, laserX + 25, 0);
      laserGrad.addColorStop(0, "rgba(6, 182, 212, 0)");
      laserGrad.addColorStop(0.4, "rgba(6, 182, 212, 0.18)");
      laserGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.85)");
      laserGrad.addColorStop(0.6, "rgba(6, 182, 212, 0.18)");
      laserGrad.addColorStop(1, "rgba(6, 182, 212, 0)");

      ctx.fillStyle = laserGrad;
      ctx.fillRect(laserX - 25, 0, 50, height);

      // Bright laser core beam
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(laserX, 0);
      ctx.lineTo(laserX, height);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // -----------------------------------------------------------------
      // 8. Corner Tech Brackets ┌ ┐ └ ┘
      // -----------------------------------------------------------------
      const bMargin = 10;
      const bLen = 16;
      ctx.strokeStyle = "rgba(34, 211, 238, 0.8)";
      ctx.lineWidth = 2;

      // Top-Left ┌
      ctx.beginPath();
      ctx.moveTo(bMargin, bMargin + bLen);
      ctx.lineTo(bMargin, bMargin);
      ctx.lineTo(bMargin + bLen, bMargin);
      ctx.stroke();

      // Top-Right ┐
      ctx.beginPath();
      ctx.moveTo(width - bMargin - bLen, bMargin);
      ctx.lineTo(width - bMargin, bMargin);
      ctx.lineTo(width - bMargin, bMargin + bLen);
      ctx.stroke();

      // Bottom-Left └
      ctx.beginPath();
      ctx.moveTo(bMargin, height - bMargin - bLen);
      ctx.lineTo(bMargin, height - bMargin);
      ctx.lineTo(bMargin + bLen, height - bMargin);
      ctx.stroke();

      // Bottom-Right ┘
      ctx.beginPath();
      ctx.moveTo(width - bMargin - bLen, height - bMargin);
      ctx.lineTo(width - bMargin, height - bMargin);
      ctx.lineTo(width - bMargin, height - bMargin - bLen);
      ctx.stroke();

      ctx.restore();
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      if (container) {
        container.removeEventListener("mousemove", handleMouseMove);
        container.removeEventListener("mouseleave", handleMouseLeave);
      }
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [interactive, triggerBlink]);

  return (
    <div
      ref={containerRef}
      onClick={triggerBlink}
      title="Click to trigger simulated live-blink verification"
      className={`relative select-none overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#030712] shadow-[0_12px_40px_rgba(6,182,212,0.18)] cursor-pointer group ${className}`}
    >
      {/* 60 FPS HTML5 Canvas Engine */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Top HUD Telemetry Overlay */}
      {showTelemetry && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/60 border border-cyan-500/30 backdrop-blur-md text-cyan-300">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
            <span className="font-semibold tracking-wider">68-PT LANDMARK LOCK</span>
          </div>

          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/60 border border-emerald-500/30 backdrop-blur-md text-emerald-300">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            <span>ANTI-SPOOF: {livenessScore}%</span>
          </div>
        </div>
      )}

      {/* Bottom HUD Telemetry Overlay */}
      {showTelemetry && (
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-black/70 border border-cyan-500/40 backdrop-blur-md text-cyan-200">
            <Crosshair className="h-3 w-3 text-cyan-400 animate-spin" style={{ animationDuration: "12s" }} />
            <span>
              EAR: <strong className="text-white">{earValue.toFixed(3)}</strong>
            </span>
            <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
              blinkState === "BLINKING" 
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" 
                : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
            }`}>
              {blinkState === "BLINKING" ? "BLINK TRANSITION" : "LIVE TISSUE PASS"}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md bg-black/60 border border-purple-500/30 backdrop-blur-md text-purple-300">
            <Zap className="h-3 w-3 text-purple-400" />
            <span>CLICK TO TEST BLINK</span>
          </div>
        </div>
      )}

      {/* Interactive hover hint */}
      <div className="pointer-events-none absolute inset-0 bg-cyan-400/0 group-hover:bg-cyan-400/[0.02] transition-colors" />
    </div>
  );
}

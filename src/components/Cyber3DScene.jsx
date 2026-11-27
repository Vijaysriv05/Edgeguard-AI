import { useEffect, useRef } from "react";

/**
 * Cyber3DScene — High-performance, zero-dependency 3D canvas visualizer.
 * Renders an interactive, rotating holographic sensor-fusion core with
 * orbital particle rings, pulsing data packets, and depth-shaded 3D geometry.
 */
export function Cyber3DScene({
  className = "",
  theme = "dark",
  interactive = true,
  variant = "fusion", // "fusion" | "shield" | "minimal"
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId;
    let width = 0;
    let height = 0;
    let isVisible = true;

    // Mouse tilt tracking
    let targetRotX = 0;
    let targetRotY = 0;
    let rotX = 0.2;
    let rotY = 0;

    const handleMouseMove = (e) => {
      if (!interactive) return;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      targetRotY = x * 1.2;
      targetRotX = -y * 1.2;
    };

    const handleMouseLeave = () => {
      targetRotX = 0;
      targetRotY = 0;
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });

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

    // Pause when off-screen to preserve performance
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    intersectionObserver.observe(canvas);

    // Generate 3D Vertices for a futuristic geodesic/polyhedral sphere
    const nodeCount = 38;
    const nodes = [];
    for (let i = 0; i < nodeCount; i++) {
      const phi = Math.acos(-1 + (2 * i) / nodeCount);
      const theta = Math.sqrt(nodeCount * Math.PI) * phi;
      const r = 110 + (Math.sin(i * 3) * 12);
      nodes.push({
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.cos(phi),
        z: r * Math.sin(phi) * Math.sin(theta),
        baseX: r * Math.sin(phi) * Math.cos(theta),
        baseY: r * Math.cos(phi),
        baseZ: r * Math.sin(phi) * Math.sin(theta),
        pulseOffset: Math.random() * Math.PI * 2,
        size: 2.2 + Math.random() * 2.5,
        color: i % 3 === 0 ? "#06b6d4" : i % 3 === 1 ? "#8b5cf6" : "#3b82f6",
      });
    }

    // Outer orbital rings
    const ringParticles = [];
    const ringCount = 45;
    for (let i = 0; i < ringCount; i++) {
      const angle = (i / ringCount) * Math.PI * 2;
      const r = 165 + (Math.random() - 0.5) * 20;
      ringParticles.push({
        angle,
        radius: r,
        speed: 0.006 + Math.random() * 0.008,
        y: (Math.random() - 0.5) * 35,
        size: 1.5 + Math.random() * 2,
        color: Math.random() > 0.5 ? "#22d3ee" : "#c084fc",
      });
    }

    // Data packet signals travelling across links
    const packets = [
      { from: 0, to: 8, progress: 0, speed: 0.015, color: "#22d3ee" },
      { from: 5, to: 16, progress: 0.3, speed: 0.012, color: "#a855f7" },
      { from: 12, to: 24, progress: 0.7, speed: 0.018, color: "#38bdf8" },
      { from: 19, to: 31, progress: 0.5, speed: 0.014, color: "#10b981" },
    ];

    let t = 0;

    const render = () => {
      animId = requestAnimationFrame(render);
      if (!isVisible || width === 0 || height === 0) return;

      t += 0.012;

      // Smooth mouse damping
      rotX += (targetRotX - rotX) * 0.05;
      rotY += (targetRotY - rotY) * 0.05;

      const autoSpin = t * 0.35;
      const currentRotY = rotY + autoSpin;
      const currentRotX = rotX + Math.sin(t * 0.4) * 0.12;

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const fov = 380;

      // 3D Rotation Math
      const cosY = Math.cos(currentRotY);
      const sinY = Math.sin(currentRotY);
      const cosX = Math.cos(currentRotX);
      const sinX = Math.sin(currentRotX);

      const project = (x, y, z) => {
        // Rotate Y
        const x1 = x * cosY - z * sinY;
        const z1 = z * cosY + x * sinY;
        // Rotate X
        const y2 = y * cosX - z1 * sinX;
        const z2 = z1 * cosX + y * sinX;

        const scale = fov / (fov + z2 + 200);
        return {
          px: cx + x1 * scale,
          py: cy + y2 * scale,
          scale,
          z: z2,
        };
      };

      // Project all nodes
      const projectedNodes = nodes.map((node) => {
        const pulse = Math.sin(t * 2 + node.pulseOffset) * 4;
        const currentR = 1 + pulse * 0.02;
        const p = project(node.baseX * currentR, node.baseY * currentR, node.baseZ * currentR);
        return { ...node, ...p };
      });

      // Sort by depth (painters algorithm)
      projectedNodes.sort((a, b) => b.z - a.z);

      // Draw subtle holographic core glow
      const coreGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 140);
      coreGrad.addColorStop(0, "rgba(6, 182, 212, 0.22)");
      coreGrad.addColorStop(0.4, "rgba(139, 92, 246, 0.12)");
      coreGrad.addColorStop(0.8, "rgba(59, 130, 246, 0.04)");
      coreGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 140, 0, Math.PI * 2);
      ctx.fill();

      // Draw connecting lines between close nodes
      ctx.lineWidth = 1;
      for (let i = 0; i < projectedNodes.length; i++) {
        for (let j = i + 1; j < projectedNodes.length; j++) {
          const na = projectedNodes[i];
          const nb = projectedNodes[j];
          const dx = na.px - nb.px;
          const dy = na.py - nb.py;
          const dist = Math.hypot(dx, dy);

          if (dist < 72) {
            const alpha = Math.max(0, 1 - dist / 72) * 0.28 * Math.min(na.scale, nb.scale);
            ctx.strokeStyle = `rgba(34, 211, 238, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(na.px, na.py);
            ctx.lineTo(nb.px, nb.py);
            ctx.stroke();
          }
        }
      }

      // Draw active packets along links
      packets.forEach((pkt) => {
        pkt.progress = (pkt.progress + pkt.speed) % 1;
        const nA = projectedNodes[pkt.from % projectedNodes.length];
        const nB = projectedNodes[pkt.to % projectedNodes.length];
        if (nA && nB) {
          const px = nA.px + (nB.px - nA.px) * pkt.progress;
          const py = nA.py + (nB.py - nA.py) * pkt.progress;
          const glow = ctx.createRadialGradient(px, py, 1, px, py, 6);
          glow.addColorStop(0, pkt.color);
          glow.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw nodes with depth shading and glowing halos
      projectedNodes.forEach((node) => {
        const radius = Math.max(1, node.size * node.scale);
        const alpha = Math.max(0.2, Math.min(1, (node.scale - 0.4) * 1.8));

        // Node Glow halo
        const halo = ctx.createRadialGradient(
          node.px,
          node.py,
          0.5,
          node.px,
          node.py,
          radius * 3.5
        );
        halo.addColorStop(0, `${node.color}`);
        halo.addColorStop(0.5, `${node.color}55`);
        halo.addColorStop(1, "rgba(0,0,0,0)");

        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(node.px, node.py, radius * 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Node core
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(node.px, node.py, radius * 0.65, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw orbital ring particles with inclined perspective
      ringParticles.forEach((p) => {
        p.angle += p.speed;
        const ringX = Math.cos(p.angle) * p.radius;
        const ringZ = Math.sin(p.angle) * p.radius;
        // Tilt ring by 45 degrees
        const tiltedY = p.y + ringZ * 0.35;
        const tiltedZ = ringZ * 0.85;

        const proj = project(ringX, tiltedY, tiltedZ);
        if (proj.scale > 0) {
          const pRadius = p.size * proj.scale;
          const alpha = Math.max(0.15, Math.min(0.9, (proj.scale - 0.35) * 2));
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(proj.px, proj.py, pRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      });
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("mousemove", handleMouseMove);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [interactive, theme, variant]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-grab active:cursor-grabbing"
      />
    </div>
  );
}

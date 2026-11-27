import { useRef, useState } from "react";

/**
 * Tilt3DCard — High-end 3D tilt card with dynamic multi-angle specular glare,
 * perspective depth, and smooth spring reset.
 */
function Tilt3DCard({
  children,
  className = "",
  maxTiltDeg = 6,
  glareColor = "rgba(34, 211, 238, 0.18)",
  perspective = 1100,
  scale = 1.018,
}) {
  const cardRef = useRef(null);
  const [transformStyle, setTransformStyle] = useState(
    `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`
  );
  const [glarePos, setGlarePos] = useState({
    x: 50,
    y: 50,
    visible: false,
    angle: 45,
  });

  const handleMouseMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    const rotY = (px - 0.5) * 2 * maxTiltDeg;
    const rotX = (0.5 - py) * 2 * maxTiltDeg;

    // Angle of light from mouse position
    const angle = Math.atan2(py - 0.5, px - 0.5) * (180 / Math.PI) + 90;

    setTransformStyle(
      `perspective(${perspective}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(${scale}, ${scale}, ${scale})`
    );
    setGlarePos({
      x: px * 100,
      y: py * 100,
      visible: true,
      angle,
    });
  };

  const handleMouseLeave = () => {
    setTransformStyle(
      `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`
    );
    setGlarePos((prev) => ({ ...prev, visible: false }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: transformStyle,
        transformStyle: "preserve-3d",
      }}
      className={`relative transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      {/* Specular Glare & Iridescent Edge Light */}
      {glarePos.visible && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200 z-20"
            style={{
              background: `radial-gradient(380px circle at ${glarePos.x}% ${glarePos.y}%, ${glareColor}, rgba(139, 92, 246, 0.08) 40%, transparent 72%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200 z-10 opacity-70"
            style={{
              boxShadow: `inset 0 0 20px rgba(34, 211, 238, 0.12)`,
            }}
          />
        </>
      )}
      {children}
    </div>
  );
}

export { Tilt3DCard };

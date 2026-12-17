"use client";

import LightRays from "@/components/LightRays";

export function GlobalBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0D1B2A] select-none"
    >
      {/* Layer 1: Deep Navy & Slate ambient gradient fallback when WebGL2 is unavailable */}
      <div className="reqwise-light-rays-fallback absolute inset-0" />

      {/* Layer 2: Single persistent React Bits WebGL2 LightRays canvas */}
      <LightRays
        className="h-full w-full"
        raysOrigin="top-center"
        raysColor="#D4C4A8"
        raysSpeed={0.45}
        lightSpread={0.5}
        rayLength={2.7}
        rayDensity={0.95}
        raySharpness={0.42}
        glow={0.42}
        haze={0.22}
        atmosphere={0.58}
        intensity={0.62}
        fadeDistance={1.25}
        saturation={0.78}
        followMouse={true}
        mouseInfluence={0.05}
        pulsating={false}
        cursorShadow={false}
        clickPulse={false}
        noiseAmount={0}
        distortion={0}
        intro={true}
        opacity={0.34}
        maxDevicePixelRatio={1.5}
      />

      {/* Layer 3: Deep Navy edge vignette keeping surface contrast calm and balanced */}
      <div className="reqwise-light-rays-vignette absolute inset-0" />
    </div>
  );
}

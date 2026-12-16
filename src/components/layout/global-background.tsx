"use client";

import LightRays from "@/components/LightRays";

export function GlobalBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#070A09] select-none"
    >
      {/* Layer 1: Deep obsidian ambient gradient fallback when WebGL2 is unavailable */}
      <div className="reqwise-light-rays-fallback absolute inset-0" />

      {/* Layer 2: Single persistent React Bits WebGL2 LightRays canvas */}
      <LightRays
        className="h-full w-full"
        raysOrigin="top-center"
        raysColor="#39DFA0"
        raysSpeed={0.55}
        lightSpread={0.48}
        rayLength={2.8}
        rayDensity={1.05}
        raySharpness={0.44}
        glow={0.46}
        haze={0.18}
        atmosphere={0.55}
        intensity={0.76}
        fadeDistance={1.25}
        saturation={1}
        followMouse={true}
        mouseInfluence={0.06}
        pulsating={false}
        cursorShadow={false}
        clickPulse={false}
        noiseAmount={0}
        distortion={0}
        intro={true}
        opacity={0.48}
        maxDevicePixelRatio={1.5}
      />

      {/* Layer 3: Deep obsidian edge vignette keeping background rich dark */}
      <div className="reqwise-light-rays-vignette absolute inset-0" />
    </div>
  );
}

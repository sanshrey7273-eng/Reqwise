import { ReqwiseLogo } from "@/components/brand/reqwise-logo";

export default function HackathonLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Reqwise Hackathon Showcase"
      className="flex min-h-screen flex-col items-center justify-center bg-transparent px-6"
    >
      <div className="relative flex w-full max-w-md flex-col items-center gap-5 rounded-3xl border border-[#415A77]/40 bg-[#1B263B]/88 p-8 shadow-[0_30px_90px_-30px_rgba(5,11,20,0.85)] backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-1/2 h-28 w-64 -translate-x-1/2 rounded-full bg-[#D4C4A8]/14 blur-2xl"
        />
        <div className="relative z-10 animate-pulse">
          <ReqwiseLogo href="" size="lg" />
        </div>
        <div className="relative z-10 flex items-center gap-2 rounded-full border border-[#D4C4A8]/30 bg-[#0D1B2A]/85 px-3 py-1 font-mono text-[10.5px] tracking-[0.14em] text-[#D4C4A8] uppercase">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#D4C4A8]" />
          Loading Hackathon Story
        </div>
        <div className="relative z-10 h-[2px] w-full overflow-hidden rounded-full bg-[#415A77]/35">
          <div className="h-full w-1/2 animate-[pulse_1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-transparent via-[#D4C4A8] to-transparent" />
        </div>
        <span className="sr-only">Loading Hackathon Showcase...</span>
      </div>
    </div>
  );
}

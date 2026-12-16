import { ReqwiseLogo } from "@/components/brand/reqwise-logo";

export default function HackathonLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Reqwise Hackathon Showcase"
      className="flex min-h-screen flex-col items-center justify-center bg-transparent px-6"
    >
      <div className="relative flex w-full max-w-md flex-col items-center gap-5 rounded-3xl border border-[#36E6A0]/20 bg-[#0A0E0C]/85 p-8 shadow-[0_30px_90px_-30px_rgba(54,230,160,0.28)] backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-1/2 h-28 w-64 -translate-x-1/2 rounded-full bg-[#36E6A0]/15 blur-2xl"
        />
        <div className="relative z-10 animate-pulse">
          <ReqwiseLogo href="" size="lg" />
        </div>
        <div className="relative z-10 flex items-center gap-2 rounded-full border border-[#36E6A0]/25 bg-[#10221A]/80 px-3 py-1 font-mono text-[10.5px] tracking-[0.14em] text-[#36E6A0] uppercase">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#36E6A0]" />
          Loading Hackathon Story
        </div>
        <div className="relative z-10 h-[2px] w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div className="h-full w-1/2 animate-[pulse_1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-transparent via-[#36E6A0] to-transparent" />
        </div>
        <span className="sr-only">Loading Hackathon Showcase...</span>
      </div>
    </div>
  );
}

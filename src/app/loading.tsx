import { ReqwiseLogo } from "@/components/brand/reqwise-logo";

export default function RootLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Reqwise"
      className="flex min-h-screen flex-col items-center justify-center bg-transparent px-6"
    >
      <div className="relative flex flex-col items-center gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-24 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D4C4A8]/12 blur-2xl"
        />
        <div className="relative z-10 animate-pulse">
          <ReqwiseLogo href="" size="lg" />
        </div>
        <div className="relative z-10 h-[2px] w-44 overflow-hidden rounded-full bg-[#415A77]/35">
          <div className="h-full w-1/2 animate-[pulse_1.1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-transparent via-[#D4C4A8]/85 to-transparent" />
        </div>
        <span className="sr-only">Loading page...</span>
      </div>
    </div>
  );
}

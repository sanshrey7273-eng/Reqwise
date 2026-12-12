import { CheckCircle2, FileText, HelpCircle, XCircle } from "lucide-react";

export function ProductPreview() {
  return (
    <div className="relative mx-auto mt-12 max-w-5xl">
      {/* Controlled emerald ambient glow matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 -top-8 bottom-8 -z-10 rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(22,211,100,0.18)_0%,rgba(7,92,50,0.08)_45%,transparent_75%)] blur-2xl"
      />

      <div className="overflow-hidden rounded-2xl border border-[#272B29] bg-[#0E1010] shadow-[0_32px_80px_-24px_rgba(0,0,0,0.85)]">
        {/* Window bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#272B29] bg-[#141616] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#272B29]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#272B29]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#272B29]" />
            <span className="ml-2 font-mono text-[11px] text-[#71717A]">
              /workspace/new
            </span>
          </div>
          <span className="rounded-full border border-[#272B29] bg-[#0E1010] px-2.5 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
            Illustrative Preview · Sample Data
          </span>
        </div>

        {/* Split-pane preview mirroring real Reqwise workspace */}
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-12">
          {/* Left: Original Client Request with highlights */}
          <div className="space-y-3 rounded-xl border border-[#272B29] bg-[#141616] p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F4F5]">
                Original Client Request
              </span>
              <span className="text-[11px] text-[#71717A]">Untouched</span>
            </div>

            <p className="rounded-lg border border-[#272B29] bg-[#0E1010] p-3.5 text-sm leading-7 text-[#F4F4F5]">
              Build a{" "}
              <mark className="rounded-xs border-b-2 border-[#F5B942] bg-[#F5B942]/20 px-1 text-[#F4F4F5]">
                modern
              </mark>{" "}
              <mark className="rounded-xs border-b-2 border-[#16D364] bg-[#16D364]/20 px-1 text-[#F4F4F5]">
                website for my clothing business
              </mark>{" "}
              <mark className="rounded-xs border-b-2 border-[#16D364] bg-[#16D364]/20 px-1 text-[#F4F4F5]">
                with login
              </mark>
              .{" "}
              <mark className="rounded-xs border-b-2 border-[#16D364] bg-[#16D364]/20 px-1 text-[#F4F4F5]">
                No payment gateway
              </mark>
              . Need it{" "}
              <mark className="rounded-xs border-b-2 border-[#F5B942] bg-[#F5B942]/20 px-1 text-[#F4F4F5]">
                ASAP
              </mark>
              .
            </p>

            <div className="flex flex-wrap gap-3 text-[11px] text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#16D364]" />
                Confirmed evidence
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F5B942]" />
                Unclear phrase
              </span>
            </div>

            <div className="rounded-lg border border-[#272B29] bg-[#0E1010] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA]">
                <FileText className="h-3.5 w-3.5 text-[#16D364]" aria-hidden="true" />
                Draft Brief Snapshot
              </div>
              <dl className="mt-2 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#71717A]">Exclusions:</dt>
                  <dd className="font-medium text-[#F4F4F5]">No payment gateway</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#71717A]">Timeline:</dt>
                  <dd className="text-[#F5B942]">To be confirmed</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#71717A]">Content owner:</dt>
                  <dd className="text-[#F5B942]">To be confirmed</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Right: Summary & Classifications */}
          <div className="space-y-3 lg:col-span-7">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#16D364]/35 bg-[#141616] p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#16D364]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Confirmed
                </div>
                <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">3</p>
              </div>
              <div className="rounded-xl border border-[#F5B942]/35 bg-[#141616] p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#F5B942]">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Unclear
                </div>
                <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">2</p>
              </div>
              <div className="rounded-xl border border-[#EF6464]/35 bg-[#141616] p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#EF6464]">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Missing
                </div>
                <p className="mt-1 text-xl font-semibold text-[#F4F4F5]">4</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="rounded-xl border border-[#272B29] bg-[#141616] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-[#16D364]/40 bg-[#16D364]/15 px-2 py-0.5 text-[11px] font-semibold text-[#16D364]">
                    Confirmed · Exclusion
                  </span>
                  <span className="font-mono text-[11px] text-[#71717A]">
                    chars 60–78
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-[#F4F4F5]">
                  Payment gateway explicitly excluded
                </p>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Quote: &ldquo;No payment gateway&rdquo; — blocked from
                  deliverables checklist.
                </p>
              </div>

              <div className="rounded-xl border border-[#272B29] bg-[#141616] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-[#F5B942]/40 bg-[#F5B942]/15 px-2 py-0.5 text-[11px] font-semibold text-[#F5B942]">
                    Unclear · Timeline
                  </span>
                  <span className="font-mono text-[11px] text-[#71717A]">
                    chars 88–92
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-[#F4F4F5]">
                  ASAP delivery lacks target date
                </p>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Flagged for HIGH-priority client clarification question.
                </p>
              </div>

              <div className="rounded-xl border border-[#272B29] bg-[#141616] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-[#EF6464]/40 bg-[#EF6464]/15 px-2 py-0.5 text-[11px] font-semibold text-[#EF6464]">
                    Missing · Pages &amp; Content Ownership
                  </span>
                  <span className="text-[11px] text-[#71717A]">
                    No fabricated quote
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-[#F4F4F5]">
                  Required pages &amp; asset supplier not specified
                </p>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Marked &ldquo;To be confirmed&rdquo; in brief instead of
                  silently guessed.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

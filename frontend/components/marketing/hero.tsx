import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProgressBar } from "@/components/common/progress-bar";
import { cn } from "@/lib/utils";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as React.CSSProperties;
const pill = "focus-ring inline-flex items-center justify-center gap-2 rounded-full font-bold text-ink transition-colors";

/** Example "Continue learning" card (lesson 2 of 10). Illustration only. */
function ContinueCard() {
  return (
    <figure style={delay(250)} className="anim-rise w-full rounded-3xl border border-sky bg-surface p-8 shadow-card">
      <figcaption className="sr-only">Example of the Continue learning card a learner sees</figcaption>

      <div className="flex items-center gap-4">
        <span
          aria-hidden
          lang="ko"
          className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-[28px] font-bold text-ink"
        >
          가
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-text-muted">Continue learning</p>
          <p className="text-[13px] font-bold text-ink">Course 02 · Basic Korean grammar</p>
        </div>
      </div>

      <p className="mt-6 text-[24px] leading-tight font-bold text-ink">
        <span lang="ko">은/는</span>, topic and contrast
      </p>

      <div className="mt-5 flex items-center justify-between text-[13px]">
        <span className="text-text">Lesson 2 of 10</span>
        <span className="font-bold text-ink">10%</span>
      </div>
      <ProgressBar value={10} label="Course progress, example" className="mt-2 h-2.5" />

      <Link href="/register" className={cn(pill, "mt-7 h-[52px] w-full bg-brand-soft text-[16px] hover:bg-brand/45")}>
        Continue <ArrowRight className="size-4" aria-hidden />
      </Link>
    </figure>
  );
}

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="bg-hero-gradient">
      <div className="mx-auto grid max-w-[1232px] items-center gap-12 px-4 pt-16 pb-20 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-24 lg:pt-24 lg:pb-28">
        <div>
          <h1
            id="hero-title"
            className="anim-rise max-w-[600px] text-[42px] leading-[1.08] font-bold tracking-tight text-balance text-ink sm:text-[54px] lg:text-[58px]"
          >
            Learn Korean, one clear step at a time.
          </h1>
          <p style={delay(100)} className="anim-rise mt-6 max-w-[460px] text-[18px] leading-relaxed text-text">
            Short lessons written by teachers, graded readings, and an AI tutor that explains from your own course.
          </p>
          <div style={delay(180)} className="anim-rise mt-9 flex flex-wrap gap-3">
            <Link href="/register" className={cn(pill, "h-14 bg-brand-soft px-8 text-[16px] hover:bg-brand/45")}>
              Start learning
            </Link>
            <Link href="/learning-paths" className={cn(pill, "h-14 border border-sky bg-surface px-8 text-[16px] hover:bg-pale")}>
              See a lesson
            </Link>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[440px]">
          <ContinueCard />
        </div>
      </div>
    </section>
  );
}

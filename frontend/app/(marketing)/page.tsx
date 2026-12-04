import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Faq } from "@/components/marketing/faq";
import { FlashcardDemo } from "@/components/marketing/flashcard-demo";
import { HangulExplorer } from "@/components/marketing/hangul-explorer";
import { Hero } from "@/components/marketing/hero";
import { LearningPathVisual } from "@/components/marketing/learning-path-visual";
import { TeacherWorkflow } from "@/components/marketing/publish-demo";
import { ReadingDemo } from "@/components/marketing/reading-demo";
import { SiteHeader } from "@/components/marketing/site-header";
import { RevealOnScroll } from "@/components/marketing/reveal-on-scroll";
import { TutorDemo } from "@/components/marketing/tutor-demo";
import { BackToTop } from "@/components/marketing/back-to-top";
import { cn } from "@/lib/utils";

/** Stagger offset for `.anim-rise` / `[data-reveal]` elements. */
const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as React.CSSProperties;

const pill =
  "focus-ring inline-flex items-center justify-center rounded-full font-bold text-ink transition-colors";

const LEVELS = [
  { level: 1, ko: "자기소개", en: "Introducing myself", h: "lg:h-[190px]", tone: "bg-bg-3 border-pale" },
  { level: 2, ko: "카페에서", en: "At the cafe", h: "lg:h-[230px]", tone: "bg-pale/60 border-transparent" },
  { level: 3, ko: "한국의 사계절", en: "The four seasons of Korea", h: "lg:h-[270px]", tone: "bg-pale border-transparent" },
  { level: 4, ko: "시장 구경", en: "Visiting a traditional market", h: "lg:h-[310px]", tone: "bg-sky/80 border-transparent" },
  { level: 5, ko: "한옥 마을 여행", en: "A trip to a hanok village", h: "lg:h-[350px]", tone: "bg-sky border-transparent" },
  { level: 6, ko: "디지털 시대의 독서", en: "Reading in the digital age", h: "lg:h-[390px]", tone: "bg-brand-soft/80 border-transparent" },
];

function SectionHeading({ id, title, children, center }: { id: string; title: React.ReactNode; children?: React.ReactNode; center?: boolean }) {
  return (
    <div data-reveal className={cn("mb-10", center && "text-center")}>
      <h2 id={id} className="text-[32px] leading-tight font-bold text-ink sm:text-[42px]">
        {title}
      </h2>
      {children ? <p className={cn("mt-3 max-w-[600px] text-[17px] leading-relaxed text-text", center && "mx-auto")}>{children}</p> : null}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-dvh overflow-x-hidden bg-bg-3">
      <a href="#main" className="sr-only z-50 rounded-xl bg-surface px-4 py-2 text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <RevealOnScroll />
      <SiteHeader />

      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />

        {/* Path */}
        <section aria-labelledby="path" className="scroll-mt-20 px-4 py-20">
          <div className="mx-auto max-w-[1232px]">
            <SectionHeading id="path" title="Always know your next step" center>
              A sample learner, partway along. The current step is highlighted in cream, and finished steps are marked as
              finished.
            </SectionHeading>
            <LearningPathVisual />
          </div>
        </section>

        {/* Letters */}
        <section aria-labelledby="letters" className="scroll-mt-20 px-4 py-20">
          <div className="mx-auto max-w-[1232px]">
            <SectionHeading id="letters" title="Start with the letters. Tap one.">
              Hangul takes an afternoon to learn. Seven consonants and seven vowels already make hundreds of words.
            </SectionHeading>
            <HangulExplorer />
          </div>
        </section>

        {/* Reading */}
        <section aria-labelledby="reading" className="scroll-mt-20 px-4 py-20">
          <div className="mx-auto max-w-[1232px]">
            <SectionHeading id="reading" title="Then read real Korean, one level at a time">
              Six reading levels, each with texts written for it. Every word is tappable, so you see its meaning at once
              and can save it for review.
            </SectionHeading>
            <ul className="mb-5 grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {LEVELS.map((l, i) => (
                <li key={l.level} data-reveal style={delay(i * 90)} className={cn("flex min-h-[150px] flex-col justify-end rounded-2xl border p-5", l.h, l.tone)}>
                  <p className="text-[12px] font-bold text-ink">Level {l.level}</p>
                  <p lang="ko" className="mt-2 text-[18px] font-bold text-ink">
                    {l.ko}
                  </p>
                  <p className="mt-1.5 text-[12px] text-ink/80">{l.en}</p>
                </li>
              ))}
            </ul>
            <ReadingDemo />
            <p className="mt-3 text-[12px] text-text-muted">Sample reading titles.</p>
          </div>
        </section>

        {/* Practice */}
        <section aria-labelledby="practice" className="px-4 py-20">
          <div className="mx-auto max-w-[1232px]">
            <SectionHeading id="practice" title="Practise until it sticks">
              Flashcards, a daily streak and quizzes bring each lesson back, and show you what to revisit.
            </SectionHeading>
            <div className="grid gap-4 md:grid-cols-3">
              <div data-reveal className="grid">
                <FlashcardDemo />
              </div>
              <div data-reveal style={delay(120)} className="flex min-h-[230px] flex-col justify-between rounded-2xl border border-cream-line bg-cream p-7">
                <p className="text-[14px] font-bold text-amber">Daily streak</p>
                <p>
                  <span className="block text-[80px] leading-none font-bold text-amber">12</span>
                  <span className="text-[14px] font-bold text-amber">days in a row</span>
                </p>
              </div>
              <div data-reveal style={delay(240)} className="flex min-h-[230px] flex-col justify-between rounded-2xl border border-sky bg-pale p-7">
                <p className="text-[14px] font-bold text-ink">Quiz result</p>
                <p>
                  <span className="block text-[64px] leading-none font-bold text-ink">60%</span>
                  <span className="mt-2 block text-[14px] text-text">Sentence structure. Review this next.</span>
                </p>
              </div>
            </div>
            <p className="mt-3 text-[12px] text-text-muted">Example cards. Your own streak and scores come from your real activity.</p>
          </div>
        </section>

        {/* Tutor */}
        <section aria-labelledby="tutor" className="scroll-mt-20 px-4 py-20">
          <div className="mx-auto grid max-w-[1232px] items-center gap-12 lg:grid-cols-[1fr_613px]">
            <div data-reveal>
              <h2 id="tutor" className="max-w-[470px] text-[38px] leading-[1.08] font-bold text-ink sm:text-[46px]">
                Stuck on a rule? Just ask.
              </h2>
              <p className="mt-6 max-w-[450px] text-[18px] leading-relaxed text-text">
                The AI Tutor lives inside every lesson. It knows what you are studying and answers in plain words, from
                your course.
              </p>
              <p className="mt-4 max-w-[460px] text-[15px] leading-relaxed text-text">
                It only explains. It never edits a lesson, and it labels anything it adds on its own.
              </p>
              <Link href="/learning-paths" className={cn(pill, "mt-7 h-[50px] bg-brand-soft px-[26px] text-[14px] hover:bg-brand/45")}>
                Try it in a lesson
              </Link>
            </div>
            <div data-reveal style={delay(150)}>
              <TutorDemo />
            </div>
          </div>
        </section>

        {/* Teachers */}
        <section aria-labelledby="teachers" className="scroll-mt-20 px-4 py-20">
          <div className="mx-auto max-w-[1232px]">
            <div data-reveal className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="mb-3 text-[13px] font-bold tracking-wide text-text-muted uppercase">For teachers</p>
                <h2 id="teachers" className="text-[38px] leading-[1.08] font-bold text-ink sm:text-[46px]">
                  Teachers write it.
                  <br />
                  Teachers publish it.
                </h2>
                <p className="mt-5 max-w-[520px] text-[18px] leading-relaxed text-text">
                  Nothing reaches learners until a teacher publishes it, and you choose what the AI Tutor may explain.
                </p>
              </div>
              <Link href="/admin" className={cn(pill, "h-[50px] shrink-0 self-start bg-brand-soft px-[26px] text-[14px] hover:bg-brand/45 lg:self-auto")}>
                Open the Admin Portal
              </Link>
            </div>
            <div data-reveal style={delay(150)}>
              <TeacherWorkflow />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq" className="px-4 py-20">
          <div className="mx-auto max-w-[900px]">
            <h2 id="faq" data-reveal className="mb-8 text-center text-[32px] font-bold text-ink sm:text-[40px]">
              Questions people ask
            </h2>
            <Faq />
          </div>
        </section>

        {/* CTA */}
        <section aria-labelledby="cta" className="px-4 pt-10 pb-16">
          <div data-reveal className="mx-auto flex max-w-[1200px] flex-col gap-6 rounded-3xl bg-cta-gradient px-8 py-12 sm:px-10 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="cta" className="text-[28px] leading-tight font-bold text-ink sm:text-[40px]">
                Your first lesson is about fifteen minutes.
              </h2>
              <p className="mt-3 text-[17px] text-ink/80">Pick Korean, start the path, and your streak begins today.</p>
            </div>
            <Link href="/register" className={cn(pill, "h-14 shrink-0 self-start bg-surface px-[34px] text-[17px] hover:bg-pale md:self-center")}>
              Start learning
            </Link>
          </div>
        </section>
      </main>

      <footer className="overflow-hidden border-t border-sky bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-9 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-[13px] text-text-muted">
            <Logo size={35} wordmarkClassName="text-[15px]" />
            <span>· Korean lessons written by teachers</span>
          </div>
          <a href="#path" className="focus-ring rounded text-[13px] font-bold text-ink hover:underline">
            Read how the learning path works →
          </a>
        </div>
        <p
          aria-hidden
          className="pointer-events-none mx-auto -mb-6 max-w-[1200px] px-4 text-center text-[64px] leading-none font-bold tracking-tight text-pale select-none sm:text-[120px] lg:text-[188px]"
        >
          ReanHamkke
        </p>
      </footer>

      <BackToTop />
    </div>
  );
}

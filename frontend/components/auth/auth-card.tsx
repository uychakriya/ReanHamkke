import { Logo } from "@/components/brand/logo";

export function AuthCard({ title, description, children, footer }: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-[440px]">
      <div className="mb-6 flex justify-center">
        <Logo size={46} />
      </div>
      <section aria-labelledby="auth-title" className="rounded-2xl border border-sky bg-surface p-7 shadow-card sm:p-8">
        <h1 id="auth-title" className="text-[24px] font-bold text-ink">
          {title}
        </h1>
        {description ? <p className="mt-1.5 text-[14px] text-text-muted">{description}</p> : null}
        <div className="mt-6">{children}</div>
      </section>
      {footer ? <div className="mt-5 text-center text-[14px] text-text">{footer}</div> : null}
    </div>
  );
}

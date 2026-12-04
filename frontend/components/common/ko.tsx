import { cn } from "@/lib/utils";

/** Korean text span — always marks `lang="ko"` so screen readers and fonts treat it correctly. */
export function Ko({ children, className, as: Tag = "span" }: { children: React.ReactNode; className?: string; as?: "span" | "p" | "div" }) {
  return (
    <Tag lang="ko" className={cn(className)}>
      {children}
    </Tag>
  );
}

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]+(?:[\s.,?!~·/]*[ᄀ-ᇿ㄰-㆏가-힯]+)*/g;

/**
 * Renders mixed English/Korean text, wrapping Hangul runs in `lang="ko"` spans.
 * Also renders **bold** markers from the contract's "light markdown".
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span className={className}>
      {parts.map((part, i) => {
        const bold = part.startsWith("**") && part.endsWith("**") && part.length > 4;
        const content = bold ? part.slice(2, -2) : part;
        const nodes = splitHangul(content, i);
        return bold ? (
          <strong key={i} className="font-bold text-ink">
            {nodes}
          </strong>
        ) : (
          <span key={i}>{nodes}</span>
        );
      })}
    </span>
  );
}

function splitHangul(text: string, keyBase: number) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(HANGUL)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    out.push(
      <span lang="ko" key={`${keyBase}-${idx}`}>
        {m[0]}
      </span>,
    );
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Multi-paragraph body text (blank line = new paragraph, single newline = line break). */
export function BodyText({ text, className }: { text: string; className?: string }) {
  const paragraphs = text.split(/\n{2,}/);
  return (
    <div className={cn("space-y-3", className)}>
      {paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          <RichText text={p} />
        </p>
      ))}
    </div>
  );
}

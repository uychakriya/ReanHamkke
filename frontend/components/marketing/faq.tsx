"use client";

import { Minus, Plus } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const FAQ = [
  {
    q: "Do I need to know any Korean?",
    a: "No. The first course starts with the letters and their sounds, then builds up to greetings and simple sentences.",
  },
  {
    q: "Which languages can I learn?",
    a: "Korean is available now. The platform is built so teachers can add more languages later without changing how you learn.",
  },
  {
    q: "How long is a lesson?",
    a: "Most lessons take about fifteen minutes, including a few practice questions at the end. You can set a daily goal that fits your day.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Yes. ReanHamkke runs in your browser and adapts to phones, tablets and desktops, so your progress follows you.",
  },
];

export function Faq() {
  return (
    <Accordion type="single" collapsible defaultValue="item-0" className="gap-2.5">
      {FAQ.map((item, i) => (
        <AccordionItem key={item.q} value={`item-${i}`} className="rounded-2xl border border-sky bg-surface px-6 not-last:border-b">
          <AccordionTrigger className="group items-center py-5 text-[17px] font-bold text-ink hover:no-underline **:data-[slot=accordion-trigger-icon]:hidden">
            {item.q}
            <Plus className="size-4 shrink-0 text-ink group-aria-expanded:hidden" aria-hidden />
            <Minus className="hidden size-4 shrink-0 text-ink group-aria-expanded:block" aria-hidden />
          </AccordionTrigger>
          <AccordionContent className="pb-5 text-[15px] text-text">{item.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

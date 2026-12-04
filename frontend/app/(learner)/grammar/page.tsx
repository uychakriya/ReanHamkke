"use client";

import { SkillLessons } from "@/components/learner/skill-lessons";

export default function GrammarPage() {
  return (
    <SkillLessons
      skill="GRAMMAR"
      title="Grammar"
      titleKo="문법"
      description="Every grammar lesson in your path, in order. Each one unlocks when the one before it is complete."
    />
  );
}

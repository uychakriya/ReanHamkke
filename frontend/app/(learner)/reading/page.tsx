"use client";

import { SkillLessons } from "@/components/learner/skill-lessons";

export default function ReadingPage() {
  return (
    <SkillLessons
      skill="READING"
      title="Reading"
      titleKo="읽기"
      description="Graded reading lessons written by your teachers. Select any sentence in a passage to ask the AI Tutor about it."
    />
  );
}

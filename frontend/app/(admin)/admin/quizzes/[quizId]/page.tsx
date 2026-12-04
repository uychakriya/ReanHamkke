"use client";

import { useParams } from "next/navigation";
import { QuizEditor } from "@/components/admin/quiz-editor";
import { ErrorState, PageSkeleton } from "@/components/common/states";
import { useAdminQuiz } from "@/lib/api/admin";

export default function EditQuizPage() {
  const params = useParams<{ quizId: string }>();
  const quiz = useAdminQuiz(Number(params.quizId));
  if (quiz.isLoading) return <PageSkeleton />;
  if (quiz.isError) return <ErrorState error={quiz.error} onRetry={() => quiz.refetch()} />;
  if (!quiz.data) return null;
  return <QuizEditor key={quiz.data.id} quiz={quiz.data} />;
}

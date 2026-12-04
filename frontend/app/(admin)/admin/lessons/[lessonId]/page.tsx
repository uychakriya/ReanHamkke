"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { LessonEditor } from "@/components/admin/lesson-editor";
import { ErrorState, PageSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useAdminLesson } from "@/lib/api/admin";
import { isApiError } from "@/lib/api/client";

export default function AdminLessonEditorPage() {
  const params = useParams<{ lessonId: string }>();
  const id = Number(params.lessonId);
  const lesson = useAdminLesson(id);

  if (lesson.isLoading) return <PageSkeleton />;
  if (lesson.isError) {
    if (isApiError(lesson.error) && lesson.error.status === 404) {
      return (
        <div className="space-y-4">
          <ErrorState error={lesson.error} title="Lesson not found" />
          <Button asChild variant="outline">
            <Link href="/admin/lessons">Back to lessons</Link>
          </Button>
        </div>
      );
    }
    return <ErrorState error={lesson.error} onRetry={() => lesson.refetch()} />;
  }
  if (!lesson.data) return null;
  return <LessonEditor key={lesson.data.id} lesson={lesson.data} />;
}

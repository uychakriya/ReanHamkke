package dev.reanhamkke.curriculum;

import dev.reanhamkke.common.ContentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Collection;
import java.util.List;

public interface LessonRepository extends JpaRepository<Lesson, Long>, JpaSpecificationExecutor<Lesson> {
    List<Lesson> findByCourseIdAndStatusOrderByOrderIndexAscIdAsc(Long courseId, ContentStatus status);
    List<Lesson> findByCourseIdOrderByOrderIndexAscIdAsc(Long courseId);
    List<Lesson> findByCourseIdInAndStatusOrderByOrderIndexAscIdAsc(Collection<Long> courseIds, ContentStatus status);
    long countByStatus(ContentStatus status);
}

package dev.reanhamkke.curriculum;

import dev.reanhamkke.common.ContentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CourseRepository extends JpaRepository<Course, Long> {
    List<Course> findByPathIdAndStatusOrderByOrderIndexAscIdAsc(Long pathId, ContentStatus status);
    List<Course> findByPathIdOrderByOrderIndexAscIdAsc(Long pathId);
    List<Course> findAllByOrderByPathIdAscOrderIndexAscIdAsc();
}

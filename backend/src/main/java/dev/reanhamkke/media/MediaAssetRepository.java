package dev.reanhamkke.media;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MediaAssetRepository extends JpaRepository<MediaAsset, Long> {
    List<MediaAsset> findByTypeOrderByCreatedAtDesc(MediaAsset.Type type);
    List<MediaAsset> findAllByOrderByCreatedAtDesc();
}

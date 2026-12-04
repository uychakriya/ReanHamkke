package dev.reanhamkke.media;

import dev.reanhamkke.auth.CurrentUser;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/media")
public class AdminMediaController {
    private final MediaService media;

    public AdminMediaController(MediaService media) {
        this.media = media;
    }

    @GetMapping
    public List<MediaDto> list(@RequestParam(required = false) String type) {
        return media.list(type);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public MediaDto upload(@RequestPart("file") MultipartFile file,
                           @RequestParam(value = "altText", required = false) String altText) {
        return media.upload(file, altText, CurrentUser.id());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        media.delete(id);
        return ResponseEntity.noContent().build();
    }
}

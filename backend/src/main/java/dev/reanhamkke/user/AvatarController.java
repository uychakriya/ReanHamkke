package dev.reanhamkke.user;

import dev.reanhamkke.auth.CurrentUser;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/** The signed-in user's own profile photo (each user can only change their own). */
@RestController
@RequestMapping("/api/v1/users/me/avatar")
public class AvatarController {
    private final AvatarService avatars;

    public AvatarController(AvatarService avatars) {
        this.avatars = avatars;
    }

    @PutMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserDto upload(@RequestParam("file") MultipartFile file) {
        return avatars.upload(CurrentUser.id(), file);
    }

    @DeleteMapping
    public UserDto remove() {
        return avatars.remove(CurrentUser.id());
    }
}

package dev.reanhamkke.it;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(CleanDatabaseConfig.class)
class AvatarIntegrationTest {
    private static final String API = "/api/v1";
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D, 'I', 'H', 'D', 'R'};

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    private JsonNode json(ResultActions r) throws Exception {
        return om.readTree(r.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String newUserToken() throws Exception {
        String email = "avatar-" + UUID.randomUUID() + "@example.com";
        return json(mvc.perform(post(API + "/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("email", email, "password", "Password123!", "displayName", "Avatar User"))))
                .andExpect(status().isCreated())).get("accessToken").asText();
    }

    private ResultActions putAvatar(String token, MockMultipartFile file) throws Exception {
        return mvc.perform(multipart(HttpMethod.PUT, API + "/users/me/avatar").file(file).header("Authorization", "Bearer " + token));
    }

    @Test
    void uploadReplaceAndRemoveProfilePhoto() throws Exception {
        String token = newUserToken();
        mvc.perform(get(API + "/users/me").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.avatarUrl").isEmpty());

        String first = json(putAvatar(token, new MockMultipartFile("file", "me.png", "image/png", PNG))
                .andExpect(status().isOk())).get("avatarUrl").asText();
        assertThat(first).contains("/avatars/").endsWith(".png");

        String second = json(putAvatar(token, new MockMultipartFile("file", "me2.png", "image/png", PNG))
                .andExpect(status().isOk())).get("avatarUrl").asText();
        assertThat(second).isNotEqualTo(first);

        mvc.perform(delete(API + "/users/me/avatar").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.avatarUrl").isEmpty());
    }

    @Test
    void rejectsNonImagesAndAnonymousUploads() throws Exception {
        String token = newUserToken();
        putAvatar(token, new MockMultipartFile("file", "me.png", "image/png", "<html>not an image</html>".getBytes()))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("INVALID_FILE"));
        putAvatar(token, new MockMultipartFile("file", "me.pdf", "application/pdf", "%PDF-1.7".getBytes()))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart(HttpMethod.PUT, API + "/users/me/avatar").file(new MockMultipartFile("file", "x.png", "image/png", PNG)))
                .andExpect(status().isUnauthorized());
    }
}

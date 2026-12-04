package dev.reanhamkke.it;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.reanhamkke.auth.GoogleTokenVerifier;
import dev.reanhamkke.auth.GoogleTokenVerifier.GoogleIdentity;
import dev.reanhamkke.common.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** POST /auth/google with Google's token verification replaced by a mock (no network to Google in tests). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(CleanDatabaseConfig.class)
class GoogleSignInIntegrationTest {
    private static final String API = "/api/v1";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @MockBean GoogleTokenVerifier google;

    private ResultActions googleSignIn(String credential) throws Exception {
        return mvc.perform(post(API + "/auth/google").contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("credential", credential))));
    }

    private JsonNode json(ResultActions r) throws Exception {
        return om.readTree(r.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private static String uniqueEmail() {
        return "g-" + UUID.randomUUID() + "@example.com";
    }

    @Test
    void newGoogleUserGetsALearnerAccountAndCanUseTheApi() throws Exception {
        String email = uniqueEmail();
        String sub = UUID.randomUUID().toString();
        when(google.verify("tok-new")).thenReturn(new GoogleIdentity(sub, email, true, "Sora Kim"));

        JsonNode body = json(googleSignIn("tok-new").andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value(email))
                .andExpect(jsonPath("$.user.displayName").value("Sora Kim"))
                .andExpect(jsonPath("$.user.roles[0]").value("USER")));
        String token = body.get("accessToken").asText();
        mvc.perform(get(API + "/users/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());

        // Signing in again with the same Google account returns the same user, not a new one.
        when(google.verify("tok-again")).thenReturn(new GoogleIdentity(sub, email, true, "Sora Kim"));
        JsonNode again = json(googleSignIn("tok-again").andExpect(status().isOk()));
        assertThat(again.get("user").get("id").asLong()).isEqualTo(body.get("user").get("id").asLong());

        // Google-only account: password login is refused and changing the password explains why.
        mvc.perform(post(API + "/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", "anything123"))))
                .andExpect(status().isUnauthorized());
        mvc.perform(put(API + "/users/me/password").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("currentPassword", "x", "newPassword", "NewPassword1!"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("NO_PASSWORD_SET"));
    }

    @Test
    void existingPasswordAccountIsLinkedByVerifiedEmail() throws Exception {
        String email = uniqueEmail();
        JsonNode registered = json(mvc.perform(post(API + "/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("email", email, "password", "Password123!", "displayName", "Linked")))));
        when(google.verify("tok-link")).thenReturn(new GoogleIdentity(UUID.randomUUID().toString(), email, true, "Other Name"));

        JsonNode body = json(googleSignIn("tok-link").andExpect(status().isOk()));
        assertThat(body.get("user").get("id").asLong()).isEqualTo(registered.get("user").get("id").asLong());
        assertThat(body.get("user").get("displayName").asText()).isEqualTo("Linked");
        // The password still works after linking.
        mvc.perform(post(API + "/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", "Password123!"))))
                .andExpect(status().isOk());
    }

    @Test
    void unverifiedEmailIsRefused() throws Exception {
        when(google.verify("tok-unverified")).thenReturn(new GoogleIdentity("sub-x", uniqueEmail(), false, "X"));
        googleSignIn("tok-unverified").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("GOOGLE_EMAIL_UNVERIFIED"));
    }

    @Test
    void invalidTokenIsRejected() throws Exception {
        when(google.verify(anyString())).thenThrow(new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_GOOGLE_TOKEN", "bad"));
        googleSignIn("not-a-token").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("INVALID_GOOGLE_TOKEN"));
    }
}

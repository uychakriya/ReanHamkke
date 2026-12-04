package dev.reanhamkke.it;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(CleanDatabaseConfig.class)
class BookIntegrationTest {
    private static final String API = "/api/v1";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    private JsonNode json(ResultActions r) throws Exception {
        return om.readTree(r.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private ResultActions send(String method, String path, Object body, String token) throws Exception {
        var req = request(org.springframework.http.HttpMethod.valueOf(method), API + path)
                .contentType(MediaType.APPLICATION_JSON).content(body == null ? "" : om.writeValueAsString(body));
        if (token != null) req.header("Authorization", "Bearer " + token);
        return mvc.perform(req);
    }

    private ResultActions getAs(String path, String token) throws Exception {
        return mvc.perform(get(API + path).header("Authorization", "Bearer " + token));
    }

    private String login(String email, String password) throws Exception {
        return json(send("POST", "/auth/login", Map.of("email", email, "password", password), null)
                .andExpect(status().isOk())).get("accessToken").asText();
    }

    private ResultActions upload(String filename, String contentType, byte[] bytes, String token) throws Exception {
        return mvc.perform(multipart(API + "/admin/media")
                .file(new MockMultipartFile("file", filename, contentType, bytes))
                .header("Authorization", "Bearer " + token));
    }

    private Long koreanId() {
        return jdbc.queryForObject("SELECT id FROM languages WHERE code = 'ko'", Long.class);
    }

    private Long beginnerId() {
        return jdbc.queryForObject("SELECT l.id FROM learning_levels l JOIN languages g ON g.id = l.language_id "
                + "WHERE g.code = 'ko' AND l.code = 'BEGINNER'", Long.class);
    }

    private Map<String, Object> book(String title) {
        Map<String, Object> m = new HashMap<>();
        m.put("languageId", koreanId());
        m.put("levelId", beginnerId());
        m.put("title", title);
        m.put("publisher", "Test Press");
        m.put("description", "A test book.");
        m.put("rightsConfirmed", false);
        return m;
    }

    private static byte[] pdfBytes() {
        return "%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n".getBytes(StandardCharsets.US_ASCII);
    }

    @Test
    void learnerSeesOnlyPublishedBooksAndCannotUseAdminEndpoints() throws Exception {
        String admin = login("admin@reanhamkke.dev", "Admin123!");
        String learner = login("learner@reanhamkke.dev", "Learner123!");
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        JsonNode draft = json(send("POST", "/admin/books", book("Draft book " + suffix), admin)
                .andExpect(status().isCreated()));
        assertThat(draft.get("status").asText()).isEqualTo("DRAFT");
        long draftId = draft.get("id").asLong();

        long pubId = json(send("POST", "/admin/books", book("Published book " + suffix), admin)
                .andExpect(status().isCreated())).get("id").asLong();
        send("POST", "/admin/books/" + pubId + "/publish", null, admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        JsonNode list = json(getAs("/books?language=ko", learner).andExpect(status().isOk()));
        List<String> titles = new ArrayList<>();
        list.forEach(b -> titles.add(b.get("title").asText()));
        assertThat(titles).contains("Published book " + suffix).doesNotContain("Draft book " + suffix);
        JsonNode pub = json(getAs("/books/" + pubId, learner).andExpect(status().isOk()));
        assertThat(pub.get("levelName").asText()).isEqualTo("Beginner");
        assertThat(pub.has("status")).isFalse();
        assertThat(pub.has("rightsConfirmed")).isFalse();
        getAs("/books/" + draftId, learner).andExpect(status().isNotFound());

        getAs("/admin/books", learner).andExpect(status().isForbidden()).andExpect(jsonPath("$.error").value("FORBIDDEN"));
        send("POST", "/admin/books", book("Learner book"), learner).andExpect(status().isForbidden());
        send("POST", "/admin/books/" + draftId + "/publish", null, learner).andExpect(status().isForbidden());
    }

    @Test
    void publishArchiveAndDraftTransitions() throws Exception {
        String admin = login("admin@reanhamkke.dev", "Admin123!");
        String learner = login("learner@reanhamkke.dev", "Learner123!");
        long id = json(send("POST", "/admin/books", book("Lifecycle book"), admin)
                .andExpect(status().isCreated())).get("id").asLong();

        send("POST", "/admin/books/" + id + "/publish", null, admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));
        getAs("/books/" + id, learner).andExpect(status().isOk());

        send("POST", "/admin/books/" + id + "/archive", null, admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ARCHIVED"));
        getAs("/books/" + id, learner).andExpect(status().isNotFound());

        send("POST", "/admin/books/" + id + "/draft", null, admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"));
        getAs("/admin/books?status=DRAFT&q=lifecycle", admin).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(id));
    }

    @Test
    void attachingAPdfRequiresRightsConfirmation() throws Exception {
        String admin = login("admin@reanhamkke.dev", "Admin123!");
        JsonNode pdf = json(upload("notes.pdf", "application/pdf", pdfBytes(), admin).andExpect(status().isCreated()));
        assertThat(pdf.get("type").asText()).isEqualTo("DOCUMENT");
        long pdfId = pdf.get("id").asLong();
        getAs("/admin/media?type=DOCUMENT", admin).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].type").value("DOCUMENT"));

        Map<String, Object> body = book("Book with file");
        body.put("fileMediaId", pdfId);
        send("POST", "/admin/books", body, admin).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("RIGHTS_NOT_CONFIRMED"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("rightsConfirmed"));

        body.put("rightsConfirmed", true);
        JsonNode created = json(send("POST", "/admin/books", body, admin).andExpect(status().isCreated()));
        assertThat(created.get("fileMediaId").asLong()).isEqualTo(pdfId);
        assertThat(created.get("fileContentType").asText()).isEqualTo("application/pdf");
        assertThat(created.get("fileUrl").asText()).endsWith(".pdf");

        // media used by a book can't be deleted
        mvc.perform(delete(API + "/admin/media/" + pdfId).header("Authorization", "Bearer " + admin))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("MEDIA_IN_USE"));

        // a PDF id where a cover image is expected, and a non-https link, are rejected
        Map<String, Object> bad = book("Bad refs");
        bad.put("coverMediaId", pdfId);
        send("POST", "/admin/books", bad, admin).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("coverMediaId"));
        Map<String, Object> badUrl = book("Bad url");
        badUrl.put("externalUrl", "http://example.com/book");
        send("POST", "/admin/books", badUrl, admin).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("externalUrl"));
    }

    @Test
    void pdfMagicByteCheckRejectsFakePdf() throws Exception {
        String admin = login("admin@reanhamkke.dev", "Admin123!");
        byte[] fake = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
        upload("fake.pdf", "application/pdf", fake, admin).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_FILE"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("file"));
        upload("doc.txt", "text/plain", "hello".getBytes(StandardCharsets.UTF_8), admin)
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("INVALID_FILE"));
    }
}

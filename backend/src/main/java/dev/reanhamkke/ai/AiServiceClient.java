package dev.reanhamkke.ai;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.http.HttpClient;
import java.util.Optional;

/** HTTP client for the internal FastAPI AI service. Never called by the browser. */
@Component
public class AiServiceClient {
    private static final Logger log = LoggerFactory.getLogger(AiServiceClient.class);

    public static class AiUnavailableException extends RuntimeException {
        private final String reason;
        public AiUnavailableException(String reason, String message) {
            super(message);
            this.reason = reason;
        }
        public String reason() { return reason; }
    }

    private final RestClient client;
    private final String token;

    public AiServiceClient(AiProperties props) {
        HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(props.connectTimeout()).build();
        JdkClientHttpRequestFactory rf = new JdkClientHttpRequestFactory(http);
        rf.setReadTimeout(props.readTimeout());
        this.client = RestClient.builder().baseUrl(props.serviceUrl()).requestFactory(rf).build();
        this.token = props.internalToken();
    }

    public AiDtos.UpstreamResponse answer(AiDtos.UpstreamRequest req) {
        try {
            AiDtos.UpstreamResponse res = client.post().uri("/v1/tutor/answer")
                    .header("X-Internal-Token", token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(req)
                    .retrieve()
                    .body(AiDtos.UpstreamResponse.class);
            if (res == null) throw new AiUnavailableException("EMPTY_RESPONSE", "The AI service returned no answer");
            return res;
        } catch (RestClientResponseException e) {
            int s = e.getStatusCode().value();
            log.warn("AI service returned HTTP {}", s);
            String reason = s == 401 ? "AUTH_FAILED" : s == 422 ? "REJECTED_REQUEST" : "PROVIDER_ERROR";
            throw new AiUnavailableException(reason, "The AI service could not answer (HTTP " + s + ")");
        } catch (RestClientException e) {
            log.warn("AI service unreachable: {}", e.getMessage());
            throw new AiUnavailableException("UNREACHABLE", "The AI service is not reachable");
        }
    }

    public Optional<AiDtos.UpstreamHealth> health() {
        try {
            return Optional.ofNullable(client.get().uri("/health").retrieve().body(AiDtos.UpstreamHealth.class));
        } catch (RestClientException e) {
            return Optional.empty();
        }
    }
}

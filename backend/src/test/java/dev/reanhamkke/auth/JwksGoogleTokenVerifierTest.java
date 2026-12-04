package dev.reanhamkke.auth;

import dev.reanhamkke.common.ApiException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwksGoogleTokenVerifierTest {

    @Test
    void notConfiguredWithoutClientId() {
        JwksGoogleTokenVerifier v = new JwksGoogleTokenVerifier("");
        assertThat(v.isConfigured()).isFalse();
        assertThatThrownBy(() -> v.verify("anything"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not set up");
    }

    @Test
    void malformedTokenIsRejectedWithoutCallingGoogle() {
        JwksGoogleTokenVerifier v = new JwksGoogleTokenVerifier("test-client-id.apps.googleusercontent.com");
        assertThat(v.isConfigured()).isTrue();
        // Not a JWT at all: parsing fails before any key lookup.
        assertThatThrownBy(() -> v.verify("not-a-jwt"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("could not be verified");
    }
}

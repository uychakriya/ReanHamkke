package dev.reanhamkke.auth;

/** Verifies a Google Identity Services ID token and returns the identity it asserts. */
public interface GoogleTokenVerifier {

    /** Identity claims from a verified Google ID token. */
    record GoogleIdentity(String subject, String email, boolean emailVerified, String name) {}

    /** Whether a Google client id is configured; when false, Google sign-in is unavailable. */
    boolean isConfigured();

    /**
     * @throws dev.reanhamkke.common.ApiException 401 INVALID_GOOGLE_TOKEN if the token is not a valid,
     *         unexpired ID token issued by Google for this app's client id.
     */
    GoogleIdentity verify(String idToken);
}

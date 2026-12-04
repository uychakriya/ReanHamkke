package dev.reanhamkke.common;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.List;

/** Error body for every non-2xx response (see docs/api-contract.md). */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(int status, String error, String message, String path, Instant timestamp,
                       List<FieldErrorDto> fieldErrors, List<RefDto> prerequisites) {
    public ApiError(int status, String error, String message, String path, Instant timestamp,
                    List<FieldErrorDto> fieldErrors) {
        this(status, error, message, path, timestamp, fieldErrors, null);
    }

    public record FieldErrorDto(String field, String message) {}

    /** Extra payload for 423 LESSON_LOCKED: the prerequisite lessons still to complete. */
    public record RefDto(Long id, String title) {}
}

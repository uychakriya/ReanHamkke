package dev.reanhamkke.common;

import org.springframework.http.HttpStatus;

import java.util.List;

/** Business error carrying an HTTP status and a stable machine-readable code. */
public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final String code;
    private final List<ApiError.FieldErrorDto> fieldErrors;
    private List<ApiError.RefDto> prerequisites;

    public ApiException(HttpStatus status, String code, String message) {
        this(status, code, message, null);
    }

    public ApiException(HttpStatus status, String code, String message, List<ApiError.FieldErrorDto> fieldErrors) {
        super(message);
        this.status = status;
        this.code = code;
        this.fieldErrors = fieldErrors;
    }

    public ApiException withPrerequisites(List<ApiError.RefDto> prerequisites) {
        this.prerequisites = prerequisites;
        return this;
    }

    public List<ApiError.RefDto> getPrerequisites() { return prerequisites; }
    public HttpStatus getStatus() { return status; }
    public String getCode() { return code; }
    public List<ApiError.FieldErrorDto> getFieldErrors() { return fieldErrors; }

    public static ApiException notFound(String what) {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", what + " not found");
    }
    public static ApiException badRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", message);
    }
    public static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, "CONFLICT", message);
    }
    public static ApiException unauthorized(String message) {
        return new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", message);
    }
    public static ApiException forbidden(String message) {
        return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", message);
    }
}

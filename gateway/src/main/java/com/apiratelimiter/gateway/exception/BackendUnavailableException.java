package com.apiratelimiter.gateway.exception;

/**
 * Thrown when the management backend cannot be reached or times out during API key resolution.
 * Distinct from an invalid/revoked API key so the gateway returns HTTP 503 instead of HTTP 401.
 */
public class BackendUnavailableException extends RuntimeException {
    public BackendUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}

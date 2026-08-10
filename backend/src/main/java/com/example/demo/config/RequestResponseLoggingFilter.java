package com.example.demo.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingRequestWrapper;
import org.springframework.web.util.ContentCachingResponseWrapper;

import java.io.IOException;
import java.io.UnsupportedEncodingException;
import java.util.Collections;

/**
 * ✅ Detailed API Request & Response Logger using System.out for guaranteed live console prints
 */
@Component
public class RequestResponseLoggingFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String path = request.getRequestURI();
        // Only log API requests to keep terminal clean
        if (!path.startsWith("/api")) {
            filterChain.doFilter(request, response);
            return;
        }

        ContentCachingRequestWrapper requestWrapper = new ContentCachingRequestWrapper(request);
        ContentCachingResponseWrapper responseWrapper = new ContentCachingResponseWrapper(response);

        long startTime = System.currentTimeMillis();
        try {
            filterChain.doFilter(requestWrapper, responseWrapper);
        } finally {
            long duration = System.currentTimeMillis() - startTime;

            // Extract request payload safely
            String requestBody = getRequestPayload(requestWrapper);
            logRequest(requestWrapper, requestBody);

            // Extract response payload safely
            String responseBody = getResponsePayload(responseWrapper);
            logResponse(responseWrapper, duration, responseBody);

            // IMPORTANT: Copy cached response body back to actual response stream
            responseWrapper.copyBodyToResponse();
        }
    }

    private void logRequest(ContentCachingRequestWrapper request, String body) {
        StringBuilder builder = new StringBuilder();
        builder.append("\n\u001B[36m📥 [API REQUEST] ──────────────────────────────────\u001B[0m\n")
               .append("Method      : ").append(request.getMethod()).append("\n")
               .append("URI         : ").append(request.getRequestURI()).append("\n");

        if (request.getQueryString() != null) {
            builder.append("Query       : ").append(request.getQueryString()).append("\n");
        }

        builder.append("Headers     : \n");
        Collections.list(request.getHeaderNames()).forEach(headerName -> {
            String val = request.getHeader(headerName);
            if ("authorization".equalsIgnoreCase(headerName) && val != null && val.length() > 25) {
                val = val.substring(0, 20) + "... [TOKEN]";
            }
            builder.append("  ").append(headerName).append(": ").append(val).append("\n");
        });

        if (body != null && !body.trim().isEmpty()) {
            builder.append("Payload     : ").append(body).append("\n");
        }
        builder.append("\u001B[36m──────────────────────────────────────────────────\u001B[0m\n");
        
        System.out.println(builder.toString());
        System.out.flush();
    }

    private void logResponse(ContentCachingResponseWrapper response, long duration, String body) {
        StringBuilder builder = new StringBuilder();
        
        // Color status green for 2xx, red for others
        String statusColor = (response.getStatus() >= 200 && response.getStatus() < 300) ? "\u001B[32m" : "\u001B[31m";
        
        builder.append("\n\u001B[35m📤 [API RESPONSE] ─────────────────────────────────\u001B[0m\n")
               .append("Status      : ").append(statusColor).append(response.getStatus()).append("\u001B[0m\n")
               .append("Duration    : ").append(duration).append(" ms\n");

        if (body != null && !body.trim().isEmpty()) {
            builder.append("Payload     : ").append(body).append("\n");
        } else if (response.getContentType() != null) {
            builder.append("Content-Type: ").append(response.getContentType()).append("\n");
        }
        builder.append("\u001B[35m──────────────────────────────────────────────────\u001B[0m\n");
        
        System.out.println(builder.toString());
        System.out.flush();
    }

    private String getRequestPayload(ContentCachingRequestWrapper request) {
        String contentType = request.getContentType();
        if (contentType != null && contentType.toLowerCase().contains("multipart")) {
            return "[Multipart File/Form Data - Size: " + request.getContentLength() + " bytes]";
        }

        byte[] buf = request.getContentAsByteArray();
        return getPayload(buf, request.getCharacterEncoding());
    }

    private String getResponsePayload(ContentCachingResponseWrapper response) {
        String contentType = response.getContentType();
        if (contentType != null && (
            contentType.toLowerCase().contains("octet-stream") ||
            contentType.toLowerCase().contains("pdf") ||
            contentType.toLowerCase().contains("image") ||
            contentType.toLowerCase().contains("zip")
        )) {
            return "[Binary/File Output - Content-Type: " + contentType + "]";
        }

        byte[] buf = response.getContentAsByteArray();
        return getPayload(buf, response.getCharacterEncoding());
    }

    private String getPayload(byte[] buf, String characterEncoding) {
        if (buf == null || buf.length == 0) {
            return "";
        }
        try {
            String payload = new String(buf, 0, buf.length, characterEncoding != null ? characterEncoding : "UTF-8");
            if (payload.length() > 5000) {
                payload = payload.substring(0, 5000) + "... [TRUNCATED]";
            }
            return payload;
        } catch (UnsupportedEncodingException e) {
            return "[Unsupported Encoding]";
        }
    }
}

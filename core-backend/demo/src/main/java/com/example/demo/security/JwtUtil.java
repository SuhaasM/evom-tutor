package com.example.demo.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
public class JwtUtil {

    private static final String ISSUER = "evom-tutor";

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtUtil(
            @Value("${evom.jwt.secret}") String secret,
            @Value("${evom.jwt.expiration-ms}") long expirationMs
    ) {
        this.signingKey = deriveKey(secret);
        this.expirationMs = expirationMs;
    }

    public record TokenBundle(String token, Instant issuedAt, Instant expiresAt) {}

    public TokenBundle generateToken(UUID userId, String email, String name) {
        Instant now = Instant.now();
        Instant expiresAt = now.plusMillis(expirationMs);

        String token = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(ISSUER)
                .subject(userId.toString())
                .claims(Map.of(
                        "email", email == null ? "" : email,
                        "name", name == null ? "" : name
                ))
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey)
                .compact();

        return new TokenBundle(token, now, expiresAt);
    }

    public Claims parseClaims(String token) {
        try {
            return Jwts.parser()
                    .verifyWith(signingKey)
                    .requireIssuer(ISSUER)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
        } catch (JwtException | IllegalArgumentException e) {
            log.warn("JWT parse failed: {}", e.getMessage());
            throw new IllegalStateException("Invalid or expired JWT", e);
        }
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    /**
     * Accepts any string secret and normalizes it to a 256-bit key suitable for
     * HS256 signing. jjwt 0.12 rejects short secrets, so we SHA-256 the user
     * input and pass the raw 32-byte digest through Keys.hmacShaKeyFor.
     */
    private static SecretKey deriveKey(String secret) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] raw = digest.digest(secret.getBytes(StandardCharsets.UTF_8));
            // Ensure the hex-decoder path isn't needed by handing the raw bytes
            return Keys.hmacShaKeyFor(raw);
        } catch (NoSuchAlgorithmException e) {
            // Fallback: use base64-free wrapping with a reasonable 256-bit
            // padded copy. SHA-256 always exists so this branch is unreachable.
            return Keys.hmacShaKeyFor(Decoders.BASE64.decode(
                    "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="));
        }
    }
}

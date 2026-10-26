package com.example.demo.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Cryptographic service for E-Tender Quotation Rate Confidentiality and
 * Company-Specific OTP generation, salted hashing, and encrypted storage.
 *
 * Ensures:
 * 1. Confidential quotation rates are encrypted at rest with AES-256-GCM.
 * 2. Company-specific OTPs are stored as salted SHA-256 hashes (for constant-time verification)
 *    and AES-256-GCM ciphertexts (for Same-OTP Resend without storing plaintext in DB).
 */
@Service
public class ETenderCryptoService {

    private static final String AES_GCM_ALGO = "AES/GCM/NoPadding";
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_LENGTH_BITS = 128;

    private final SecureRandom secureRandom = new SecureRandom();
    private final SecretKeySpec secretKeySpec;

    public ETenderCryptoService(
            @Value("${app.jwt.secret:ghvdm_etender_confidential_vault_secret_key_2026_aes256}") String rawSecret) {
        this.secretKeySpec = deriveAes256Key(rawSecret);
    }

    private SecretKeySpec deriveAes256Key(String secret) {
        try {
            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            byte[] keyBytes = sha256.digest((secret + "::ETENDER_VAULT_2026").getBytes(StandardCharsets.UTF_8));
            return new SecretKeySpec(keyBytes, "AES");
        } catch (Exception e) {
            throw new IllegalStateException("Failed to initialize AES-256 key for E-Tender Vault", e);
        }
    }

    /**
     * Encrypts plaintext using AES-256-GCM with a random 96-bit IV.
     */
    public String encrypt(String plaintext) {
        if (plaintext == null) {
            return null;
        }
        try {
            byte[] iv = new byte[GCM_IV_LENGTH];
            secureRandom.nextBytes(iv);

            Cipher cipher = Cipher.getInstance(AES_GCM_ALGO);
            GCMParameterSpec parameterSpec = new GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv);
            cipher.init(Cipher.ENCRYPT_MODE, secretKeySpec, parameterSpec);

            byte[] cipherBytes = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + cipherBytes.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(cipherBytes, 0, combined, iv.length, cipherBytes.length);

            return Base64.getEncoder().encodeToString(combined);
        } catch (Exception e) {
            throw new IllegalStateException("Encryption failed in E-Tender Vault", e);
        }
    }

    /**
     * Decrypts AES-256-GCM ciphertext only when authorised.
     */
    public String decrypt(String base64Ciphertext) {
        if (base64Ciphertext == null || base64Ciphertext.isBlank()) {
            return null;
        }
        try {
            byte[] combined = Base64.getDecoder().decode(base64Ciphertext);
            if (combined.length <= GCM_IV_LENGTH) {
                throw new IllegalArgumentException("Invalid ciphertext payload");
            }
            byte[] iv = new byte[GCM_IV_LENGTH];
            byte[] cipherBytes = new byte[combined.length - GCM_IV_LENGTH];
            System.arraycopy(combined, 0, iv, 0, GCM_IV_LENGTH);
            System.arraycopy(combined, GCM_IV_LENGTH, cipherBytes, 0, cipherBytes.length);

            Cipher cipher = Cipher.getInstance(AES_GCM_ALGO);
            GCMParameterSpec parameterSpec = new GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv);
            cipher.init(Cipher.DECRYPT_MODE, secretKeySpec, parameterSpec);

            byte[] plainBytes = cipher.doFinal(cipherBytes);
            return new String(plainBytes, StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("Decryption failed in E-Tender Vault", e);
        }
    }

    /**
     * Generates a cryptographically random 6-digit numeric OTP.
     */
    public String generateSixDigitOtp() {
        int code = 100000 + secureRandom.nextInt(900000);
        return String.valueOf(code);
    }

    /**
     * Generates a random 16-byte cryptographic salt (Base64 encoded).
     */
    public String generateSalt() {
        byte[] saltBytes = new byte[16];
        secureRandom.nextBytes(saltBytes);
        return Base64.getEncoder().encodeToString(saltBytes);
    }

    /**
     * Computes a salted SHA-256 hash binding the OTP to the specific company, tender requirement,
     * quarter period, and quotation ID so one company's OTP can never be used for another company
     * or quarter.
     */
    public String hashBoundOtp(
            String otp,
            String salt,
            String tenderRequirementId,
            String quarterPeriod,
            String companyId,
            String quotationId) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String boundPayload = String.join("|",
                    salt != null ? salt : "",
                    tenderRequirementId != null ? tenderRequirementId.trim() : "",
                    quarterPeriod != null ? quarterPeriod.trim() : "",
                    companyId != null ? companyId.trim() : "",
                    quotationId != null ? quotationId.trim() : "",
                    otp != null ? otp.trim() : "");
            byte[] hashBytes = digest.digest(boundPayload.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(hashBytes);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to hash company-bound OTP", e);
        }
    }

    /**
     * Constant-time comparison of expected and computed OTP hashes.
     */
    public boolean verifyBoundOtp(
            String submittedOtp,
            String expectedHash,
            String salt,
            String tenderRequirementId,
            String quarterPeriod,
            String companyId,
            String quotationId) {
        if (submittedOtp == null || expectedHash == null) {
            return false;
        }
        String computedHash = hashBoundOtp(
                submittedOtp, salt, tenderRequirementId, quarterPeriod, companyId, quotationId);
        return MessageDigest.isEqual(
                expectedHash.getBytes(StandardCharsets.UTF_8),
                computedHash.getBytes(StandardCharsets.UTF_8));
    }
}

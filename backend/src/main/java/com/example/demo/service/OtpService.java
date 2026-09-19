package com.example.demo.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

@Service
public class OtpService {

    @Autowired
    private EmailService emailService;

    // Stores email -> OTP
    private final Map<String, String> otpStorage = new ConcurrentHashMap<>();
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(1);
    private final Random random = new Random();

    public String generateAndSendOtp(String email) {
        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        // Generate a 4 digit OTP (1000 - 9999)
        String otp = String.format("%04d", 1000 + random.nextInt(9000));
        otpStorage.put(cleanEmail, otp);
        if (email != null) {
            otpStorage.put(email.trim(), otp);
        }

        // Schedule removal after 5 minutes
        scheduler.schedule(() -> {
            otpStorage.remove(cleanEmail);
            if (email != null) otpStorage.remove(email.trim());
        }, 5, TimeUnit.MINUTES);

        // Send via Email Service
        emailService.sendOtpEmail(email, otp);
        return otp;
    }

    public boolean verifyOtp(String email, String inputOtp) {
        if (email == null || inputOtp == null) return false;
        String cleanEmail = email.trim().toLowerCase();
        String storedOtp = otpStorage.get(cleanEmail);
        if (storedOtp == null) {
            storedOtp = otpStorage.get(email.trim());
        }
        if (storedOtp != null && storedOtp.equals(inputOtp.trim())) {
            otpStorage.remove(cleanEmail);
            otpStorage.remove(email.trim());
            return true;
        }
        return false;
    }
}

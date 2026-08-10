package com.example.demo.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@Service
public class NotificationService {

    @Value("${whatsapp.api.instanceId:}")
    private String whatsappInstanceId;

    @Value("${whatsapp.api.token:}")
    private String whatsappToken;

    /**
     * Sends a WhatsApp text message to the given mobile number.
     * @param patientName The name of the patient
     * @param ipNo The Admission IP Number
     * @param mobileNo The recipient's mobile number
     */
    public void sendAdmissionWhatsApp(String patientName, String ipNo, String mobileNo) {
        if (whatsappInstanceId == null || whatsappInstanceId.trim().isEmpty() ||
            whatsappToken == null || whatsappToken.trim().isEmpty()) {
            System.out.println("WhatsApp notification skipped: Credentials not set in application.properties.");
            return;
        }

        if (mobileNo == null || mobileNo.trim().isEmpty()) {
            System.out.println("WhatsApp notification skipped: Mobile number is empty for IP No: " + ipNo);
            return;
        }

        // Run asynchronously so it doesn't block the admission process
        new Thread(() -> {
            try {
                String cleanRecipient = mobileNo.trim();
                
                // Sanitize and format the number for India (+91) if needed
                if (!cleanRecipient.startsWith("+")) {
                    if (!cleanRecipient.startsWith("91") && cleanRecipient.length() == 10) {
                        cleanRecipient = "+91" + cleanRecipient;
                    } else if (cleanRecipient.startsWith("91") && cleanRecipient.length() == 12) {
                        cleanRecipient = "+" + cleanRecipient;
                    }
                }

                String urlStr = "https://api.ultramsg.com/" + whatsappInstanceId + "/messages/chat";
                URL url = new URL(urlStr);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                conn.setDoOutput(true);

                String messageBody = "உள் நோயாளாயாக அனுமதிக்கபட்டது IP No: " + ipNo + " GH VRIDHACHALAM";

                String postData = "token=" + java.net.URLEncoder.encode(whatsappToken, "UTF-8") +
                                  "&to=" + java.net.URLEncoder.encode(cleanRecipient, "UTF-8") +
                                  "&body=" + java.net.URLEncoder.encode(messageBody, "UTF-8");

                try (OutputStream os = conn.getOutputStream()) {
                    byte[] input = postData.getBytes("UTF-8");
                    os.write(input, 0, input.length);
                }

                int responseCode = conn.getResponseCode();
                if (responseCode == 200 || responseCode == 201) {
                    System.out.println("Admission WhatsApp successfully sent to: " + cleanRecipient + " for IP No: " + ipNo);
                } else {
                    System.err.println("Failed to send Admission WhatsApp to: " + cleanRecipient + ". Response code: " + responseCode);
                }

            } catch (Exception e) {
                System.err.println("Error sending Admission WhatsApp to " + mobileNo + ": " + e.getMessage());
            }
        }).start();
    }

    /**
     * Sends a custom WhatsApp text message to the given mobile number.
     * @param messageBody The message to send
     * @param mobileNo The recipient's mobile number
     */
    public void sendCustomWhatsApp(String messageBody, String mobileNo) {
        if (whatsappInstanceId == null || whatsappInstanceId.trim().isEmpty() ||
            whatsappToken == null || whatsappToken.trim().isEmpty()) {
            System.out.println("WhatsApp notification skipped: Credentials not set in application.properties.");
            return;
        }

        if (mobileNo == null || mobileNo.trim().isEmpty()) {
            System.out.println("WhatsApp notification skipped: Mobile number is empty.");
            return;
        }

        new Thread(() -> {
            try {
                String cleanRecipient = mobileNo.trim();
                
                if (!cleanRecipient.startsWith("+")) {
                    if (!cleanRecipient.startsWith("91") && cleanRecipient.length() == 10) {
                        cleanRecipient = "+91" + cleanRecipient;
                    } else if (cleanRecipient.startsWith("91") && cleanRecipient.length() == 12) {
                        cleanRecipient = "+" + cleanRecipient;
                    }
                }

                String urlStr = "https://api.ultramsg.com/" + whatsappInstanceId + "/messages/chat";
                URL url = new URL(urlStr);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                conn.setDoOutput(true);

                String postData = "token=" + java.net.URLEncoder.encode(whatsappToken, "UTF-8") +
                                  "&to=" + java.net.URLEncoder.encode(cleanRecipient, "UTF-8") +
                                  "&body=" + java.net.URLEncoder.encode(messageBody, "UTF-8");

                try (OutputStream os = conn.getOutputStream()) {
                    byte[] input = postData.getBytes("UTF-8");
                    os.write(input, 0, input.length);
                }

                int responseCode = conn.getResponseCode();
                if (responseCode == 200 || responseCode == 201) {
                    System.out.println("Custom WhatsApp successfully sent to: " + cleanRecipient);
                } else {
                    System.err.println("Failed to send Custom WhatsApp to: " + cleanRecipient + ". Response code: " + responseCode);
                }

            } catch (Exception e) {
                System.err.println("Error sending Custom WhatsApp to " + mobileNo + ": " + e.getMessage());
            }
        }).start();
    }
}

package com.example.demo;

import com.example.demo.service.DietReportService;
import com.example.demo.service.PatientService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;

import java.io.File;
import java.io.FileOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

public class DietSenderRunner {

    @Test
    public void generateAndEmailDietReport() throws Exception {
        System.out.println("=== Starting Diet PDF Generation & Email Dispatch ===");
        
        // 1. Fetch live active patients from production API
        HttpClient client = HttpClient.newHttpClient();
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://api.ghvdm.org/api/patients/active/paginated?page=0&size=2000"))
                .GET()
                .build();
        HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
        
        ObjectMapper mapper = new ObjectMapper();
        JsonNode root = mapper.readTree(resp.body());
        JsonNode content = root.get("content");
        
        List<Map<String, Object>> activeList = new ArrayList<>();
        if (content != null && content.isArray()) {
            for (JsonNode node : content) {
                String patientId = node.has("patientId") ? node.get("patientId").asText("") : "";
                String status = node.has("status") ? node.get("status").asText("") : "";
                if ("Discharged".equalsIgnoreCase(status)) continue;
                if (!PatientService.isTrueActivePatient(patientId)) continue;
                
                Map<String, Object> p = new HashMap<>();
                p.put("patientId", patientId);
                p.put("patientName", node.has("patientName") ? node.get("patientName").asText("") : "");
                p.put("wardName", node.has("wardName") ? node.get("wardName").asText("") : "");
                p.put("gender", node.has("gender") ? node.get("gender").asText("") : "");
                p.put("age", node.has("age") ? node.get("age").asInt(0) : 0);
                p.put("admissionDate", node.has("admissionDate") && !node.get("admissionDate").isNull() ? node.get("admissionDate").asText() : "");
                p.put("admissionTime", node.has("admissionTime") && !node.get("admissionTime").isNull() ? node.get("admissionTime").asText() : "");
                p.put("dietRemarks", node.has("dietRemarks") && !node.get("dietRemarks").isNull() ? node.get("dietRemarks").asText() : "");
                
                String normWard = DietReportService.normalizeWardName((String) p.get("wardName"));
                p.put("wardName", normWard);
                
                String pName = (String) p.get("patientName");
                String wLower = normWard.toLowerCase();
                boolean isHd = wLower.contains("dialysis") || wLower.contains("hd") || wLower.contains("ae");
                boolean isSncu = "SNCU".equalsIgnoreCase(normWard);
                boolean isBaby = pName != null && (pName.toLowerCase().contains("b/o") || pName.toLowerCase().contains("baby of"));
                boolean isEggWard = wLower.contains("labour") || wLower.contains("ps ward") || wLower.contains("maternity") || wLower.contains("family");
                
                if (isHd || isSncu || isBaby) {
                    p.put("dietRequired", false);
                    p.put("selfFood", true);
                    p.put("eggRequired", false);
                } else {
                    p.put("dietRequired", true);
                    p.put("selfFood", false);
                    p.put("eggRequired", isEggWard);
                }
                
                activeList.add(p);
            }
        }
        
        System.out.println("Total verified active in-patients for report: " + activeList.size());
        
        // 2. Generate PDF using DietReportService
        DietReportService reportService = new DietReportService();
        LocalDate today = LocalDate.now();
        byte[] pdfBytes = reportService.generateDietReportPdf(today, activeList);
        System.out.println("Generated PDF bytes: " + pdfBytes.length);
        
        // Save copy locally to inspect
        File outPdf = new File("C:/Users/RAJAJI/.gemini/antigravity/brain/63e0a455-dd26-45fc-a349-b26ba60805f9/Hospital-Diet-25-09-2026.pdf");
        try (FileOutputStream fos = new FileOutputStream(outPdf)) {
            fos.write(pdfBytes);
        }
        System.out.println("Saved PDF to: " + outPdf.getAbsolutePath());
        
        // 3. Configure JavaMailSender with application.properties credentials
        JavaMailSenderImpl mailSender = new JavaMailSenderImpl();
        mailSender.setHost("smtp.gmail.com");
        mailSender.setPort(587);
        mailSender.setUsername("rajaji.gh@gmail.com");
        mailSender.setPassword("qmph qclv cmle voww");
        
        Properties props = mailSender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.starttls.enable", "true");
        props.put("mail.debug", "false");
        
        String formattedDate = today.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"));
        String[] recipients = {"rajaji.gh@gmail.com", "viruthachalamgh@gmail.com"};
        
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setFrom("rajaji.gh@gmail.com");
        helper.setTo(recipients);
        helper.setSubject("Hospital Diet-" + formattedDate);
        helper.setText("Dear Team,\n\nPlease find attached the corrected Hospital Inpatients Diet Report as of 2:00 PM today (" + formattedDate + ").\n\nBed Occupancy Active Inpatients Count: " + activeList.size() + "\nTop Summary: TOTAL DIET and No. of EGGS (English only)\nCheckmarks: Bold Green Checkmark for Diet Req & Egg, Bold Red Checkmark for Self Food.\n\nBest Regards,\nGovernment Hospital, Virudhachalam");
        helper.addAttachment("Hospital-Diet-" + formattedDate + ".pdf", new ByteArrayResource(pdfBytes));
        
        mailSender.send(message);
        System.out.println("SUCCESS: Diet Report Email successfully sent to " + Arrays.toString(recipients));
    }
}

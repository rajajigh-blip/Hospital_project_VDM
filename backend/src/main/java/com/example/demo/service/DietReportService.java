package com.example.demo.service;

import com.example.demo.service.PatientService;
import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class DietReportService {

    @Autowired
    private PatientService patientService;

    @Autowired
    private JavaMailSender mailSender;

    @org.springframework.beans.factory.annotation.Value("${whatsapp.api.instanceId:}")
    private String whatsappInstanceId;

    @org.springframework.beans.factory.annotation.Value("${whatsapp.api.token:}")
    private String whatsappToken;

    @org.springframework.beans.factory.annotation.Value("${whatsapp.recipients:}")
    private String whatsappRecipients;

    private String getDisplayWardName(String ward) {
        if ("Dialysis Ward".equalsIgnoreCase(ward)) {
            return "Dialysis Patient admitted in AE Ward";
        }
        return ward != null ? ward : "";
    }

    /**
     * Generates a PDF byte array for the diet report on a specific date.
     */
    public byte[] generateDietReportPdf(LocalDate date) throws Exception {
        List<Map<String, Object>> patients = patientService.getActivePatientsOnDate(date);
        String formattedDate = date.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"));

        Document document = new Document(PageSize.A4, 36, 36, 36, 36);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        PdfWriter.getInstance(document, out);
        document.open();

        // 1. Header Banner
        PdfPTable banner = new PdfPTable(1);
        banner.setWidthPercentage(100);
        
        PdfPCell titleCell = new PdfPCell(new Paragraph("INPATIENTS FOOD SUPPLY CALCULATION", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16, Font.BOLD, Color.WHITE)));
        titleCell.setBackgroundColor(new Color(15, 59, 140)); // #0f3b8c
        titleCell.setHorizontalAlignment(Element.ALIGN_CENTER);
        titleCell.setPadding(10);
        titleCell.setBorder(Rectangle.NO_BORDER);
        banner.addCell(titleCell);

        PdfPCell subtitleCell = new PdfPCell(new Paragraph(
                "Date: " + formattedDate + " (As of 2:00 PM)    |    Hospital: Government Hospital, Virudhachalam", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Font.BOLD, Color.WHITE)));
        subtitleCell.setBackgroundColor(new Color(15, 59, 140));
        subtitleCell.setHorizontalAlignment(Element.ALIGN_CENTER);
        subtitleCell.setPadding(8);
        subtitleCell.setBorder(Rectangle.NO_BORDER);
        banner.addCell(subtitleCell);
        
        document.add(banner);
        document.add(new Paragraph("\n"));

        // 2. Patients Details Table
        float[] columnWidths = {3f, 10f, 12f, 5f, 5f, 4f, 9f};
        PdfPTable table = new PdfPTable(columnWidths);
        table.setWidthPercentage(100);

        String[] headers = {"S.No.", "Ward", "Patient Name", "Diet Req.", "Self Food", "Egg", "Remarks"};
        for (String header : headers) {
            PdfPCell cell = new PdfPCell(new Paragraph(header, 
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Font.BOLD, new Color(15, 59, 140))));
            cell.setBackgroundColor(new Color(241, 245, 249)); // #f1f5f9
            cell.setHorizontalAlignment(Element.ALIGN_CENTER);
            cell.setPadding(6);
            cell.setBorderColor(new Color(203, 213, 225));
            table.addCell(cell);
        }

        if (patients.isEmpty()) {
            PdfPCell emptyCell = new PdfPCell(new Paragraph("No active inpatients found for this date.", 
                    FontFactory.getFont(FontFactory.HELVETICA, 10)));
            emptyCell.setColspan(7);
            emptyCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            emptyCell.setPadding(15);
            table.addCell(emptyCell);
        } else {
            int sNo = 1;
            for (Map<String, Object> p : patients) {
                String patientId = (String) p.get("patientId");
                String patientName = (String) p.get("patientName");
                String wardName = (String) p.get("wardName");
                Boolean dietReq = (Boolean) p.get("dietRequired");
                Boolean selfFood = (Boolean) p.get("selfFood");
                Boolean eggReq = (Boolean) p.get("eggRequired");
                String remarks = (String) p.get("dietRemarks");

                // Check for HD unit override
                boolean isHd = "HD Unit".equalsIgnoreCase(wardName);
                if (isHd) {
                    dietReq = false;
                    selfFood = true;
                    eggReq = false;
                }

                // Check for egg allowance override
                boolean isEggAllowed = "Labour Ward".equalsIgnoreCase(wardName) || 
                                       "PS Ward".equalsIgnoreCase(wardName) || 
                                       "Family Welfare Ward".equalsIgnoreCase(wardName);
                if (!isEggAllowed || isBabyName(patientName)) {
                    eggReq = false;
                }

                table.addCell(createCell(String.valueOf(sNo++), Element.ALIGN_CENTER));
                table.addCell(createCell(getDisplayWardName(wardName), Element.ALIGN_LEFT));
                table.addCell(createCell(patientName, Element.ALIGN_LEFT));
                table.addCell(createCell(Boolean.TRUE.equals(dietReq) ? "[ X ]" : "[   ]", Element.ALIGN_CENTER));
                table.addCell(createCell(Boolean.TRUE.equals(selfFood) ? "[ X ]" : "[   ]", Element.ALIGN_CENTER));
                table.addCell(createCell(Boolean.TRUE.equals(eggReq) ? "[ X ]" : "[   ]", Element.ALIGN_CENTER));
                table.addCell(createCell(remarks != null ? remarks : "", Element.ALIGN_LEFT));
            }
        }
        document.add(table);
        document.add(new Paragraph("\n"));

        // 3. Abstract Section
        Paragraph absTitle = new Paragraph("Ward-wise Abstract", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12, Font.BOLD, new Color(15, 59, 140)));
        absTitle.setAlignment(Element.ALIGN_CENTER);
        document.add(absTitle);
        document.add(new Paragraph("\n"));

        float[] absWidths = {12f, 6f, 6f, 6f, 6f};
        PdfPTable absTable = new PdfPTable(absWidths);
        absTable.setWidthPercentage(100);

        String[] absHeaders = {"Ward", "Total Patients", "Diet Required", "Self Food", "Egg"};
        for (String header : absHeaders) {
            PdfPCell cell = new PdfPCell(new Paragraph(header, 
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Font.BOLD, new Color(15, 59, 140))));
            cell.setBackgroundColor(new Color(248, 250, 252)); // #f8fafc
            cell.setHorizontalAlignment(Element.ALIGN_CENTER);
            cell.setPadding(6);
            cell.setBorderColor(new Color(203, 213, 225));
            absTable.addCell(cell);
        }

        int grandTotalPatients = 0;
        int grandTotalDiet = 0;
        int grandTotalSelf = 0;
        int grandTotalEgg = 0;

        List<String> dynamicWardList = patients.stream()
                .map(p -> (String) p.get("wardName"))
                .map(w -> w != null && !w.trim().isEmpty() ? w.trim() : "Unassigned")
                .distinct()
                .sorted()
                .collect(java.util.stream.Collectors.toList());

        for (String ward : dynamicWardList) {
            int total = 0;
            int diet = 0;
            int self = 0;
            int egg = 0;

            boolean isHd = "HD Unit".equalsIgnoreCase(ward);
            boolean isEggAllowed = "Labour Ward".equalsIgnoreCase(ward) || 
                                   "PS Ward".equalsIgnoreCase(ward) || 
                                   "Family Welfare Ward".equalsIgnoreCase(ward);

            for (Map<String, Object> p : patients) {
                String pWardRaw = (String) p.get("wardName");
                String pWard = pWardRaw != null && !pWardRaw.trim().isEmpty() ? pWardRaw.trim() : "Unassigned";
                boolean matches = pWard.equals(ward);
                
                if (matches) {
                    total++;
                    if (isHd) {
                        self++;
                    } else {
                        if (Boolean.TRUE.equals(p.get("dietRequired"))) diet++;
                        if (Boolean.TRUE.equals(p.get("selfFood"))) self++;
                        if (isEggAllowed && Boolean.TRUE.equals(p.get("eggRequired")) && !isBabyName((String) p.get("patientName"))) egg++;
                    }
                }
            }

            grandTotalPatients += total;
            grandTotalDiet += diet;
            grandTotalSelf += self;
            grandTotalEgg += egg;

            absTable.addCell(createCell(getDisplayWardName(ward), Element.ALIGN_LEFT));
            absTable.addCell(createCell(String.valueOf(total), Element.ALIGN_CENTER));
            absTable.addCell(createCell(String.valueOf(diet), Element.ALIGN_CENTER));
            absTable.addCell(createCell(String.valueOf(self), Element.ALIGN_CENTER));
            absTable.addCell(createCell(String.valueOf(egg), Element.ALIGN_CENTER));
        }

        // Grand Total row
        PdfPCell gtLabelCell = new PdfPCell(new Paragraph("Grand Total", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Font.BOLD, new Color(15, 59, 140))));
        gtLabelCell.setBackgroundColor(new Color(241, 245, 249));
        gtLabelCell.setPadding(6);
        gtLabelCell.setBorderColor(new Color(203, 213, 225));
        absTable.addCell(gtLabelCell);

        absTable.addCell(createCellBold(String.valueOf(grandTotalPatients), Element.ALIGN_CENTER));
        absTable.addCell(createCellBold(String.valueOf(grandTotalDiet), Element.ALIGN_CENTER));
        absTable.addCell(createCellBold(String.valueOf(grandTotalSelf), Element.ALIGN_CENTER));
        absTable.addCell(createCellBold(String.valueOf(grandTotalEgg), Element.ALIGN_CENTER));

        document.add(absTable);
        document.add(new Paragraph("\n\n\n"));

        // 4. Signature Block
        PdfPTable sigTable = new PdfPTable(1);
        sigTable.setWidthPercentage(100);
        PdfPCell sigCell = new PdfPCell(new Paragraph("Signature of Nursing Superintendent\n\n___________________", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Font.BOLD)));
        sigCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
        sigCell.setBorder(Rectangle.NO_BORDER);
        sigTable.addCell(sigCell);
        document.add(sigTable);

        document.close();
        return out.toByteArray();
    }

    private boolean isBabyName(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase();
        return lower.contains("b/o") || lower.contains("baby of");
    }

    private PdfPCell createCell(String text, int alignment) {
        PdfPCell cell = new PdfPCell(new Paragraph(text, FontFactory.getFont(FontFactory.HELVETICA, 9)));
        cell.setHorizontalAlignment(alignment);
        cell.setPadding(5);
        cell.setBorderColor(new Color(203, 213, 225));
        return cell;
    }

    private PdfPCell createCellBold(String text, int alignment) {
        PdfPCell cell = new PdfPCell(new Paragraph(text, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Font.BOLD)));
        cell.setBackgroundColor(new Color(241, 245, 249));
        cell.setHorizontalAlignment(alignment);
        cell.setPadding(5);
        cell.setBorderColor(new Color(203, 213, 225));
        return cell;
    }

    /**
     * Sends the diet report email for a specific date to the configured addresses.
     */
    public void sendDietReportEmail(LocalDate date) throws Exception {
        byte[] pdfBytes = generateDietReportPdf(date);
        String formattedDate = date.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"));

        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setFrom("rajaji.gh@gmail.com");
        
        String[] recipients = {"rajaji.gh@gmail.com", "viruthachalamgh@gmail.com"};
        helper.setTo(recipients);
        helper.setSubject("Hospital Diet-" + formattedDate);
        helper.setText("Dear Team,\n\nPlease find attached the Hospital Inpatients Diet Report as of 2:00 PM today (" + formattedDate + ").\n\nBest Regards,\nGovernment Hospital, Virudhachalam");

        helper.addAttachment("Hospital-Diet-" + formattedDate + ".pdf", new ByteArrayResource(pdfBytes));

        mailSender.send(message);
        System.out.println("Diet Report Email successfully sent to " + String.join(", ", recipients) + " for date: " + formattedDate);

        // Send WhatsApp report asynchronously
        try {
            sendDietReportWhatsApp(date, pdfBytes);
        } catch (Exception we) {
            System.err.println("Failed to send WhatsApp report: " + we.getMessage());
        }
    }

    /**
     * Sends the diet report via WhatsApp to configured recipients using base64 PDF upload.
     */
    public void sendDietReportWhatsApp(LocalDate date, byte[] pdfBytes) {
        if (whatsappInstanceId == null || whatsappInstanceId.trim().isEmpty() ||
            whatsappToken == null || whatsappToken.trim().isEmpty() ||
            whatsappRecipients == null || whatsappRecipients.trim().isEmpty()) {
            System.out.println("WhatsApp report skipped: Credentials or recipients not set in application.properties.");
            return;
        }

        String formattedDate = date.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"));
        String base64Pdf = java.util.Base64.getEncoder().encodeToString(pdfBytes);
        String documentDataUri = "data:application/pdf;base64," + base64Pdf;

        String[] recipients = whatsappRecipients.split(",");
        for (String recipient : recipients) {
            try {
                String cleanRecipient = recipient.trim();
                if (cleanRecipient.isEmpty()) continue;

                String urlStr = "https://api.ultramsg.com/" + whatsappInstanceId + "/messages/document";
                java.net.URL url = new java.net.URL(urlStr);
                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");

                String postData = "token=" + java.net.URLEncoder.encode(whatsappToken, "UTF-8") +
                                  "&to=" + java.net.URLEncoder.encode(cleanRecipient, "UTF-8") +
                                  "&filename=" + java.net.URLEncoder.encode("Hospital-Diet-" + formattedDate + ".pdf", "UTF-8") +
                                  "&document=" + java.net.URLEncoder.encode(documentDataUri, "UTF-8") +
                                  "&caption=" + java.net.URLEncoder.encode("Hospital Diet-" + formattedDate, "UTF-8");

                byte[] postDataBytes = postData.getBytes("UTF-8");
                conn.setRequestProperty("Content-Length", String.valueOf(postDataBytes.length));
                try (java.io.OutputStream os = conn.getOutputStream()) {
                    os.write(postDataBytes);
                }

                int responseCode = conn.getResponseCode();
                if (responseCode >= 200 && responseCode < 300) {
                    System.out.println("WhatsApp report successfully sent to: " + cleanRecipient);
                } else {
                    System.err.println("Failed to send WhatsApp report to: " + cleanRecipient + ". Response code: " + responseCode);
                }
            } catch (Exception e) {
                System.err.println("Error sending WhatsApp to " + recipient + ": " + e.getMessage());
                e.printStackTrace();
            }
        }
    }

    /**
     * Runs automatically at 4:00 PM (16:00:00) every single day.
     */
    @Scheduled(cron = "0 0 16 * * *")
    public void scheduleDailyDietReport() {
        System.out.println("Scheduler triggered: Generating and sending daily email and WhatsApp diet reports...");
        try {
            sendDietReportEmail(LocalDate.now());
        } catch (Exception e) {
            System.err.println("Scheduled Diet Report failed: " + e.getMessage());
            e.printStackTrace();
        }
    }
}

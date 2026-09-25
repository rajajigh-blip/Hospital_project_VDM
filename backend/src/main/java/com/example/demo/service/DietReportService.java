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

    public static final List<String> STANDARD_WARDS_ORDER = java.util.Arrays.asList(
        "Male Ward-1",
        "Male Ward-2",
        "Female Ward-1",
        "Female Ward-2",
        "Children Ward",
        "Labour Ward",
        "Eye Ward",
        "CMCHIS Male Ward",
        "CMCHIS Female Ward",
        "Dialysis Patient admitted in AE Ward",
        "PS Ward",
        "SNCU"
    );

    public static String normalizeWardName(String ward) {
        if (ward == null || ward.trim().isEmpty()) return "Other Ward";
        String s = ward.trim().toLowerCase().replaceAll("[\\s\\-_.]", "");
        if (s.contains("sncu")) return "SNCU";
        if (s.equals("ps") || s.startsWith("ps") || s.contains("plasticsurgery")) return "PS Ward";
        if (s.contains("dialysis") || s.contains("hd") || s.contains("ae")) return "Dialysis Patient admitted in AE Ward";
        if (s.contains("cmchis")) {
            if (s.contains("female") || s.endsWith("f") || s.contains("fem")) return "CMCHIS Female Ward";
            return "CMCHIS Male Ward";
        }
        if (s.contains("labour") || s.contains("labor") || s.equals("labw")) return "Labour Ward";
        if (s.contains("child") || s.equals("ch")) return "Children Ward";
        if (s.contains("eye")) return "Eye Ward";
        if (s.contains("female")) {
            if (s.contains("2") || s.equals("f2")) return "Female Ward-2";
            return "Female Ward-1";
        }
        if (s.equals("f1")) return "Female Ward-1";
        if (s.equals("f2")) return "Female Ward-2";
        if (s.contains("male")) {
            if (s.contains("2") || s.equals("m2")) return "Male Ward-2";
            return "Male Ward-1";
        }
        if (s.equals("m1")) return "Male Ward-1";
        if (s.equals("m2")) return "Male Ward-2";
        return ward.trim();
    }

    private String getDisplayWardName(String ward) {
        return normalizeWardName(ward);
    }

    private boolean isHdWard(String ward) {
        if (ward == null) return false;
        String lower = ward.toLowerCase();
        return lower.contains("hd") || lower.contains("dialysis") || lower.contains("ae");
    }

    private boolean isEggWard(String ward) {
        if (ward == null) return false;
        String lower = ward.toLowerCase();
        return lower.contains("labour") || 
               lower.contains("ps ward") || 
               lower.contains("maternity") || 
               lower.contains("family welfare") ||
               ward.contains("மகப்பேறு") ||
               ward.contains("குடும்பநலம்");
    }

    private boolean isBabyName(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase();
        return lower.contains("b/o") || lower.contains("baby of");
    }

    private String formatTime12Hour(Object timeObj) {
        if (timeObj == null) return "";
        String str = timeObj.toString().trim();
        if (str.isEmpty()) return "";
        if (str.toUpperCase().contains("AM") || str.toUpperCase().contains("PM")) {
            return str;
        }
        try {
            String[] parts = str.split(":");
            int hour = Integer.parseInt(parts[0].trim());
            int minute = parts.length > 1 ? Integer.parseInt(parts[1].trim()) : 0;
            String ampm = hour >= 12 ? "PM" : "AM";
            int h12 = hour % 12;
            if (h12 == 0) h12 = 12;
            return String.format("%02d:%02d %s", h12, minute, ampm);
        } catch (Exception e) {
            return str;
        }
    }

    private String formatAgeSex(Object ageObj, Object genderObj) {
        String ageStr = ageObj != null ? ageObj.toString() : "";
        String genderStr = "";
        if (genderObj != null) {
            String g = genderObj.toString().trim();
            if (!g.isEmpty()) {
                genderStr = g.substring(0, 1).toUpperCase();
            }
        }
        return ageStr + " / " + genderStr;
    }

    private String getDietDateStr(Map<String, Object> p) {
        Object dd = p.get("dietDate");
        if (dd != null && !dd.toString().trim().isEmpty()) {
            return dd.toString().trim();
        }
        Object admDateObj = p.get("admissionDate");
        if (admDateObj == null) return "";
        try {
            LocalDate admDate = LocalDate.parse(admDateObj.toString().substring(0, 10));
            Object admTimeObj = p.get("admissionTime");
            int mins = 0;
            if (admTimeObj != null) {
                String t = admTimeObj.toString().toUpperCase();
                boolean isPm = t.contains("PM");
                boolean isAm = t.contains("AM");
                String digits = t.replaceAll("[^0-9:]", "");
                String[] parts = digits.split(":");
                int hh = parts.length > 0 && !parts[0].isEmpty() ? Integer.parseInt(parts[0]) : 0;
                int mm = parts.length > 1 && !parts[1].isEmpty() ? Integer.parseInt(parts[1]) : 0;
                if (isPm && hh != 12) hh += 12;
                if (isAm && hh == 12) hh = 0;
                mins = hh * 60 + mm;
            }
            int addDays = (mins >= 840) ? 2 : 1;
            return admDate.plusDays(addDays).toString();
        } catch (Exception e) {
            return admDateObj.toString();
        }
    }

    /**
     * Generates a PDF byte array for the diet report on a specific date.
     */
    public byte[] generateDietReportPdf(LocalDate date) throws Exception {
        return generateDietReportPdf(date, null);
    }

    /**
     * Generates a PDF byte array for the diet report matching Picture 5 layout.
     */
    public byte[] generateDietReportPdf(LocalDate date, List<Map<String, Object>> explicitPatients) throws Exception {
        List<Map<String, Object>> patients = (explicitPatients != null && !explicitPatients.isEmpty())
                ? explicitPatients
                : patientService.getActivePatientsOnDate(date);
        String formattedDate = date.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"));

        // Pre-calculate Total Diet and Total Eggs for the Top Header Summary
        int totalDietRequired = 0;
        int totalEggsRequired = 0;

        for (Map<String, Object> p : patients) {
            String wName = (String) p.get("wardName");
            String normW = normalizeWardName(wName);
            p.put("wardName", normW);

            String pName = (String) p.get("patientName");
            boolean isHd = isHdWard(normW);
            boolean isSncu = "SNCU".equalsIgnoreCase(normW);
            boolean isBaby = isBabyName(pName);
            boolean noDietAllowed = isHd || isSncu || isBaby;

            boolean dietReq = noDietAllowed ? false : Boolean.TRUE.equals(p.get("dietRequired"));
            boolean eggReq = (isEggWard(normW) && !isBaby && !noDietAllowed) ? Boolean.TRUE.equals(p.get("eggRequired")) : false;

            if (dietReq) totalDietRequired++;
            if (eggReq) totalEggsRequired++;
        }

        Document document = new Document(PageSize.A4, 20, 20, 20, 20);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        PdfWriter.getInstance(document, out);
        document.open();

        // 1. Header Banner
        PdfPTable banner = new PdfPTable(1);
        banner.setWidthPercentage(100);
        
        PdfPCell titleCell = new PdfPCell(new Paragraph("INPATIENTS FOOD SUPPLY CALCULATION", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 15, Font.BOLD, Color.WHITE)));
        titleCell.setBackgroundColor(new Color(15, 59, 140)); // #0f3b8c
        titleCell.setHorizontalAlignment(Element.ALIGN_CENTER);
        titleCell.setPadding(8);
        titleCell.setBorder(Rectangle.NO_BORDER);
        banner.addCell(titleCell);

        PdfPCell subtitleCell = new PdfPCell(new Paragraph(
                "Date: " + formattedDate + " (As of 2:00 PM)    |    Hospital: Government Hospital, Virudhachalam", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Font.BOLD, Color.WHITE)));
        subtitleCell.setBackgroundColor(new Color(15, 59, 140));
        subtitleCell.setHorizontalAlignment(Element.ALIGN_CENTER);
        subtitleCell.setPadding(5);
        subtitleCell.setBorder(Rectangle.NO_BORDER);
        banner.addCell(subtitleCell);

        // Header Summary requested by User: TOTAL DIET and No. of EGGS (only these two, in English)
        PdfPCell summaryCell = new PdfPCell(new Paragraph(
                "TOTAL DIET: " + totalDietRequired + "        |        No. of EGGS: " + totalEggsRequired, 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Font.BOLD, Color.WHITE)));
        summaryCell.setBackgroundColor(new Color(10, 42, 102));
        summaryCell.setHorizontalAlignment(Element.ALIGN_CENTER);
        summaryCell.setPadding(6);
        summaryCell.setBorder(Rectangle.NO_BORDER);
        banner.addCell(summaryCell);
        
        document.add(banner);
        document.add(new Paragraph(" "));

        // 2. Patients Details Table - 7 Columns matching user's requested layout exactly
        float[] columnWidths = {3.5f, 13f, 17f, 6.5f, 6.5f, 5.5f, 16f};
        PdfPTable table = new PdfPTable(columnWidths);
        table.setWidthPercentage(100);
        table.setHeaderRows(1);

        String[] headers = {"S.No.", "Ward", "Patient Name", "Diet Req.", "Self Food", "Egg", "Remarks"};
        for (String header : headers) {
            PdfPCell cell = new PdfPCell(new Paragraph(header, 
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9f, Font.BOLD, new Color(15, 59, 140))));
            cell.setBackgroundColor(new Color(241, 245, 249)); // #f1f5f9
            cell.setHorizontalAlignment(
                (header.equals("Patient Name") || header.equals("Ward") || header.equals("Remarks")) 
                    ? Element.ALIGN_LEFT : Element.ALIGN_CENTER
            );
            cell.setPadding(5);
            cell.setBorderColor(new Color(203, 213, 225));
            table.addCell(cell);
        }

        if (patients.isEmpty()) {
            PdfPCell emptyCell = new PdfPCell(new Paragraph("No active inpatients found for this date.", 
                    FontFactory.getFont(FontFactory.HELVETICA, 9)));
            emptyCell.setColspan(7);
            emptyCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            emptyCell.setPadding(15);
            table.addCell(emptyCell);
        } else {
            int sNo = 1;
            Color greenTick = new Color(22, 163, 74); // #16a34a Bold Green
            Color redTick = new Color(220, 38, 38);   // #dc2626 Bold Red

            for (Map<String, Object> p : patients) {
                String patientName = p.get("patientName") != null ? p.get("patientName").toString() : "";
                String wardName = p.get("wardName") != null ? p.get("wardName").toString() : "";

                boolean isHd = isHdWard(wardName);
                boolean isSncu = "SNCU".equalsIgnoreCase(wardName);
                boolean isBaby = isBabyName(patientName);
                boolean noDietAllowed = isHd || isSncu || isBaby;

                boolean dietReq = noDietAllowed ? false : Boolean.TRUE.equals(p.get("dietRequired"));
                boolean selfFood = noDietAllowed ? true : Boolean.TRUE.equals(p.get("selfFood"));

                boolean isEggAllowed = isEggWard(wardName);
                boolean eggReq = (isEggAllowed && !isBaby && !noDietAllowed) ? Boolean.TRUE.equals(p.get("eggRequired")) : false;

                String remarks = p.get("dietRemarks") != null ? p.get("dietRemarks").toString() : "";

                table.addCell(createCell(String.valueOf(sNo++), Element.ALIGN_CENTER, 8.5f));
                table.addCell(createCell(wardName, Element.ALIGN_LEFT, 8.5f));
                table.addCell(createCell(patientName, Element.ALIGN_LEFT, 8.5f));
                table.addCell(createCheckmarkCell(dietReq, greenTick));
                table.addCell(createCheckmarkCell(selfFood, redTick));
                table.addCell(createCheckmarkCell(eggReq, greenTick));
                table.addCell(createCell(remarks, Element.ALIGN_LEFT, 8.5f));
            }
        }
        document.add(table);
        document.add(new Paragraph(" "));

        // 3. Abstract Section
        Paragraph absTitle = new Paragraph("Ward-wise Abstract", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, Font.BOLD, new Color(15, 59, 140)));
        absTitle.setAlignment(Element.ALIGN_CENTER);
        document.add(absTitle);
        document.add(new Paragraph(" "));

        float[] absWidths = {22f, 10f, 10f, 10f, 10f};
        PdfPTable absTable = new PdfPTable(absWidths);
        absTable.setWidthPercentage(80);
        absTable.setHorizontalAlignment(Element.ALIGN_CENTER);
        absTable.setHeaderRows(1);

        String[] absHeaders = {"Ward", "Total Patients", "Diet Required", "Self Food", "Egg"};
        for (String header : absHeaders) {
            PdfPCell cell = new PdfPCell(new Paragraph(header, 
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Font.BOLD, new Color(15, 59, 140))));
            cell.setBackgroundColor(new Color(248, 250, 252)); // #f8fafc
            cell.setHorizontalAlignment(header.equals("Ward") ? Element.ALIGN_LEFT : Element.ALIGN_CENTER);
            cell.setPadding(5);
            cell.setBorderColor(new Color(203, 213, 225));
            absTable.addCell(cell);
        }

        int grandTotalPatients = 0;
        int grandTotalDiet = 0;
        int grandTotalSelf = 0;
        int grandTotalEgg = 0;

        for (Map<String, Object> p : patients) {
            String pWard = (String) p.get("wardName");
            p.put("wardName", normalizeWardName(pWard));
        }

        List<String> presentWards = patients.stream()
                .map(p -> (String) p.get("wardName"))
                .distinct()
                .collect(java.util.stream.Collectors.toList());

        List<String> sortedWards = new ArrayList<>();
        for (String stdWard : STANDARD_WARDS_ORDER) {
            if (presentWards.contains(stdWard)) {
                sortedWards.add(stdWard);
            }
        }
        for (String w : presentWards) {
            if (!sortedWards.contains(w)) {
                sortedWards.add(w);
            }
        }

        for (String ward : sortedWards) {
            int total = 0;
            int diet = 0;
            int self = 0;
            int egg = 0;

            boolean noDietWard = isHdWard(ward) || "SNCU".equalsIgnoreCase(ward);
            boolean isEggAllowed = isEggWard(ward);

            for (Map<String, Object> p : patients) {
                String pWard = (String) p.get("wardName");
                if (ward.equalsIgnoreCase(pWard)) {
                    total++;
                    String pName = (String) p.get("patientName");
                    boolean isBaby = isBabyName(pName);
                    boolean noDietAllowed = noDietWard || isBaby;

                    if (noDietAllowed) {
                        self++;
                    } else {
                        if (Boolean.TRUE.equals(p.get("dietRequired"))) diet++;
                        if (Boolean.TRUE.equals(p.get("selfFood"))) self++;
                        if (isEggAllowed && Boolean.TRUE.equals(p.get("eggRequired"))) egg++;
                    }
                }
            }

            grandTotalPatients += total;
            grandTotalDiet += diet;
            grandTotalSelf += self;
            grandTotalEgg += egg;

            absTable.addCell(createCell(ward, Element.ALIGN_LEFT, 8.5f));
            absTable.addCell(createCell(String.valueOf(total), Element.ALIGN_CENTER, 8.5f));
            absTable.addCell(createCellBold(String.valueOf(diet), Element.ALIGN_CENTER, 8.5f));
            absTable.addCell(createCell(String.valueOf(self), Element.ALIGN_CENTER, 8.5f));
            absTable.addCell(createCell(String.valueOf(egg), Element.ALIGN_CENTER, 8.5f));
        }

        // Grand Total row
        PdfPCell gtLabelCell = new PdfPCell(new Paragraph("Total", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Font.BOLD, new Color(15, 59, 140))));
        gtLabelCell.setBackgroundColor(new Color(241, 245, 249));
        gtLabelCell.setPadding(5);
        gtLabelCell.setBorderColor(new Color(203, 213, 225));
        absTable.addCell(gtLabelCell);

        absTable.addCell(createCellBold(String.valueOf(grandTotalPatients), Element.ALIGN_CENTER, 9));
        absTable.addCell(createCellBold(String.valueOf(grandTotalDiet), Element.ALIGN_CENTER, 9));
        absTable.addCell(createCellBold(String.valueOf(grandTotalSelf), Element.ALIGN_CENTER, 9));
        absTable.addCell(createCellBold(String.valueOf(grandTotalEgg), Element.ALIGN_CENTER, 9));

        document.add(absTable);
        document.add(new Paragraph(" \n"));

        // 4. Signature Block
        PdfPTable sigTable = new PdfPTable(1);
        sigTable.setWidthPercentage(90);
        PdfPCell sigCell = new PdfPCell(new Paragraph("Signature of Nursing Superintendent\n\n___________________", 
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9.5f, Font.BOLD)));
        sigCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
        sigCell.setBorder(Rectangle.NO_BORDER);
        sigTable.addCell(sigCell);
        document.add(sigTable);

        document.close();
        return out.toByteArray();
    }

    private PdfPCell createCell(String text, int alignment, float fontSize) {
        PdfPCell cell = new PdfPCell(new Paragraph(text != null ? text : "", FontFactory.getFont(FontFactory.HELVETICA, fontSize)));
        cell.setHorizontalAlignment(alignment);
        cell.setPadding(4);
        cell.setBorderColor(new Color(203, 213, 225));
        return cell;
    }

    private PdfPCell createCellBold(String text, int alignment, float fontSize) {
        PdfPCell cell = new PdfPCell(new Paragraph(text != null ? text : "", FontFactory.getFont(FontFactory.HELVETICA_BOLD, fontSize, Font.BOLD)));
        cell.setBackgroundColor(new Color(248, 250, 252));
        cell.setHorizontalAlignment(alignment);
        cell.setPadding(4);
        cell.setBorderColor(new Color(203, 213, 225));
        return cell;
    }

    static class CheckmarkCellEvent implements PdfPCellEvent {
        private final boolean checked;
        private final Color strokeColor;

        public CheckmarkCellEvent(boolean checked, Color strokeColor) {
            this.checked = checked;
            this.strokeColor = strokeColor;
        }

        @Override
        public void cellLayout(PdfPCell cell, Rectangle position, PdfContentByte[] canvases) {
            PdfContentByte cb = canvases[PdfPTable.TEXTCANVAS];
            float cx = (position.getLeft() + position.getRight()) / 2f;
            float cy = (position.getBottom() + position.getTop()) / 2f;

            cb.saveState();
            if (checked) {
                // Steep, tall, elegant checkmark matching Image 2
                cb.setLineWidth(2.3f);
                cb.setLineCap(PdfContentByte.LINE_CAP_ROUND);
                cb.setLineJoin(PdfContentByte.LINE_JOIN_ROUND);
                cb.setColorStroke(strokeColor != null ? strokeColor : new Color(22, 163, 74));
                cb.moveTo(cx - 3.8f, cy - 0.5f);
                cb.lineTo(cx - 0.8f, cy - 4.5f);
                cb.lineTo(cx + 4.2f, cy + 6.0f);
                cb.stroke();
            } else {
                // Subtle light gray dash matching Image 2
                cb.setLineWidth(1.2f);
                cb.setLineCap(PdfContentByte.LINE_CAP_ROUND);
                cb.setColorStroke(new Color(203, 213, 225));
                cb.moveTo(cx - 3.8f, cy);
                cb.lineTo(cx + 3.8f, cy);
                cb.stroke();
            }
            cb.restoreState();
        }
    }

    private PdfPCell createCheckmarkCell(boolean checked, Color strokeColor) {
        PdfPCell cell = new PdfPCell();
        cell.setHorizontalAlignment(Element.ALIGN_CENTER);
        cell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        cell.setPadding(3);
        cell.setBorderColor(new Color(203, 213, 225));
        cell.setCellEvent(new CheckmarkCellEvent(checked, strokeColor));
        Paragraph p = new Paragraph(" ", FontFactory.getFont(FontFactory.HELVETICA, 8));
        cell.addElement(p);
        return cell;
    }

    /**
     * Sends the diet report email for a specific date to the configured addresses.
     */
    public void sendDietReportEmail(LocalDate date) throws Exception {
        sendDietReportEmail(date, null);
    }

    /**
     * Sends the diet report email for a specific date with optional explicit patient records.
     */
    public void sendDietReportEmail(LocalDate date, List<Map<String, Object>> explicitPatients) throws Exception {
        byte[] pdfBytes = generateDietReportPdf(date, explicitPatients);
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

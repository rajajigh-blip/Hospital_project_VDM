package com.example.demo.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

@Service
public class DashboardReportScheduler {

    @Autowired
    private PatientService patientService;

    @Autowired
    private NotificationService notificationService;

    // The mobile numbers to send the shift report to
    private final String[] adminNumbers = {"9442831005", "7358125430"};

    // Runs at 00:00, 06:00, 12:00, and 18:00 every day in Asia/Kolkata timezone
    @Scheduled(cron = "0 0 0,6,12,18 * * ?", zone = "Asia/Kolkata")
    public void sendShiftReport() {
        try {
            // Get today's stats (null defaults to today in PatientService)
            Map<String, Object> stats = patientService.getDashboardStats(null);

            LocalDateTime now = LocalDateTime.now(java.time.ZoneId.of("Asia/Kolkata"));
            String dateStr = now.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"));
            String timeStr = now.format(DateTimeFormatter.ofPattern("hh:mm a"));

            StringBuilder sb = new StringBuilder();
            sb.append("*🏥 GH VRIDHACHALAM - DASHBOARD REPORT*\n");
            sb.append("📅 Date: ").append(dateStr).append("\n");
            sb.append("⏰ Time: ").append(timeStr).append("\n\n");

            sb.append("🟢 Today's Admissions: ").append(stats.getOrDefault("todaysAdmissions", 0)).append("\n");
            sb.append("🔴 Today's Discharges: ").append(stats.getOrDefault("todaysDischarges", 0)).append("\n");
            sb.append("🟣 No. of Occupied Beds: ").append(stats.getOrDefault("occupiedBeds", 0)).append("\n");
            sb.append("🛏️ Sanctioned Beds: ").append(stats.getOrDefault("sanctionedBeds", 368)).append("\n");
            
            // Calculate Bed Occupancy %
            int occupied = 0;
            int sanctioned = 368;
            if (stats.get("occupiedBeds") instanceof Number) {
                occupied = ((Number) stats.get("occupiedBeds")).intValue();
            }
            if (stats.get("sanctionedBeds") instanceof Number) {
                sanctioned = ((Number) stats.get("sanctionedBeds")).intValue();
            }
            double occupancyPercent = sanctioned > 0 ? ((double) occupied / sanctioned) * 100 : 0.0;
            sb.append(String.format("🔵 Bed Occupancy: %.2f %%\n\n", occupancyPercent));

            sb.append("*🕒 Shift-wise Admissions:*\n");
            sb.append("- Shift 1 (12 AM - 6 AM): ").append(stats.getOrDefault("shift1Admissions", 0)).append("\n");
            sb.append("- Shift 2 (6 AM - 12 PM): ").append(stats.getOrDefault("shift2Admissions", 0)).append("\n");
            sb.append("- Shift 3 (12 PM - 6 PM): ").append(stats.getOrDefault("shift3Admissions", 0)).append("\n");
            sb.append("- Shift 4 (6 PM - 12 AM): ").append(stats.getOrDefault("shift4Admissions", 0)).append("\n");

            String finalMessage = sb.toString();

            System.out.println("Generating Shift Dashboard Report for " + dateStr + " " + timeStr);

            // Send WhatsApp message to each admin number
            for (String mobileNo : adminNumbers) {
                notificationService.sendCustomWhatsApp(finalMessage, mobileNo);
            }

        } catch (Exception e) {
            System.err.println("Error generating/sending shift report: " + e.getMessage());
        }
    }
}

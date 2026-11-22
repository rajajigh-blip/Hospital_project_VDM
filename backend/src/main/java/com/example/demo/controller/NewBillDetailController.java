package com.example.demo.controller;

import com.example.demo.entity.Company;
import com.example.demo.entity.NewBillDetail;
import com.example.demo.repository.CompanyRepository;
import com.example.demo.service.NewBillDetailService;
import com.example.demo.service.EmailService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.Map;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api/bills")
public class NewBillDetailController {

    @Autowired
    private NewBillDetailService service;

    @Autowired
    private EmailService emailService;

    @Autowired
    private CompanyRepository companyRepository;

    private String activeClearPasscode = null;
    private java.time.LocalDateTime clearPasscodeExpiry = null;

    private String generateRandomPasscode() {
        String chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        java.security.SecureRandom random = new java.security.SecureRandom();
        StringBuilder sb = new StringBuilder("TNGH-");
        for (int i = 0; i < 6; i++) {
            sb.append(chars.charAt(random.nextInt(chars.length())));
        }
        return sb.toString();
    }

    @GetMapping("/next-id")
    public ResponseEntity<String> getNextId(@RequestParam(value = "receivedDate", required = false) String receivedDate,
                                           @RequestParam(value = "invoiceDate", required = false) String invoiceDate) {
        String dateToUse = (invoiceDate != null && !invoiceDate.isBlank()) ? invoiceDate : receivedDate;
        return ResponseEntity.ok(service.generateNextBillRegisterNoForDate(dateToUse));
    }

    private LocalDate parseDateSafe(String dateStr) {
        if (dateStr == null || dateStr.isBlank() || dateStr.equalsIgnoreCase("NIL") || dateStr.equalsIgnoreCase("null")) {
            return null;
        }
        String clean = dateStr.trim();
        try {
            if (clean.matches("^\\d{4}-\\d{1,2}-\\d{1,2}.*")) {
                return LocalDate.parse(clean.substring(0, 10));
            }
            if (clean.matches("^\\d{1,2}[-/.]\\d{1,2}[-/.]\\d{4}")) {
                String[] parts = clean.split("[-/.]");
                int d = Integer.parseInt(parts[0]);
                int m = Integer.parseInt(parts[1]);
                int y = Integer.parseInt(parts[2]);
                return LocalDate.of(y, m, d);
            }
            return LocalDate.parse(clean);
        } catch (Exception e) {
            return null;
        }
    }

    private Double parseAmountSafe(String amountStr) {
        if (amountStr == null || amountStr.isBlank()) return 0.0;
        try {
            String clean = amountStr.replaceAll("[^0-9.]", "");
            return clean.isEmpty() ? 0.0 : Double.parseDouble(clean);
        } catch (Exception e) {
            return 0.0;
        }
    }

    private String normalizeCompanyCodeKey(String code) {
        if (code == null) return "";
        String upper = code.trim().toUpperCase();
        if (upper.isEmpty()) return "";
        String stripped = upper.replaceFirst("^(COMP-|C)0*", "").replaceFirst("^0+", "");
        if (!stripped.isEmpty() && stripped.matches("\\d+")) {
            return stripped;
        }
        return upper.replaceAll("[^A-Z0-9]", "");
    }

    private boolean isValidMasterCompanyCode(String code) {
        if (code == null || code.isBlank()) return false;
        String targetKey = normalizeCompanyCodeKey(code);
        if (targetKey.isEmpty()) return false;
        if (targetKey.matches("\\d+")) {
            try {
                if (companyRepository.findById(Long.parseLong(targetKey)).isPresent()) {
                    return true;
                }
            } catch (NumberFormatException ignored) {}
        }
        for (Company c : companyRepository.findAll()) {
            if (c == null) continue;
            String cKey = normalizeCompanyCodeKey(c.getCompanyCode());
            if (!cKey.isEmpty() && cKey.equals(targetKey)) {
                return true;
            }
        }
        return false;
    }

    @PostMapping(value = "/create", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    public ResponseEntity<?> createBillDetail(
            @RequestParam("billRegisterNo") String billRegisterNo,
            @RequestParam(value = "receivedDate", required = false) String receivedDate,
            @RequestParam(value = "companyCode", required = false) String companyCode,
            @RequestParam(value = "companyGst", required = false) String companyGst,
            @RequestParam(value = "gstNumber", required = false) String gstNumber,
            @RequestParam(value = "companyBank", required = false) String companyBank,
            @RequestParam(value = "bankAccountNumber", required = false) String bankAccountNumber,
            @RequestParam(value = "companyIfsc", required = false) String companyIfsc,
            @RequestParam(value = "ifscCode", required = false) String ifscCode,
            @RequestParam(value = "companyBankName", required = false) String companyBankName,
            @RequestParam(value = "bankName", required = false) String bankName,
            @RequestParam(value = "companyNameAndAddress", required = false) String companyNameAndAddress,
            @RequestParam(value = "invoiceNo", required = false) String invoiceNo,
            @RequestParam(value = "invoiceSubNo", required = false) String invoiceSubNo,
            @RequestParam(value = "invoiceDate", required = false) String invoiceDate,
            @RequestParam(value = "amount", required = false) String amount,
            @RequestParam(value = "supplyOrderNo", required = false) String supplyOrderNo,
            @RequestParam(value = "supplyOrderDate", required = false) String supplyOrderDate,
            @RequestParam(value = "supplyTo", required = false) String supplyTo,
            @RequestParam(value = "billForwardTo", required = false) String billForwardTo,
            @RequestParam(value = "workflowType", required = false, defaultValue = "WAY_1") String workflowType,
            @RequestParam(value = "targetStockOfficer", required = false) String targetStockOfficer,
            @RequestPart(value = "invoiceFile", required = false) MultipartFile invoiceFile,
            @RequestPart(value = "supplyOrderFile", required = false) MultipartFile supplyOrderFile
    ) {
        try {
            NewBillDetail bill = new NewBillDetail();
            bill.setBillRegisterNo(billRegisterNo);
            if (receivedDate != null && !receivedDate.isEmpty()) {
                LocalDate parsedRec = parseDateSafe(receivedDate);
                if (parsedRec != null && parsedRec.isAfter(LocalDate.now())) {
                    return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                            .body(Map.of("message", "Future dates are strictly NOT allowed for Status-Rd Date (Bill Received Date). Only past dates or today's date are accepted.", "success", false));
                }
                bill.setReceivedDate(parsedRec);
            }
            if (companyCode == null || companyCode.isBlank()) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Company Code is mandatory. Please select a valid company from Company Master.", "success", false));
            }
            if (!isValidMasterCompanyCode(companyCode)) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Company Code \"" + companyCode.trim().toUpperCase() + "\" is not found in Company Master.", "success", false));
            }
            if (companyCode != null && !companyCode.isBlank()) bill.setCompanyCode(companyCode.trim().toUpperCase());
            String resolvedGst = (gstNumber != null && !gstNumber.isBlank()) ? gstNumber : companyGst;
            if (resolvedGst != null && !resolvedGst.isBlank()) bill.setGstNumber(resolvedGst.trim().toUpperCase());
            String resolvedBank = (bankAccountNumber != null && !bankAccountNumber.isBlank()) ? bankAccountNumber : companyBank;
            if (resolvedBank != null && !resolvedBank.isBlank()) bill.setBankAccountNumber(resolvedBank.trim());
            String resolvedIfsc = (ifscCode != null && !ifscCode.isBlank()) ? ifscCode : companyIfsc;
            if (resolvedIfsc != null && !resolvedIfsc.isBlank()) bill.setIfscCode(resolvedIfsc.trim().toUpperCase());
            String resolvedBankName = (bankName != null && !bankName.isBlank()) ? bankName : companyBankName;
            if (resolvedBankName != null && !resolvedBankName.isBlank()) bill.setBankName(resolvedBankName.trim().toUpperCase());
            bill.setCompanyNameAndAddress(companyNameAndAddress);
            bill.setInvoiceNo(invoiceNo);
            if (invoiceSubNo != null && !invoiceSubNo.trim().isEmpty()) bill.setInvoiceSubNo(invoiceSubNo.trim());
            if (invoiceDate != null && !invoiceDate.isEmpty()) bill.setInvoiceDate(parseDateSafe(invoiceDate));
            if (amount != null && !amount.isEmpty()) bill.setAmount(parseAmountSafe(amount));
            bill.setSupplyOrderNo(supplyOrderNo);
            if (supplyOrderDate != null && !supplyOrderDate.isEmpty()) bill.setSupplyOrderDate(parseDateSafe(supplyOrderDate));
            bill.setSupplyTo(supplyTo);
            bill.setBillForwardTo(billForwardTo);
            bill.setWorkflowType(workflowType);
            if (targetStockOfficer != null) bill.setTargetStockOfficer(targetStockOfficer);
            bill.setCurrentStage("REGISTERING");

            NewBillDetail saved = service.saveBillDetail(bill, invoiceFile, supplyOrderFile);
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(Map.of(
                            "message", "Bill detail created successfully",
                            "success", true,
                            "id", saved.getId() != null ? saved.getId() : 0L,
                            "billRegisterNo", saved.getBillRegisterNo() != null ? saved.getBillRegisterNo() : "",
                            "bill", saved
                    ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage() != null ? e.getMessage() : "Failed to save bill details", "success", false));
        }
    }

    @PostMapping(value = "/bulk", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> bulkUploadBills(@RequestBody java.util.List<java.util.Map<String, Object>> rawBills) {
        try {
            if (rawBills == null || rawBills.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Empty payload", "success", false));
            }
            java.util.List<NewBillDetail> bills = new java.util.ArrayList<>();
            int rowIdx = 0;
            for (java.util.Map<String, Object> map : rawBills) {
                if (map == null) continue;
                rowIdx++;
                NewBillDetail b = new NewBillDetail();
                if (map.get("billRegisterNo") != null) b.setBillRegisterNo(map.get("billRegisterNo").toString().trim());

                String compAndAddr = map.get("companyNameAndAddress") != null ? map.get("companyNameAndAddress").toString().trim() : "";
                if (compAndAddr.isEmpty() && map.get("companyName") != null) {
                    compAndAddr = map.get("companyName").toString().trim();
                }
                if (compAndAddr.isEmpty()) {
                    throw new IllegalArgumentException("Row " + rowIdx + ": Company Name is mandatory.");
                }
                b.setCompanyNameAndAddress(compAndAddr);
                String rawBulkCode = map.get("companyCode") != null ? map.get("companyCode").toString().trim().toUpperCase() : "";
                if (rawBulkCode.isEmpty()) {
                    throw new IllegalArgumentException("Row " + rowIdx + ": Company Code is mandatory.");
                }
                if (!isValidMasterCompanyCode(rawBulkCode)) {
                    throw new IllegalArgumentException("Row " + rowIdx + ": Company Code \"" + rawBulkCode + "\" is not found in Company Master.");
                }
                b.setCompanyCode(rawBulkCode);
                Object gstObj = map.get("gstNumber") != null ? map.get("gstNumber") : map.get("companyGst");
                if (gstObj != null && !gstObj.toString().isBlank()) {
                    b.setGstNumber(gstObj.toString().trim().toUpperCase());
                }
                Object bankObj = map.get("bankAccountNumber") != null ? map.get("bankAccountNumber") : map.get("companyBank");
                if (bankObj != null && !bankObj.toString().isBlank()) {
                    b.setBankAccountNumber(bankObj.toString().trim());
                }
                Object ifscObj = map.get("ifscCode") != null ? map.get("ifscCode") : map.get("companyIfsc");
                if (ifscObj != null && !ifscObj.toString().isBlank()) {
                    b.setIfscCode(ifscObj.toString().trim().toUpperCase());
                }
                Object bankNameObj = map.get("bankName") != null ? map.get("bankName") : map.get("companyBankName");
                if (bankNameObj != null && !bankNameObj.toString().isBlank()) {
                    b.setBankName(bankNameObj.toString().trim().toUpperCase());
                }

                String invNo = map.get("invoiceNo") != null ? map.get("invoiceNo").toString().trim() : "";
                invNo = invNo.replaceAll("\\s*[|/]\\s*", "-").replaceAll("\\s+", "");
                if (invNo.isEmpty() || !invNo.matches("^(19|20)\\d{2}-\\d+$")) {
                    throw new IllegalArgumentException("Row " + rowIdx + ": Invoice No. is mandatory and must be in YYYY-NO format (e.g. 2026-124).");
                }
                b.setInvoiceNo(invNo);
                if (map.get("invoiceSubNo") != null) b.setInvoiceSubNo(map.get("invoiceSubNo").toString().trim());

                LocalDate recDate = parseSafeLocalDate(map.get("receivedDate"));
                if (recDate != null && recDate.isAfter(LocalDate.now())) {
                    throw new IllegalArgumentException("Row " + rowIdx + ": Future dates are strictly NOT allowed for Status-Rd Date (Bill Received Date).");
                }
                b.setReceivedDate(recDate != null ? recDate : LocalDate.now());

                LocalDate invDate = parseSafeLocalDate(map.get("invoiceDate"));
                if (invDate == null) {
                    throw new IllegalArgumentException("Row " + rowIdx + ": Invoice Date is mandatory and must be in DD-MM-YYYY format.");
                }
                b.setInvoiceDate(invDate);
                b.setSupplyOrderDate(parseSafeLocalDate(map.get("supplyOrderDate")));

                if (map.get("amount") != null && !map.get("amount").toString().trim().isEmpty()) {
                    String cleanedAmt = map.get("amount").toString()
                            .replaceAll("[₹,\\s]", "")
                            .replaceFirst("(?i)^(Rs\\.?|INR)\\s*", "")
                            .trim();
                    if (!cleanedAmt.matches("^\\d+(\\.\\d+)?$")) {
                        throw new IllegalArgumentException("Row " + rowIdx + ": Invoice Amount (₹) must be a valid non-negative number.");
                    }
                    long wholeRupees = new java.math.BigDecimal(cleanedAmt)
                            .setScale(0, java.math.RoundingMode.HALF_UP)
                            .longValue();
                    b.setAmount((double) wholeRupees);
                } else {
                    throw new IllegalArgumentException("Row " + rowIdx + ": Invoice Amount (₹) is mandatory.");
                }
                
                if (map.get("supplyOrderNo") != null) b.setSupplyOrderNo(map.get("supplyOrderNo").toString().trim());
                if (map.get("supplyTo") != null) b.setSupplyTo(map.get("supplyTo").toString().trim());
                if (map.get("billForwardTo") != null) b.setBillForwardTo(map.get("billForwardTo").toString().trim());
                if (map.get("targetStockOfficer") != null) b.setTargetStockOfficer(map.get("targetStockOfficer").toString().trim());
                if (map.get("workflowType") != null) b.setWorkflowType(map.get("workflowType").toString().trim());
                if (map.get("stockBookName") != null) b.setStockBookName(map.get("stockBookName").toString().trim());
                if (map.get("stockBookPageNo") != null) b.setStockBookPageNo(map.get("stockBookPageNo").toString().trim());
                
                bills.add(b);
            }

            List<NewBillDetail> savedBills = service.saveBulkBills(bills);
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(Map.of(
                            "message", savedBills.size() + " bills imported successfully",
                            "success", true,
                            "savedCount", savedBills.size(),
                            "bills", savedBills
                    ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Bulk upload failed: " + e.getMessage(), "success", false));
        }
    }

    private LocalDate parseSafeLocalDate(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        if (s.isEmpty() || s.equals("-") || s.equals("null")) return null;
        try {
            if (s.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
                return LocalDate.parse(s);
            }
            if (s.matches("^\\d{2}[-/]\\d{2}[-/]\\d{4}$")) {
                String[] p = s.split("[-/]");
                return LocalDate.of(Integer.parseInt(p[2]), Integer.parseInt(p[1]), Integer.parseInt(p[0]));
            }
            if (s.length() >= 10) {
                return LocalDate.parse(s.substring(0, 10));
            }
        } catch (Exception ignored) {}
        return null;
    }

    @GetMapping("/check-invoice")
    public ResponseEntity<?> checkInvoiceDuplicate(
            @RequestParam String invoiceNo,
            @RequestParam(required = false, defaultValue = "") String companyName) {
        java.util.Optional<NewBillDetail> duplicateBill = service.getDuplicateInvoice(invoiceNo.trim(), companyName.trim());
        if (duplicateBill.isPresent()) {
            NewBillDetail bill = duplicateBill.get();
            return ResponseEntity.ok(Map.of(
                "duplicate", true,
                "invoiceNo", bill.getInvoiceNo() != null ? bill.getInvoiceNo() : "",
                "invoiceDate", bill.getInvoiceDate() != null ? bill.getInvoiceDate().toString() : "",
                "amount", bill.getAmount() != null ? bill.getAmount() : 0.0,
                "billRegisterNo", bill.getBillRegisterNo() != null ? bill.getBillRegisterNo() : "",
                "companyName", bill.getCompanyNameAndAddress() != null ? bill.getCompanyNameAndAddress() : ""
            ));
        }
        return ResponseEntity.ok(Map.of("duplicate", false));
    }

    @GetMapping
    public ResponseEntity<?> getAllBillDetails(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size);
        return ResponseEntity.ok(service.getAllBillDetailsPaginated(pageable));
    }

    @GetMapping("/registering")
    public ResponseEntity<?> getRegisteringBills(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size);
        return ResponseEntity.ok(service.getRegisteringBillsPaginated(pageable));
    }

    @GetMapping("/master")
    public ResponseEntity<?> getMasterBills(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size);
        return ResponseEntity.ok(service.getMasterBillsPaginated(pageable));
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<byte[]> downloadInvoice(@PathVariable Long id) {
        return service.getAllBillDetails().stream()
            .filter(b -> b.getId().equals(id))
            .findFirst()
            .filter(b -> b.getAttachedInvoiceData() != null)
            .map(b -> ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + b.getAttachedInvoiceName() + "\"")
                    .contentType(MediaType.parseMediaType(b.getAttachedInvoiceType()))
                    .body(b.getAttachedInvoiceData()))
            .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }

    @GetMapping("/{id}/download-supply-order")
    public ResponseEntity<byte[]> downloadSupplyOrder(@PathVariable Long id) {
        return service.getAllBillDetails().stream()
            .filter(b -> b.getId().equals(id))
            .findFirst()
            .filter(b -> b.getAttachedSupplyOrderData() != null)
            .map(b -> ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + b.getAttachedSupplyOrderName() + "\"")
                    .contentType(MediaType.parseMediaType(b.getAttachedSupplyOrderType()))
                    .body(b.getAttachedSupplyOrderData()))
            .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateBill(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        try {
            service.updateBillDetail(id, payload);
            return ResponseEntity.ok(Map.of("success", true, "message", "Bill updated successfully"));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("success", false, "message", "Failed to update bill: " + e.getMessage()));
        }
    }

    // ── Bulk forward selected bills to a stock officer ─────────────────────────
    @PatchMapping("/bulk-forward")
    public ResponseEntity<?> bulkForwardToStockOfficer(@RequestBody Map<String, Object> payload) {
        try {
            @SuppressWarnings("unchecked")
            java.util.List<Number> ids = (java.util.List<Number>) payload.get("ids");
            String stockOfficer = (String) payload.get("stockOfficer");
            if (ids == null || ids.isEmpty() || stockOfficer == null || stockOfficer.isBlank()) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "message", "ids and stockOfficer are required"));
            }
            int updated = service.bulkForwardToStockOfficer(
                ids.stream().map(Number::longValue).toList(), stockOfficer);
            return ResponseEntity.ok(Map.of(
                "success", true,
                "updated", updated,
                "message", updated + " bill(s) forwarded to " + stockOfficer));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }


    @PostMapping("/clear-all/request-passcode")
    public ResponseEntity<?> requestClearPasscode() {
        try {
            String passcode = generateRandomPasscode();
            activeClearPasscode = passcode;
            clearPasscodeExpiry = java.time.LocalDateTime.now().plusMinutes(5);

            emailService.sendClearDataPasscode("rajaji.gh@gmail.com", passcode);

            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Verification code has been successfully generated and sent to rajaji.gh@gmail.com."
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Failed to generate security code: " + e.getMessage(), "success", false));
        }
    }

    @DeleteMapping("/clear-all")
    public ResponseEntity<?> clearAllData(@RequestParam(value = "passcode", required = false) String passcode) {
        try {
            if (activeClearPasscode == null || clearPasscodeExpiry == null) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "No active security passcode found. Please request a new passcode first.", "success", false));
            }
            if (java.time.LocalDateTime.now().isAfter(clearPasscodeExpiry)) {
                activeClearPasscode = null;
                clearPasscodeExpiry = null;
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "The passcode has expired. Please request a new passcode.", "success", false));
            }
            if (passcode == null || !passcode.trim().equals(activeClearPasscode)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "Incorrect official permission passcode. Authorization denied.", "success", false));
            }

            activeClearPasscode = null;
            clearPasscodeExpiry = null;

            service.clearAllData();
            return ResponseEntity.ok(Map.of("message", "All bill data cleared successfully", "success", true));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("message", "Failed to clear data: " + e.getMessage(), "success", false));
        }
    }

    @Autowired
    private com.example.demo.repository.DeletedBillRepository deletedBillRepository;
    @Autowired private com.example.demo.repository.A1Repository a1Repository;
    @Autowired private com.example.demo.repository.A2Repository a2Repository;
    @Autowired private com.example.demo.repository.A3Repository a3Repository;
    @Autowired private com.example.demo.repository.A4Repository a4Repository;
    @Autowired private com.example.demo.repository.AssistantBillRepository assistantBillRepository;
    @Autowired private com.example.demo.repository.ApprovalBillRepository approvalBillRepository;
    @Autowired private com.example.demo.repository.StockOfficerBillRepository stockOfficerBillRepository;
    @Autowired(required = false) private com.example.demo.repository.PaidBillRepository paidBillRepository;

    @RequestMapping(value = "/purge-historical-cutoff", method = {RequestMethod.POST, RequestMethod.DELETE})
    public ResponseEntity<?> purgeHistoricalCutoff() {
        // STRICT DATA PROTECTION: Never auto-purge or delete bill records without explicit passcode authorization.
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Data protection active: automatic historical cutoff purge is disabled to prevent data loss."
        ));
    }

    @PostMapping("/route-to-os")
    public ResponseEntity<?> routeBillsToOS(@RequestBody Map<String, Object> payload) {
        Object regNosObj = payload.get("regNos");
        List<String> regNos = new java.util.ArrayList<>();
        if (regNosObj instanceof List<?>) {
            for (Object item : (List<?>) regNosObj) {
                if (item != null && !item.toString().isBlank()) {
                    regNos.add(item.toString().trim());
                }
            }
        }

        Object idsObj = payload.get("ids");
        List<Long> ids = new java.util.ArrayList<>();
        if (idsObj instanceof List<?>) {
            for (Object item : (List<?>) idsObj) {
                if (item != null && !item.toString().isBlank()) {
                    try {
                        ids.add(Long.valueOf(item.toString().trim()));
                    } catch (Exception ignored) {}
                }
            }
        }

        if (regNos.isEmpty() && ids.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No valid bill register numbers or IDs provided"));
        }

        String routedBy = payload.containsKey("routedBy") && payload.get("routedBy") != null ? payload.get("routedBy").toString() : "Billing Entry";
        String reason = payload.containsKey("reason") && payload.get("reason") != null ? payload.get("reason").toString() : "Routed to Superintendent / JAO Dashboard";

        try {
            int count = service.routeBillsToOS(regNos, ids, routedBy, reason);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "count", count,
                    "message", "Successfully routed " + count + " bill(s) to Superintendent / JAO Dashboard."
            ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to route bills: " + e.getMessage()));
        }
    }

    @PostMapping("/bulk-delete")
    public ResponseEntity<?> bulkDeleteBills(@RequestBody Map<String, Object> payload) {
        Object regNosObj = payload.get("regNos");
        List<String> regNos = new java.util.ArrayList<>();
        if (regNosObj instanceof List<?>) {
            for (Object item : (List<?>) regNosObj) {
                if (item != null && !item.toString().isBlank()) {
                    regNos.add(item.toString().trim());
                }
            }
        }

        Object idsObj = payload.get("ids");
        List<Long> ids = new java.util.ArrayList<>();
        if (idsObj instanceof List<?>) {
            for (Object item : (List<?>) idsObj) {
                if (item != null && !item.toString().isBlank()) {
                    try {
                        ids.add(Long.valueOf(item.toString().trim()));
                    } catch (Exception ignored) {}
                }
            }
        }

        if (regNos.isEmpty() && ids.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No valid bill register numbers or IDs provided"));
        }

        String deletedBy = payload.containsKey("deletedBy") && payload.get("deletedBy") != null ? payload.get("deletedBy").toString() : "Dashboard User";
        String deletedFromStage = payload.containsKey("deletedFromStage") && payload.get("deletedFromStage") != null ? payload.get("deletedFromStage").toString() : "WORKFLOW";
        String deleteReason = payload.containsKey("deleteReason") && payload.get("deleteReason") != null ? payload.get("deleteReason").toString() : "Deleted from dashboard";

        try {
            int deletedCount = service.bulkDeleteBills(regNos, ids, deletedBy, deletedFromStage, deleteReason);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Successfully deleted " + deletedCount + " bill(s) and routed to Superintendent / JAO Dashboard.",
                    "deletedCount", deletedCount
            ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to delete bills: " + e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteBillById(@PathVariable Long id) {
        try {
            service.deleteById(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Bill deleted permanently from Master Table and SQL Database"));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to delete bill: " + e.getMessage()));
        }
    }

    @PostMapping("/resequence")
    public ResponseEntity<?> resequenceAllBills() {
        try {
            service.resequenceAllBills();
            return ResponseEntity.ok(Map.of("success", true, "message", "All bills re-sequenced in order starting from 1 for each year."));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Resequence failed: " + e.getMessage()));
        }
    }
}


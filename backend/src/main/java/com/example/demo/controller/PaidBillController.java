package com.example.demo.controller;

import com.example.demo.entity.PaidBill;
import com.example.demo.repository.PaidBillRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/paid-bills")
public class PaidBillController {

    @Autowired
    private PaidBillRepository paidBillRepository;

    @GetMapping("/next-register-no")
    public ResponseEntity<?> getNextRegisterNo() {
        int currentYear = LocalDate.now().getYear();
        String yearPrefix = String.valueOf(currentYear);
        List<String> regNos = paidBillRepository.findRegisterNosByYear(yearPrefix);
        int maxSeq = 0;
        for (String reg : regNos) {
            try {
                String[] parts = reg.split("-");
                if (parts.length == 2) {
                    int seq = Integer.parseInt(parts[1].trim());
                    if (seq > maxSeq) {
                        maxSeq = seq;
                    }
                }
            } catch (Exception ignored) {}
        }
        int nextSeq = maxSeq + 1;
        String formatted = String.format("%d-%03d", currentYear, nextSeq);
        return ResponseEntity.ok(Map.of("billRegisterNo", formatted, "nextSeq", nextSeq, "year", currentYear));
    }

    @GetMapping("/suggestions")
    public ResponseEntity<?> getSuggestions() {
        List<String> companies = paidBillRepository.findDistinctCompanyNames();
        List<String> subNos = paidBillRepository.findDistinctInvoiceSubNos();
        return ResponseEntity.ok(Map.of(
                "companies", companies != null ? companies : Collections.emptyList(),
                "invoiceSubNos", subNos != null ? subNos : Collections.emptyList()
        ));
    }

    @GetMapping
    public ResponseEntity<?> getAllPaidBills() {
        List<PaidBill> bills = paidBillRepository.findAllByOrderByCreatedAtDesc();
        return ResponseEntity.ok(bills);
    }

    @GetMapping("/search")
    public ResponseEntity<?> searchPaidBills(
            @RequestParam(required = false) String companyName,
            @RequestParam(required = false) String invoiceNo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Double minAmount,
            @RequestParam(required = false) Double maxAmount,
            @RequestParam(required = false) String detailHead,
            @RequestParam(required = false) String subHead,
            @RequestParam(required = false) String referenceDetails
    ) {
        List<PaidBill> bills = paidBillRepository.searchBills(
                companyName != null && !companyName.trim().isEmpty() ? companyName.trim() : null,
                invoiceNo != null && !invoiceNo.trim().isEmpty() ? invoiceNo.trim() : null,
                startDate,
                endDate,
                minAmount,
                maxAmount,
                detailHead != null && !detailHead.trim().isEmpty() ? detailHead.trim() : null,
                subHead != null && !subHead.trim().isEmpty() ? subHead.trim() : null,
                referenceDetails != null && !referenceDetails.trim().isEmpty() ? referenceDetails.trim() : null
        );
        return ResponseEntity.ok(bills);
    }

    @GetMapping("/duplicates")
    public ResponseEntity<?> getDuplicateBills() {
        List<PaidBill> duplicateBills = paidBillRepository.findDuplicateBills();
        return ResponseEntity.ok(duplicateBills);
    }

    @PostMapping(consumes = { MediaType.MULTIPART_FORM_DATA_VALUE })
    public ResponseEntity<?> createPaidBillWithFiles(
            @RequestParam("companyName") String companyName,
            @RequestParam(value = "billRegisterNo", required = false) String billRegisterNo,
            @RequestParam(value = "paidDate", required = false) String paidDateStr,
            @RequestParam(value = "invoiceSubNo", required = false) String invoiceSubNo,
            @RequestParam("invoiceNo") String invoiceNo,
            @RequestParam(value = "invoiceDate", required = false) String invoiceDateStr,
            @RequestParam(value = "amount", required = false) String amountStr,
            @RequestParam(value = "grossAmount", required = false) String grossAmountStr,
            @RequestParam(value = "grossBatchNo", required = false) String grossBatchNo,
            @RequestParam(value = "invoiceAmount", required = false) String invoiceAmountStr,
            @RequestParam(value = "expenditureHead", required = false, defaultValue = "Government Hospital") String expenditureHead,
            @RequestParam(value = "subHead", required = false) String subHead,
            @RequestParam(value = "detailHead", required = false) String detailHead,
            @RequestParam(value = "referenceDetails", required = false) String referenceDetails,
            @RequestParam(value = "bankNeftDetails", required = false) String bankNeftDetails,
            @RequestParam(value = "proceedingFile", required = false) MultipartFile proceedingFile,
            @RequestParam(value = "bankNeftFile", required = false) MultipartFile bankNeftFile
    ) {
        try {
            if (companyName == null || companyName.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Company Name is required"));
            }
            if (invoiceNo == null || invoiceNo.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invoice No is required"));
            }

            // Sanitize invoiceNo: only 0-9 digits allowed
            String sanitizedInvoiceNo = invoiceNo.replaceAll("[^0-9]", "");
            if (sanitizedInvoiceNo.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invoice No must contain only numbers (0-9). Special characters are not allowed."));
            }

            int currentYear = LocalDate.now().getYear();
            String finalRegNo = billRegisterNo;
            if (finalRegNo == null || finalRegNo.trim().isEmpty() || paidBillRepository.findByBillRegisterNo(finalRegNo).isPresent()) {
                List<String> regNos = paidBillRepository.findRegisterNosByYear(String.valueOf(currentYear));
                int maxSeq = 0;
                for (String reg : regNos) {
                    try {
                        String[] parts = reg.split("-");
                        if (parts.length == 2) {
                            int seq = Integer.parseInt(parts[1].trim());
                            if (seq > maxSeq) maxSeq = seq;
                        }
                    } catch (Exception ignored) {}
                }
                finalRegNo = String.format("%d-%03d", currentYear, maxSeq + 1);
            }

            LocalDate parsedPaidDate = LocalDate.now();
            if (paidDateStr != null && !paidDateStr.trim().isEmpty()) {
                try {
                    parsedPaidDate = LocalDate.parse(paidDateStr.trim());
                } catch (Exception ignored) {}
            }

            LocalDate parsedInvoiceDate = LocalDate.now();
            if (invoiceDateStr != null && !invoiceDateStr.trim().isEmpty()) {
                try {
                    parsedInvoiceDate = LocalDate.parse(invoiceDateStr.trim());
                } catch (Exception ignored) {}
            }

            Double parsedAmount = 0.0;
            if (amountStr != null && !amountStr.trim().isEmpty()) {
                try { parsedAmount = Double.parseDouble(amountStr.trim()); } catch (Exception ignored) {}
            }

            Double parsedGrossAmount = parsedAmount;
            if (grossAmountStr != null && !grossAmountStr.trim().isEmpty()) {
                try { parsedGrossAmount = Double.parseDouble(grossAmountStr.trim()); } catch (Exception ignored) {}
            }

            Double parsedInvoiceAmount = parsedAmount;
            if (invoiceAmountStr != null && !invoiceAmountStr.trim().isEmpty()) {
                try { parsedInvoiceAmount = Double.parseDouble(invoiceAmountStr.trim()); } catch (Exception ignored) {}
            }

            if (parsedAmount == 0.0) {
                parsedAmount = parsedInvoiceAmount > 0 ? parsedInvoiceAmount : parsedGrossAmount;
            }

            PaidBill bill = new PaidBill();
            bill.setBillRegisterNo(finalRegNo.trim());
            bill.setPaidDate(parsedPaidDate);
            bill.setCompanyName(companyName.trim());
            bill.setInvoiceSubNo(invoiceSubNo != null ? invoiceSubNo.trim() : "");
            bill.setInvoiceNo(sanitizedInvoiceNo);
            
            String fullInv = (invoiceSubNo != null && !invoiceSubNo.trim().isEmpty()) 
                    ? invoiceSubNo.trim() + "-" + sanitizedInvoiceNo 
                    : sanitizedInvoiceNo;
            bill.setFullInvoiceNo(fullInv);
            
            bill.setInvoiceDate(parsedInvoiceDate);
            bill.setAmount(parsedAmount);
            bill.setGrossAmount(parsedGrossAmount);
            bill.setGrossBatchNo(grossBatchNo != null ? grossBatchNo.trim() : "");
            bill.setInvoiceAmount(parsedInvoiceAmount);
            bill.setExpenditureHead(expenditureHead != null && !expenditureHead.trim().isEmpty() ? expenditureHead.trim() : "Government Hospital");
            bill.setSubHead(subHead != null ? subHead.trim() : "");
            bill.setDetailHead(detailHead != null ? detailHead.trim() : "");
            bill.setReferenceDetails(referenceDetails != null ? referenceDetails.trim() : "");
            bill.setBankNeftDetails(bankNeftDetails != null ? bankNeftDetails.trim() : "");

            if (proceedingFile != null && !proceedingFile.isEmpty()) {
                bill.setProceedingFileName(proceedingFile.getOriginalFilename());
                bill.setProceedingFileType(proceedingFile.getContentType());
                bill.setProceedingData(proceedingFile.getBytes());
            }

            if (bankNeftFile != null && !bankNeftFile.isEmpty()) {
                bill.setBankNeftFileName(bankNeftFile.getOriginalFilename());
                bill.setBankNeftFileType(bankNeftFile.getContentType());
                bill.setBankNeftData(bankNeftFile.getBytes());
            }

            PaidBill saved = paidBillRepository.save(bill);
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "success", true,
                    "message", "Bill saved successfully to Paid Bills Ledger",
                    "data", saved
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "success", false,
                    "message", "Failed to save paid bill: " + e.getMessage()
            ));
        }
    }

    @PostMapping(consumes = { MediaType.APPLICATION_JSON_VALUE })
    public ResponseEntity<?> createPaidBillJson(@RequestBody PaidBill bill) {
        try {
            if (bill.getCompanyName() == null || bill.getCompanyName().trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Company Name is required"));
            }
            if (bill.getInvoiceNo() == null || bill.getInvoiceNo().trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invoice No is required"));
            }

            // Sanitize invoiceNo
            String sanitized = bill.getInvoiceNo().replaceAll("[^0-9]", "");
            if (sanitized.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invoice No must contain only numbers (0-9)"));
            }
            bill.setInvoiceNo(sanitized);

            if (bill.getBillRegisterNo() == null || bill.getBillRegisterNo().trim().isEmpty()) {
                int currentYear = LocalDate.now().getYear();
                List<String> regNos = paidBillRepository.findRegisterNosByYear(String.valueOf(currentYear));
                int maxSeq = 0;
                for (String reg : regNos) {
                    try {
                        String[] parts = reg.split("-");
                        if (parts.length == 2) {
                            int seq = Integer.parseInt(parts[1].trim());
                            if (seq > maxSeq) maxSeq = seq;
                        }
                    } catch (Exception ignored) {}
                }
                bill.setBillRegisterNo(String.format("%d-%03d", currentYear, maxSeq + 1));
            }

            if (bill.getPaidDate() == null) {
                bill.setPaidDate(LocalDate.now());
            }
            if (bill.getInvoiceDate() == null) {
                bill.setInvoiceDate(LocalDate.now());
            }

            String fullInv = (bill.getInvoiceSubNo() != null && !bill.getInvoiceSubNo().trim().isEmpty()) 
                    ? bill.getInvoiceSubNo().trim() + "-" + sanitized 
                    : sanitized;
            bill.setFullInvoiceNo(fullInv);

            PaidBill saved = paidBillRepository.save(bill);
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "success", true,
                    "message", "Bill saved successfully to Paid Bills Ledger",
                    "data", saved
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "success", false,
                    "message", "Failed to save paid bill: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getPaidBillById(@PathVariable Long id) {
        return paidBillRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/proceeding")
    public ResponseEntity<byte[]> getProceedingFile(@PathVariable Long id) {
        Optional<PaidBill> opt = paidBillRepository.findById(id);
        if (opt.isPresent() && opt.get().getProceedingData() != null) {
            PaidBill bill = opt.get();
            MediaType mediaType = MediaType.APPLICATION_PDF;
            if (bill.getProceedingFileType() != null) {
                try {
                    mediaType = MediaType.parseMediaType(bill.getProceedingFileType());
                } catch (Exception ignored) {}
            }
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + bill.getProceedingFileName() + "\"")
                    .contentType(mediaType)
                    .body(bill.getProceedingData());
        }
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/{id}/bank-neft")
    public ResponseEntity<byte[]> getBankNeftFile(@PathVariable Long id) {
        Optional<PaidBill> opt = paidBillRepository.findById(id);
        if (opt.isPresent() && opt.get().getBankNeftData() != null) {
            PaidBill bill = opt.get();
            MediaType mediaType = MediaType.APPLICATION_PDF;
            if (bill.getBankNeftFileType() != null) {
                try {
                    mediaType = MediaType.parseMediaType(bill.getBankNeftFileType());
                } catch (Exception ignored) {}
            }
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + bill.getBankNeftFileName() + "\"")
                    .contentType(mediaType)
                    .body(bill.getBankNeftData());
        }
        return ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deletePaidBill(@PathVariable Long id) {
        if (paidBillRepository.existsById(id)) {
            paidBillRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Bill record deleted successfully"));
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("success", false, "message", "Record not found"));
    }
}

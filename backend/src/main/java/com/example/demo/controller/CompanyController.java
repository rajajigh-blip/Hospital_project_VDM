package com.example.demo.controller;

import com.example.demo.entity.Company;
import com.example.demo.entity.CompanyApprovalRequest;
import com.example.demo.repository.CompanyRepository;
import com.example.demo.repository.CompanyApprovalRequestRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/companies")
public class CompanyController {

    @Autowired
    private CompanyRepository companyRepository;

    @Autowired
    private CompanyApprovalRequestRepository approvalRequestRepository;

    @GetMapping
    public List<Company> getAllCompanies() {
        return companyRepository.findAll();
    }

    private static final java.util.Set<String> GENERIC_WORDS = new java.util.HashSet<>(java.util.Arrays.asList(
        "private", "limited", "pvt", "ltd", "co", "company", "corp", "corporation",
        "agency", "agencies", "enterprise", "enterprises", "and", "or", "the", "of", "in"
    ));

    private static java.util.List<String> getCleanWords(String name) {
        if (name == null) return java.util.Collections.emptyList();
        String clean = name.toLowerCase().replaceAll("[^a-z0-9\\s]", " ").trim();
        String[] tokens = clean.split("\\s+");
        java.util.List<String> list = new java.util.ArrayList<>();
        for (String t : tokens) {
            if (t.length() >= 2 && !GENERIC_WORDS.contains(t)) {
                list.add(t);
            }
        }
        return list;
    }

    private Company findSharedWordsConflict(String newName, List<Company> existingCompanies, Long excludeId) {
        java.util.List<String> newWords = getCleanWords(newName);
        if (newWords.size() < 2) return null;

        for (Company c : existingCompanies) {
            if (excludeId != null && c.getId().equals(excludeId)) continue;
            if (c.getName().trim().equalsIgnoreCase(newName.trim())) {
                return c;
            }
            java.util.List<String> existingWords = getCleanWords(c.getName());
            int sharedCount = 0;
            for (String w : newWords) {
                if (existingWords.contains(w)) {
                    sharedCount++;
                }
            }
            if (sharedCount >= 2) {
                return c;
            }
        }
        return null;
    }

    @PostMapping
    public ResponseEntity<?> saveCompany(@RequestBody Company company) {
        if (company.getName() == null || company.getName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Company name is required"));
        }

        String trimmedName = company.getName().trim();
        Company existing = companyRepository.findByNameIgnoreCase(trimmedName);
        if (existing != null && (company.getId() == null || !existing.getId().equals(company.getId()))) {
            if (company.getAddress() != null) existing.setAddress(company.getAddress().trim().toUpperCase());
            if (company.getGstNumber() != null) existing.setGstNumber(company.getGstNumber().trim().toUpperCase());
            if (company.getPhoneNumber() != null) existing.setPhoneNumber(company.getPhoneNumber().trim());
            if (company.getBankAccountNumber() != null) existing.setBankAccountNumber(company.getBankAccountNumber().trim());
            if (company.getIfscCode() != null) existing.setIfscCode(company.getIfscCode().trim().toUpperCase());
            return ResponseEntity.ok(companyRepository.save(existing));
        }

        company.setName(trimmedName.toUpperCase());
        if (company.getAddress() != null) company.setAddress(company.getAddress().trim().toUpperCase());
        if (company.getGstNumber() != null) company.setGstNumber(company.getGstNumber().trim().toUpperCase());
        if (company.getPhoneNumber() != null) company.setPhoneNumber(company.getPhoneNumber().trim());
        if (company.getBankAccountNumber() != null) company.setBankAccountNumber(company.getBankAccountNumber().trim());
        if (company.getIfscCode() != null) company.setIfscCode(company.getIfscCode().trim().toUpperCase());
        return ResponseEntity.ok(companyRepository.save(company));
    }

    @DeleteMapping("/{id}")
    public void deleteCompany(@PathVariable Long id) {
        companyRepository.deleteById(id);
    }

    // ── Bulk Delete Companies ──────────────────────────────────────────────────
    @PostMapping("/bulk-delete")
    public ResponseEntity<?> bulkDeleteCompanies(@RequestBody List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No IDs provided"));
        }
        companyRepository.deleteAllById(ids);
        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Successfully deleted " + ids.size() + " company(s)",
            "deletedCount", ids.size()
        ));
    }

    // ── Bulk Forward Companies to JAO Approval ────────────────────────────────
    @PostMapping("/bulk-forward-jao")
    public ResponseEntity<?> bulkForwardToJao(@RequestBody Map<String, Object> payload) {
        @SuppressWarnings("unchecked")
        List<Integer> rawIds = (List<Integer>) payload.get("ids");
        String requestedBy = payload.containsKey("requestedBy") ? (String) payload.get("requestedBy") : "Company Master";
        
        if (rawIds == null || rawIds.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No company IDs selected"));
        }

        List<Long> ids = rawIds.stream().map(Number::longValue).toList();
        List<Company> companies = companyRepository.findAllById(ids);
        List<CompanyApprovalRequest> requests = new java.util.ArrayList<>();

        for (Company c : companies) {
            CompanyApprovalRequest req = new CompanyApprovalRequest();
            req.setName(c.getName() != null ? c.getName().trim().toUpperCase() : "");
            req.setAddress(c.getAddress() != null ? c.getAddress().trim().toUpperCase() : "");
            req.setGstNumber(c.getGstNumber() != null ? c.getGstNumber().trim().toUpperCase() : "");
            req.setPhoneNumber(c.getPhoneNumber() != null ? c.getPhoneNumber().trim() : "");
            req.setBankAccountNumber(c.getBankAccountNumber() != null ? c.getBankAccountNumber().trim() : "");
            req.setIfscCode(c.getIfscCode() != null ? c.getIfscCode().trim().toUpperCase() : "");
            req.setRequestedBy(requestedBy);
            req.setRequestDate(LocalDate.now());
            req.setBillReference("Master Forward #" + c.getId());
            req.setStatus("PENDING");
            req.setCreatedAt(LocalDateTime.now());
            requests.add(req);
        }

        if (!requests.isEmpty()) {
            approvalRequestRepository.saveAll(requests);
        }

        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Successfully forwarded " + requests.size() + " company(s) to JAO for approval",
            "forwardedCount", requests.size()
        ));
    }

    // ── Submit Company Approval Request directly from Billing Entry ─────────────
    @PostMapping("/request-approval")
    public ResponseEntity<?> requestCompanyApproval(@RequestBody CompanyApprovalRequest req) {
        if (req.getName() == null || req.getName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Company name is required"));
        }

        req.setName(req.getName().trim().toUpperCase());
        if (req.getAddress() != null) req.setAddress(req.getAddress().trim().toUpperCase());
        if (req.getGstNumber() != null) req.setGstNumber(req.getGstNumber().trim().toUpperCase());
        if (req.getIfscCode() != null) req.setIfscCode(req.getIfscCode().trim().toUpperCase());
        if (req.getRequestDate() == null) req.setRequestDate(LocalDate.now());
        req.setStatus("PENDING");
        req.setCreatedAt(LocalDateTime.now());

        CompanyApprovalRequest saved = approvalRequestRepository.save(req);
        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Company approval request submitted to JAO successfully",
            "request", saved
        ));
    }

    // ── Get Pending Approvals for JAO ──────────────────────────────────────────
    @GetMapping("/approvals/pending")
    public List<CompanyApprovalRequest> getPendingApprovals() {
        return approvalRequestRepository.findByStatusOrderByRequestDateDesc("PENDING");
    }

    // ── Get All Approvals History ─────────────────────────────────────────────
    @GetMapping("/approvals")
    public List<CompanyApprovalRequest> getAllApprovals() {
        return approvalRequestRepository.findAllByOrderByCreatedAtDesc();
    }

    // ── Update / Edit Company Approval Request (Typo Corrections) ─────────────
    @PutMapping("/approvals/{id}")
    public ResponseEntity<?> updateCompanyApprovalRequest(@PathVariable Long id, @RequestBody Map<String, String> body) {
        Optional<CompanyApprovalRequest> opt = approvalRequestRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("success", false, "message", "Approval request not found"));
        }

        CompanyApprovalRequest req = opt.get();
        if (body.containsKey("name") && body.get("name") != null && !body.get("name").trim().isEmpty()) {
            req.setName(body.get("name").trim().toUpperCase());
        }
        if (body.containsKey("address")) req.setAddress(body.get("address") != null ? body.get("address").trim().toUpperCase() : "");
        if (body.containsKey("gstNumber")) req.setGstNumber(body.get("gstNumber") != null ? body.get("gstNumber").trim().toUpperCase() : "");
        if (body.containsKey("phoneNumber")) req.setPhoneNumber(body.get("phoneNumber") != null ? body.get("phoneNumber").trim() : "");
        if (body.containsKey("bankAccountNumber")) req.setBankAccountNumber(body.get("bankAccountNumber") != null ? body.get("bankAccountNumber").trim() : "");
        if (body.containsKey("ifscCode")) req.setIfscCode(body.get("ifscCode") != null ? body.get("ifscCode").trim().toUpperCase() : "");

        CompanyApprovalRequest updated = approvalRequestRepository.save(req);
        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Approval request details updated successfully",
            "request", updated
        ));
    }

    // ── Delete Company Approval Request ────────────────────────────────────────
    @DeleteMapping("/approvals/{id}")
    public ResponseEntity<?> deleteCompanyApprovalRequest(@PathVariable Long id) {
        if (!approvalRequestRepository.existsById(id)) {
            return ResponseEntity.status(404).body(Map.of("success", false, "message", "Approval request not found"));
        }
        approvalRequestRepository.deleteById(id);
        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Approval request deleted successfully"
        ));
    }

    // ── JAO Approves Company Request ───────────────────────────────────────────
    @PostMapping("/approvals/{id}/approve")
    public ResponseEntity<?> approveCompanyRequest(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        Optional<CompanyApprovalRequest> opt = approvalRequestRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("success", false, "message", "Approval request not found"));
        }

        CompanyApprovalRequest req = opt.get();
        if (body != null) {
            if (body.containsKey("name") && body.get("name") != null && !body.get("name").trim().isEmpty()) {
                req.setName(body.get("name").trim().toUpperCase());
            }
            if (body.containsKey("address") && body.get("address") != null) req.setAddress(body.get("address").trim().toUpperCase());
            if (body.containsKey("gstNumber") && body.get("gstNumber") != null) req.setGstNumber(body.get("gstNumber").trim().toUpperCase());
            if (body.containsKey("phoneNumber") && body.get("phoneNumber") != null) req.setPhoneNumber(body.get("phoneNumber").trim());
            if (body.containsKey("bankAccountNumber") && body.get("bankAccountNumber") != null) req.setBankAccountNumber(body.get("bankAccountNumber").trim());
            if (body.containsKey("ifscCode") && body.get("ifscCode") != null) req.setIfscCode(body.get("ifscCode").trim().toUpperCase());
            if (body.containsKey("remarks") && body.get("remarks") != null) req.setReviewRemarks(body.get("remarks"));
            req.setReviewedBy(body.containsKey("reviewedBy") && body.get("reviewedBy") != null ? body.get("reviewedBy") : "JAO");
        } else {
            req.setReviewedBy("JAO");
        }

        req.setStatus("APPROVED");
        req.setReviewedAt(LocalDateTime.now());
        approvalRequestRepository.save(req);

        // Add or update Company Master
        Company existing = companyRepository.findByName(req.getName());
        if (existing == null) {
            Company newComp = new Company(
                req.getName(),
                req.getAddress(),
                req.getGstNumber(),
                req.getPhoneNumber(),
                req.getBankAccountNumber(),
                req.getIfscCode()
            );
            companyRepository.save(newComp);
        } else {
            if (req.getAddress() != null) existing.setAddress(req.getAddress());
            if (req.getGstNumber() != null) existing.setGstNumber(req.getGstNumber());
            if (req.getPhoneNumber() != null) existing.setPhoneNumber(req.getPhoneNumber());
            if (req.getBankAccountNumber() != null) existing.setBankAccountNumber(req.getBankAccountNumber());
            if (req.getIfscCode() != null) existing.setIfscCode(req.getIfscCode());
            companyRepository.save(existing);
        }

        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Company approved and added to Company Master successfully",
            "companyName", req.getName()
        ));
    }

    // ── JAO Rejects Company Request ───────────────────────────────────────────
    @PostMapping("/approvals/{id}/reject")
    public ResponseEntity<?> rejectCompanyRequest(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        Optional<CompanyApprovalRequest> opt = approvalRequestRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("success", false, "message", "Approval request not found"));
        }

        CompanyApprovalRequest req = opt.get();
        req.setStatus("REJECTED");
        req.setReviewedAt(LocalDateTime.now());
        req.setReviewedBy(body != null && body.containsKey("reviewedBy") ? body.get("reviewedBy") : "JAO");
        if (body != null && body.containsKey("remarks")) {
            req.setReviewRemarks(body.get("remarks"));
        }
        approvalRequestRepository.save(req);

        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Company request rejected",
            "companyName", req.getName()
        ));
    }

    // ── Bulk Import Companies from Excel ──────────────────────────────────────
    @PostMapping("/bulk-import")
    public ResponseEntity<?> bulkImportCompanies(@RequestBody List<Map<String, String>> companyList) {
        if (companyList == null || companyList.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Empty company list"));
        }

        List<Company> allExisting = companyRepository.findAll();
        java.util.Set<String> existingNames = new java.util.HashSet<>();
        for (Company c : allExisting) {
            if (c.getName() != null) existingNames.add(c.getName().trim().toUpperCase());
        }

        int importedCount = 0;
        int skippedCount = 0;
        List<String> skippedNames = new java.util.ArrayList<>();
        List<Company> toSave = new java.util.ArrayList<>();

        for (Map<String, String> item : companyList) {
            String name = item.get("name") != null ? item.get("name").trim().toUpperCase() : "";
            if (name.isEmpty()) {
                skippedCount++;
                continue;
            }

            if (existingNames.contains(name)) {
                skippedCount++;
                skippedNames.add(name + " (Already Exists)");
                continue;
            }

            Company conflict = findSharedWordsConflict(name, allExisting, null);
            if (conflict != null) {
                skippedCount++;
                skippedNames.add(name + " (Conflict with: " + conflict.getName() + ")");
                continue;
            }

            Company c = new Company(
                name,
                item.get("address") != null ? item.get("address").trim().toUpperCase() : "",
                item.get("gstNumber") != null ? item.get("gstNumber").trim().toUpperCase() : "",
                item.get("phoneNumber") != null ? item.get("phoneNumber").trim() : "",
                item.get("bankAccountNumber") != null ? item.get("bankAccountNumber").trim() : "",
                item.get("ifscCode") != null ? item.get("ifscCode").trim().toUpperCase() : ""
            );

            toSave.add(c);
            existingNames.add(name);
            allExisting.add(c);
            importedCount++;
        }

        if (!toSave.isEmpty()) {
            companyRepository.saveAll(toSave);
        }

        return ResponseEntity.ok(Map.of(
            "success", true,
            "importedCount", importedCount,
            "skippedCount", skippedCount,
            "skippedNames", skippedNames,
            "message", String.format("Successfully imported %d company(s). %d skipped.", importedCount, skippedCount)
        ));
    }
}

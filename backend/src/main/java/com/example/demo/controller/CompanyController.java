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

    public static class DuplicateCheckResult {
        public int score = 0;
        public String level = "NONE"; // STRONG (95-100), HIGH (85-94), POSSIBLE (70-84), NONE (<70)
        public String matchedCompanyName = null;
        public String reason = "No Duplicate Indication";

        public DuplicateCheckResult() {}
        public DuplicateCheckResult(int score, String level, String matchedCompanyName, String reason) {
            this.score = score;
            this.level = level;
            this.matchedCompanyName = matchedCompanyName;
            this.reason = reason;
        }
    }

    private static final java.util.List<String> LEGAL_SUFFIXES = java.util.List.of(
        "PRIVATE LIMITED", "PVT LTD", "PVT. LTD", "PVT.LTD", "PVT", "LIMITED", "LTD", "LTD.",
        "CO-OP SOCIETY LTD", "CO-OP SOCIETY", "CO OP SOCIETY", "CO-OPERATIVE SOCIETY LTD", "COOPERATIVE SOCIETY LTD",
        "COMPANY", "CORP", "CORPORATION", "ENTERPRISE", "ENTERPRISES", "AGENCY", "AGENCIES", "LLP", "CO"
    );

    private static final java.util.List<String> LOCATION_WORDS = java.util.List.of(
        "CHENNAI", "VRIDHACHALAM", "VIRUDHACHALAM", "NEYVELI", "CUDDALORE", "SALEM",
        "PONDICHERRY", "PUDUCHERRY", "TRICHY", "TIRUCHIRAPPALLI", "COIMBATORE", "ELAMANGALAM"
    );

    private static String normalizeNameCore(String name) {
        if (name == null) return "";
        String str = name.toUpperCase().trim();
        str = str.replace("&", " AND ");
        for (String loc : LOCATION_WORDS) {
            str = str.replaceAll("(?i)\\b" + loc + "\\b", " ");
        }
        for (String suf : LEGAL_SUFFIXES) {
            str = str.replaceAll("(?i)\\b" + java.util.regex.Pattern.quote(suf) + "\\b", " ");
        }
        return str.replaceAll("[.,\\-\\/()\\[\\]{}'\"`:#]", " ").replaceAll("\\s+", "");
    }

    private static java.util.List<String> getNameTokens(String name) {
        if (name == null) return java.util.Collections.emptyList();
        String str = name.toUpperCase().trim().replace("&", " AND ");
        for (String loc : LOCATION_WORDS) {
            str = str.replaceAll("(?i)\\b" + loc + "\\b", " ");
        }
        for (String suf : LEGAL_SUFFIXES) {
            str = str.replaceAll("(?i)\\b" + java.util.regex.Pattern.quote(suf) + "\\b", " ");
        }
        String[] parts = str.replaceAll("[.,\\-\\/()\\[\\]{}'\"`:#]", " ").trim().split("\\s+");
        java.util.List<String> tokens = new java.util.ArrayList<>();
        for (String p : parts) {
            if (p.length() >= 2 && !GENERIC_WORDS.contains(p.toLowerCase())) {
                tokens.add(p);
            }
        }
        return tokens;
    }

    private static int computeLevenshtein(String a, String b) {
        int m = a.length(), n = b.length();
        int[][] dp = new int[m + 1][n + 1];
        for (int i = 0; i <= m; i++) dp[i][0] = i;
        for (int j = 0; j <= n; j++) dp[0][j] = j;
        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                if (a.charAt(i - 1) == b.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1];
                else dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));
            }
        }
        return dp[m][n];
    }

    public DuplicateCheckResult checkCompanyDuplicate(String newName, List<Company> existingCompanies, Long excludeId) {
        if (newName == null || newName.isBlank()) return new DuplicateCheckResult();
        String trimmedNew = newName.trim();
        String coreNew = normalizeNameCore(trimmedNew);
        java.util.List<String> tokensNew = getNameTokens(trimmedNew);

        DuplicateCheckResult best = new DuplicateCheckResult();

        for (Company c : existingCompanies) {
            if (c == null || (excludeId != null && c.getId() != null && c.getId().equals(excludeId)) || c.getName() == null) continue;
            String existingName = c.getName().trim();

            // 1. Exact Name match (100%)
            if (trimmedNew.equalsIgnoreCase(existingName)) {
                return new DuplicateCheckResult(100, "STRONG", existingName, "Exact Match (100%)");
            }

            // 2. Core Match without spaces/punct/suffix/location (98%)
            String coreExisting = normalizeNameCore(existingName);
            if (!coreNew.isEmpty() && coreNew.equalsIgnoreCase(coreExisting)) {
                return new DuplicateCheckResult(98, "STRONG", existingName, "Exact Core Match after normalization (98%)");
            }

            // 3. Acronym Match (e.g. NLC vs N.L.C or TNCSC vs TAMIL NADU CIVIL SUPPLIES)
            java.util.List<String> tokensExisting = getNameTokens(existingName);
            String acrNew = tokensNew.stream().map(w -> String.valueOf(w.charAt(0))).collect(java.util.stream.Collectors.joining());
            String acrExisting = tokensExisting.stream().map(w -> String.valueOf(w.charAt(0))).collect(java.util.stream.Collectors.joining());

            if ((tokensNew.size() == 1 && tokensNew.get(0).equalsIgnoreCase(acrExisting) && tokensExisting.size() >= 2) ||
                (tokensExisting.size() == 1 && tokensExisting.get(0).equalsIgnoreCase(acrNew) && tokensNew.size() >= 2)) {
                int score = 90;
                if (score > best.score) {
                    best = new DuplicateCheckResult(score, "HIGH", existingName, "Abbreviation / Acronym Match (90%)");
                }
                continue;
            }

            // 4. Token Jaccard + Levenshtein
            java.util.Set<String> setA = new java.util.HashSet<>(tokensNew);
            java.util.Set<String> setB = new java.util.HashSet<>(tokensExisting);
            java.util.Set<String> union = new java.util.HashSet<>(setA);
            union.addAll(setB);
            int intersectCount = 0;
            for (String s : setA) if (setB.contains(s)) intersectCount++;
            double jaccard = union.isEmpty() ? 0 : ((double) intersectCount / union.size());

            int maxLen = Math.max(coreNew.length(), coreExisting.length());
            int levDist = computeLevenshtein(coreNew, coreExisting);
            double levScore = maxLen > 0 ? ((double) (maxLen - levDist) / maxLen) : 0;

            int combined = (int) Math.round((jaccard * 0.45 + levScore * 0.55) * 100);
            if (combined > best.score) {
                String level = "NONE";
                if (combined >= 95) level = "STRONG";
                else if (combined >= 85) level = "HIGH";
                else if (combined >= 70) level = "POSSIBLE";

                best = new DuplicateCheckResult(combined, level, existingName, level + " Duplicate Candidate (" + combined + "% match)");
            }
        }

        return best;
    }

    @PostMapping("/check-duplicate")
    public ResponseEntity<?> checkDuplicateEndpoint(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        List<Company> all = companyRepository.findAll();
        DuplicateCheckResult res = checkCompanyDuplicate(name, all, null);
        return ResponseEntity.ok(Map.of(
            "score", res.score,
            "level", res.level,
            "matchedCompany", res.matchedCompanyName != null ? res.matchedCompanyName : "",
            "reason", res.reason,
            "isDuplicateCandidate", res.score >= 70
        ));
    }

    @PostMapping
    public ResponseEntity<?> saveCompany(@RequestBody Company company) {
        if (company.getName() == null || company.getName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Company name is required"));
        }

        String trimmedName = company.getName().trim().toUpperCase();
        List<Company> allCompanies = companyRepository.findAll();

        // If editing an existing company (id is present)
        if (company.getId() != null) {
            Optional<Company> opt = companyRepository.findById(company.getId());
            if (opt.isPresent()) {
                Company existing = opt.get();
                existing.setName(trimmedName);
                if (company.getAddress() != null) existing.setAddress(company.getAddress().trim().toUpperCase());
                if (company.getGstNumber() != null) existing.setGstNumber(company.getGstNumber().trim().toUpperCase());
                if (company.getPhoneNumber() != null) existing.setPhoneNumber(company.getPhoneNumber().trim());
                if (company.getBankAccountNumber() != null) existing.setBankAccountNumber(company.getBankAccountNumber().trim());
                if (company.getIfscCode() != null) existing.setIfscCode(company.getIfscCode().trim().toUpperCase());
                return ResponseEntity.ok(Map.of("success", true, "message", "Company updated successfully!", "company", companyRepository.save(existing)));
            }
        }

        // Check for duplicate candidate across all existing companies
        DuplicateCheckResult dup = checkCompanyDuplicate(trimmedName, allCompanies, company.getId());

        // Rule: 70%+ -> Forward to JAO for Verification with clear indication
        if (dup.score >= 70) {
            CompanyApprovalRequest req = new CompanyApprovalRequest();
            req.setName(trimmedName);
            req.setAddress(company.getAddress() != null ? company.getAddress().trim().toUpperCase() : "");
            req.setGstNumber(company.getGstNumber() != null ? company.getGstNumber().trim().toUpperCase() : "");
            req.setPhoneNumber(company.getPhoneNumber() != null ? company.getPhoneNumber().trim() : "");
            req.setBankAccountNumber(company.getBankAccountNumber() != null ? company.getBankAccountNumber().trim() : "");
            req.setIfscCode(company.getIfscCode() != null ? company.getIfscCode().trim().toUpperCase() : "");
            req.setRequestedBy("Billing Entry / Master");
            req.setRequestDate(LocalDate.now());
            req.setStatus("PENDING");
            req.setDuplicateCandidate(dup.matchedCompanyName);
            req.setMatchPercentage(dup.score);
            req.setDuplicateLevel(dup.level);
            req.setReviewRemarks(String.format("Duplicate Candidate (%d%% match with '%s') - JAO Verification Required", dup.score, dup.matchedCompanyName));
            req.setCreatedAt(LocalDateTime.now());

            CompanyApprovalRequest savedReq = approvalRequestRepository.save(req);

            return ResponseEntity.ok(Map.of(
                "success", true,
                "routedToJao", true,
                "score", dup.score,
                "level", dup.level,
                "matchedCompany", dup.matchedCompanyName,
                "message", String.format("🔴 Duplicate Candidate Detected (%d%% match with '%s')! Forwarded to JAO for verification.", dup.score, dup.matchedCompanyName),
                "approvalRequest", savedReq
            ));
        }

        // Rule: < 70% -> Directly add to Company Master!
        company.setName(trimmedName);
        if (company.getAddress() != null) company.setAddress(company.getAddress().trim().toUpperCase());
        if (company.getGstNumber() != null) company.setGstNumber(company.getGstNumber().trim().toUpperCase());
        if (company.getPhoneNumber() != null) company.setPhoneNumber(company.getPhoneNumber().trim());
        if (company.getBankAccountNumber() != null) company.setBankAccountNumber(company.getBankAccountNumber().trim());
        if (company.getIfscCode() != null) company.setIfscCode(company.getIfscCode().trim().toUpperCase());

        Company savedCompany = companyRepository.save(company);
        return ResponseEntity.ok(Map.of(
            "success", true,
            "routedToJao", false,
            "message", "Company added directly to Master!",
            "company", savedCompany
        ));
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

            DuplicateCheckResult dup = checkCompanyDuplicate(name, allExisting, null);
            if (dup.score >= 95) {
                skippedCount++;
                skippedNames.add(name + " (Duplicate of: " + dup.matchedCompanyName + " [" + dup.score + "%])");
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

    // ── Seed Canonical Deduplicated Companies into Master ───────────────────────
    @PostMapping("/seed-canonical")
    public ResponseEntity<?> seedCanonicalCompanies(@RequestBody(required = false) List<Map<String, String>> customList) {
        if (customList == null || customList.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No company list provided to seed"));
        }

        List<Company> allExisting = companyRepository.findAll();
        java.util.Set<String> existingNormalized = new java.util.HashSet<>();
        for (Company c : allExisting) {
            if (c.getName() != null) {
                existingNormalized.add(normalizeNameCore(c.getName()));
            }
        }

        int addedCount = 0;
        int skippedCount = 0;
        List<Company> toSave = new java.util.ArrayList<>();

        for (Map<String, String> item : customList) {
            String name = item.get("name") != null ? item.get("name").trim().toUpperCase() : "";
            if (name.isEmpty()) continue;

            String core = normalizeNameCore(name);
            if (existingNormalized.contains(core)) {
                skippedCount++;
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
            existingNormalized.add(core);
            addedCount++;
        }

        if (!toSave.isEmpty()) {
            companyRepository.saveAll(toSave);
        }

        return ResponseEntity.ok(Map.of(
            "success", true,
            "addedCount", addedCount,
            "skippedCount", skippedCount,
            "totalApprovedInMaster", companyRepository.count(),
            "message", String.format("Successfully seeded %d canonical companies into Master (%d skipped as existing). Total in Master: %d", addedCount, skippedCount, companyRepository.count())
        ));
    }
}

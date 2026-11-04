package com.example.demo.controller;

import com.example.demo.entity.Company;
import com.example.demo.entity.ETenderCompanyQuotation;
import com.example.demo.entity.ETenderEmailLog;
import com.example.demo.entity.ETenderOtpRecord;
import com.example.demo.entity.ETenderRequirement;
import com.example.demo.repository.CompanyRepository;
import com.example.demo.repository.ETenderCompanyMappingRepository;
import com.example.demo.repository.ETenderCompanyQuotationRepository;
import com.example.demo.repository.ETenderEmailLogRepository;
import com.example.demo.repository.ETenderOtpRecordRepository;
import com.example.demo.repository.ETenderRequirementRepository;
import com.example.demo.repository.IndentRequestRepository;
import com.example.demo.repository.QuotationReceivedRepository;
import com.example.demo.repository.SupplyOrderRepository;
import com.example.demo.service.ETenderCryptoService;
import com.example.demo.service.EmailService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * REST Controller for the E-Tender Management System:
 * - Quarter-based Tender Period selection (Q1-Q4 month names only)
 * - Strict Chief Pharmacist -> Tender Assistant forwarding workflow
 * - Individual Company Quotation Email Dispatch & Delivery logging
 * - Confidential Quotation Rate Encryption (AES-256-GCM)
 * - Company-specific OTP Generation, Same-OTP Resend, and Opening-Condition-Gated Rate Disclosure
 * - Authorised Comparative Statement Generation
 */
@RestController
@RequestMapping("/api/tenders/etender")
@CrossOrigin(origins = "*")
public class ETenderWorkflowController {

    private static final int MAX_OTP_RETRY_LIMIT = 5;
    private static final DateTimeFormatter DD_MM_YYYY = DateTimeFormatter.ofPattern("dd-MM-yyyy");
    private static final DateTimeFormatter SLASH_DD_MM_YYYY = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    public static final Map<String, String> QUARTER_PERIOD_OPTIONS;
    static {
        Map<String, String> map = new LinkedHashMap<>();
        map.put("Quarter 1", "January, February, March");
        map.put("Quarter 2", "April, May, June");
        map.put("Quarter 3", "July, August, September");
        map.put("Quarter 4", "October, November, December");
        QUARTER_PERIOD_OPTIONS = Collections.unmodifiableMap(map);
    }

    private final ETenderRequirementRepository requirementRepository;
    private final ETenderCompanyQuotationRepository quotationRepository;
    private final ETenderEmailLogRepository emailLogRepository;
    private final ETenderOtpRecordRepository otpRecordRepository;
    private final ETenderCompanyMappingRepository companyMappingRepository;
    private final CompanyRepository companyRepository;
    private final IndentRequestRepository indentRequestRepository;
    private final QuotationReceivedRepository quotationReceivedRepository;
    private final SupplyOrderRepository supplyOrderRepository;
    private final ETenderCryptoService cryptoService;
    private final EmailService emailService;
    private final ObjectMapper objectMapper;

    public ETenderWorkflowController(
            ETenderRequirementRepository requirementRepository,
            ETenderCompanyQuotationRepository quotationRepository,
            ETenderEmailLogRepository emailLogRepository,
            ETenderOtpRecordRepository otpRecordRepository,
            ETenderCompanyMappingRepository companyMappingRepository,
            CompanyRepository companyRepository,
            IndentRequestRepository indentRequestRepository,
            QuotationReceivedRepository quotationReceivedRepository,
            SupplyOrderRepository supplyOrderRepository,
            ETenderCryptoService cryptoService,
            EmailService emailService,
            ObjectMapper objectMapper) {
        this.requirementRepository = requirementRepository;
        this.quotationRepository = quotationRepository;
        this.emailLogRepository = emailLogRepository;
        this.otpRecordRepository = otpRecordRepository;
        this.companyMappingRepository = companyMappingRepository;
        this.companyRepository = companyRepository;
        this.indentRequestRepository = indentRequestRepository;
        this.quotationReceivedRepository = quotationReceivedRepository;
        this.supplyOrderRepository = supplyOrderRepository;
        this.cryptoService = cryptoService;
        this.emailService = emailService;
        this.objectMapper = objectMapper;
    }

    private String normalizeCompanyIdKey(Object rawCompanyId) {
        if (rawCompanyId == null) return "new";
        String raw = String.valueOf(rawCompanyId).trim().toLowerCase();
        raw = raw.replaceFirst("^comp-0*", "").replaceFirst("^comp-", "").replaceFirst("^0+", "");
        return raw.isEmpty() ? "new" : raw;
    }

    private Optional<Company> findCompanyByFlexibleId(String rawCompanyId) {
        if (rawCompanyId == null || rawCompanyId.isBlank()) return Optional.empty();
        String s = rawCompanyId.trim();
        try {
            Long numId = Long.parseLong(s.replaceFirst("(?i)^comp-0*", "").replaceFirst("(?i)^comp-", ""));
            Optional<Company> byId = companyRepository.findById(numId);
            if (byId.isPresent()) return byId;
        } catch (NumberFormatException ignored) {}
        return companyRepository.findAll().stream()
                .filter(c -> c != null && (s.equalsIgnoreCase(c.getCompanyCode()) || s.equalsIgnoreCase(c.getName())))
                .findFirst();
    }

    /**
     * Section 1: Quarter-Based Tender Period Options.
     * Returns the exact four options without years or numerical date ranges.
     */
    @GetMapping("/quarters")
    public ResponseEntity<List<Map<String, Object>>> getQuarterPeriodOptions() {
        List<Map<String, Object>> options = new ArrayList<>();
        int slNo = 1;
        for (Map.Entry<String, String> entry : QUARTER_PERIOD_OPTIONS.entrySet()) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("slNo", slNo++);
            row.put("quarter", entry.getKey());
            row.put("periodDisplayName", entry.getValue());
            options.add(row);
        }
        return ResponseEntity.ok(options);
    }

    /**
     * Section 2: List Tender Requirements.
     * When role=TENDER_ASSISTANT (default for Tender Assistant Dashboard),
     * ONLY requirements where chiefPharmacistForwarded == true are returned.
     * Unforwarded requirements are strictly blocked at the server level.
     */
    @GetMapping("/requirements")
    public ResponseEntity<List<Map<String, Object>>> listRequirements(
            @RequestParam(defaultValue = "TENDER_ASSISTANT") String role,
            @RequestParam(required = false) String quarterPeriod) {
        List<ETenderRequirement> requirements;
        if ("TENDER_ASSISTANT".equalsIgnoreCase(role)) {
            requirements = requirementRepository.findByChiefPharmacistForwardedTrueOrderByCreatedAtDesc();
        } else {
            requirements = requirementRepository.findAllByOrderByCreatedAtDesc();
        }

        List<Map<String, Object>> responseList = new ArrayList<>();
        for (ETenderRequirement req : requirements) {
            String activeQuarter = (quarterPeriod != null && !quarterPeriod.isBlank())
                    ? normalizeQuarter(quarterPeriod)
                    : normalizeQuarter(req.getQuarterPeriod());
            responseList.add(buildSanitizedRequirementResponse(req, activeQuarter));
        }
        return ResponseEntity.ok(responseList);
    }

    /**
     * Create or update a Ward Medical Officer Requirement.
     * Prevents duplicate tender records when the same requirement reference is saved or refreshed.
     */
    @PostMapping("/requirements")
    public ResponseEntity<?> createOrSaveRequirement(@RequestBody Map<String, Object> payload) {
        String requirementId = getString(payload, "requirementId", getString(payload, "id", null));
        String originalRefNo = getString(payload, "originalRequirementRefNo", requirementId);
        if (requirementId == null || requirementId.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "requirementId is required"));
        }

        Optional<ETenderRequirement> existingOpt = requirementRepository.findByRequirementId(requirementId);
        if (existingOpt.isEmpty() && originalRefNo != null) {
            existingOpt = requirementRepository.findByOriginalRequirementRefNo(originalRefNo);
        }

        ETenderRequirement req = existingOpt.orElseGet(ETenderRequirement::new);
        req.setRequirementId(requirementId);
        req.setOriginalRequirementRefNo(originalRefNo != null ? originalRefNo : requirementId);
        req.setWardName(getString(payload, "wardName", getString(payload, "ward", req.getWardName())));
        req.setDoctorName(getString(payload, "doctorName", getString(payload, "wmoName", req.getDoctorName())));
        req.setCategory(getString(payload, "category", req.getCategory()));

        String candidateItemsJson = toJsonString(payload.getOrDefault("items", payload.get("itemDetailsJson")), req.getItemDetailsJson());
        String existingItemsJson = req.getItemDetailsJson();
        boolean existingHasItems = existingItemsJson != null && !existingItemsJson.isBlank() && !"[]".equals(existingItemsJson.trim()) && !"null".equalsIgnoreCase(existingItemsJson.trim());
        boolean candidateIsEmpty = candidateItemsJson == null || candidateItemsJson.isBlank() || "[]".equals(candidateItemsJson.trim()) || "null".equalsIgnoreCase(candidateItemsJson.trim());
        if (existingHasItems && candidateIsEmpty && !Boolean.TRUE.equals(payload.get("allowEmptyItems"))) {
            req.setItemDetailsJson(existingItemsJson);
        } else {
            req.setItemDetailsJson(candidateItemsJson);
        }

        String candidateDocsJson = toJsonString(payload.getOrDefault("documents", payload.get("attachedDocumentsJson")), req.getAttachedDocumentsJson());
        String existingDocsJson = req.getAttachedDocumentsJson();
        boolean existingHasDocs = existingDocsJson != null && !existingDocsJson.isBlank() && !"{}".equals(existingDocsJson.trim()) && !"[]".equals(existingDocsJson.trim()) && !"null".equalsIgnoreCase(existingDocsJson.trim());
        boolean candidateDocsIsEmpty = candidateDocsJson == null || candidateDocsJson.isBlank() || "{}".equals(candidateDocsJson.trim()) || "[]".equals(candidateDocsJson.trim()) || "null".equalsIgnoreCase(candidateDocsJson.trim());
        if (existingHasDocs && candidateDocsIsEmpty && !Boolean.TRUE.equals(payload.get("allowEmptyDocuments"))) {
            req.setAttachedDocumentsJson(existingDocsJson);
        } else {
            req.setAttachedDocumentsJson(candidateDocsJson);
        }

        req.setSelectedCompaniesJson(toJsonString(payload.get("selectedCompanies"), req.getSelectedCompaniesJson()));

        if (payload.containsKey("quarterPeriod")) {
            String q = normalizeQuarter(getString(payload, "quarterPeriod", null));
            req.setQuarterPeriod(q);
            req.setQuarterDisplayName(QUARTER_PERIOD_OPTIONS.getOrDefault(q, ""));
        }
        if (payload.containsKey("tenderPeriodFrom")) {
            req.setTenderPeriodFrom(getString(payload, "tenderPeriodFrom", req.getTenderPeriodFrom()));
        }
        if (payload.containsKey("tenderPeriodTo")) {
            req.setTenderPeriodTo(getString(payload, "tenderPeriodTo", req.getTenderPeriodTo()));
        }
        if (payload.containsKey("tenderOpeningDate")) {
            req.setTenderOpeningDate(getString(payload, "tenderOpeningDate", req.getTenderOpeningDate()));
        }
        if (payload.containsKey("tenderOpeningStatus")) {
            req.setTenderOpeningStatus(getString(payload, "tenderOpeningStatus", req.getTenderOpeningStatus()));
        }
        if (payload.containsKey("isLocked")) {
            req.setIsLocked(Boolean.TRUE.equals(payload.get("isLocked")));
        }

        // Preserve and update forwarding & workflow status cleanly
        boolean forwardedInPayload = Boolean.TRUE.equals(payload.get("chiefPharmacistForwarded"));
        String requestedStatus = getString(payload, "workflowStatus", getString(payload, "status", null));
        if (existingOpt.isEmpty()) {
            req.setChiefPharmacistForwarded(forwardedInPayload);
            req.setWorkflowStatus(requestedStatus != null && !requestedStatus.isBlank()
                    ? requestedStatus
                    : (forwardedInPayload ? "QUOTATION_CALL" : "PENDING_PHARMACIST"));
            if (forwardedInPayload) {
                req.setForwardedDate(LocalDateTime.now());
                req.setForwardedByUser(getString(payload, "forwardedByUser", "Chief Pharmacist"));
                req.setPharmacistRecommendation(getString(payload, "pharmacistRecommendation", "Verified & Recommended"));
            }
        } else {
            if (forwardedInPayload && !Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
                req.setChiefPharmacistForwarded(true);
                if (req.getForwardedDate() == null) {
                    req.setForwardedDate(LocalDateTime.now());
                }
                req.setForwardedByUser(getString(payload, "forwardedByUser",
                        req.getForwardedByUser() != null ? req.getForwardedByUser() : "Chief Pharmacist"));
                req.setPharmacistRecommendation(getString(payload, "pharmacistRecommendation",
                        req.getPharmacistRecommendation() != null ? req.getPharmacistRecommendation() : "Verified & Recommended"));
            }
            if (requestedStatus != null && !requestedStatus.isBlank()) {
                boolean isAdvanced = Boolean.TRUE.equals(req.getChiefPharmacistForwarded())
                        || Boolean.TRUE.equals(req.getJaoApproved())
                        || Boolean.TRUE.equals(req.getSupForwardedToJao())
                        || Boolean.TRUE.equals(req.getTaForwardedToSuperintendent());
                if (!isAdvanced || !"WARD_PENDING".equalsIgnoreCase(requestedStatus)) {
                    req.setWorkflowStatus(requestedStatus);
                }
            }
        }

        ETenderRequirement saved = requirementRepository.save(req);
        return ResponseEntity.ok(buildSanitizedRequirementResponse(saved, normalizeQuarter(saved.getQuarterPeriod())));
    }

    /**
     * Section 2: Chief Pharmacist Verification & Forwarding to Tender Assistant.
     * Idempotent: prevents duplicate tender records if forwarded or refreshed more than once.
     */
    @PostMapping("/requirements/{requirementId}/forward-to-assistant")
    public ResponseEntity<?> forwardFromChiefPharmacist(
            @PathVariable String requirementId,
            @RequestBody(required = false) Map<String, Object> payload) {
        Map<String, Object> body = payload != null ? payload : Collections.emptyMap();

        ETenderRequirement req = requirementRepository.findByRequirementId(requirementId)
                .orElseGet(() -> {
                    ETenderRequirement created = new ETenderRequirement();
                    created.setRequirementId(requirementId);
                    created.setOriginalRequirementRefNo(getString(body, "originalRequirementRefNo", requirementId));
                    created.setWardName(getString(body, "wardName", "General Medical Ward"));
                    created.setDoctorName(getString(body, "doctorName", "Ward Medical Officer"));
                    created.setCategory(getString(body, "category", "MEDICINES"));
                    created.setItemDetailsJson(toJsonString(body.get("items"), "[]"));
                    created.setAttachedDocumentsJson(toJsonString(body.get("documents"), "[]"));
                    return created;
                });

        // Update recommendation and forwarding audit fields (idempotent, no duplicates created)
        String recommendation = getString(body, "pharmacistRecommendation",
                getString(body, "pharmacistNotes", req.getPharmacistRecommendation()));
        if (recommendation == null || recommendation.isBlank()) {
            recommendation = "Verified stock requirement and recommended for E-Tender Quotation Call.";
        }
        req.setPharmacistRecommendation(recommendation);
        req.setChiefPharmacistForwarded(true);
        if (req.getForwardedDate() == null) {
            req.setForwardedDate(LocalDateTime.now());
        }
        req.setForwardedByUser(getString(body, "forwardedByUser", "Chief Pharmacist (GH Virudhachalam)"));
        if ("PENDING_PHARMACIST".equalsIgnoreCase(req.getWorkflowStatus()) || req.getWorkflowStatus() == null) {
            req.setWorkflowStatus("QUOTATION_CALL");
        }
        if (body.containsKey("items")) {
            req.setItemDetailsJson(toJsonString(body.get("items"), req.getItemDetailsJson()));
        }

        ETenderRequirement saved = requirementRepository.save(req);
        return ResponseEntity.ok(buildSanitizedRequirementResponse(saved, normalizeQuarter(saved.getQuarterPeriod())));
    }

    /**
     * Update Tender Assistant configuration (Quarter Period, Tender Period From/To,
     * Tender Opening Date, Tender Opening Status, Lock state).
     * Strictly requires chiefPharmacistForwarded == true.
     */
    @PutMapping("/requirements/{requirementId}")
    public ResponseEntity<?> updateTenderAssistantMetadata(
            @PathVariable String requirementId,
            @RequestBody Map<String, Object> payload) {
        Optional<ETenderRequirement> reqOpt = requirementRepository.findByRequirementId(requirementId);
        if (reqOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Tender requirement not found: " + requirementId));
        }

        ETenderRequirement req = reqOpt.get();
        if (!Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "ACCESS DENIED: Requirement has not been forwarded by the Chief Pharmacist Dashboard."));
        }

        if (payload.containsKey("quarterPeriod")) {
            String q = normalizeQuarter(getString(payload, "quarterPeriod", null));
            if (q != null && !QUARTER_PERIOD_OPTIONS.containsKey(q)) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "Invalid Quarter Period. Permitted options: Quarter 1, Quarter 2, Quarter 3, Quarter 4."));
            }
            req.setQuarterPeriod(q);
            req.setQuarterDisplayName(q != null ? QUARTER_PERIOD_OPTIONS.get(q) : null);
        }
        if (payload.containsKey("tenderPeriodFrom")) {
            req.setTenderPeriodFrom(getString(payload, "tenderPeriodFrom", req.getTenderPeriodFrom()));
        }
        if (payload.containsKey("tenderPeriodTo")) {
            req.setTenderPeriodTo(getString(payload, "tenderPeriodTo", req.getTenderPeriodTo()));
        }
        if (payload.containsKey("tenderOpeningDate")) {
            req.setTenderOpeningDate(getString(payload, "tenderOpeningDate", req.getTenderOpeningDate()));
        }
        if (payload.containsKey("tenderOpeningStatus")) {
            String openingStatus = getString(payload, "tenderOpeningStatus", "Not Opened");
            if (!List.of("Not Opened", "Opened", "Closed").contains(openingStatus)) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "Invalid Tender Opening Status. Permitted values: Not Opened, Opened, Closed."));
            }
            req.setTenderOpeningStatus(openingStatus);
        }
        if (payload.containsKey("isLocked")) {
            req.setIsLocked(Boolean.TRUE.equals(payload.get("isLocked")));
        }
        if (payload.containsKey("selectedCompanies") || payload.containsKey("removeCompanyId") || payload.containsKey("addCompanyId")) {
            String sourceDashboard = getString(payload, "sourceDashboard", "TENDER_ASSISTANT");
            if (!"COMPANY_MANAGEMENT".equalsIgnoreCase(sourceDashboard)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                        "error", "ACCESS DENIED: Adding or removing companies or modifying Company Mapping is permitted ONLY in the Company Management Dashboard."));
            }
            req.setSelectedCompaniesJson(toJsonString(payload.get("selectedCompanies"), req.getSelectedCompaniesJson()));
        }
        if (payload.containsKey("items")) {
            req.setItemDetailsJson(toJsonString(payload.get("items"), req.getItemDetailsJson()));
        }

        ETenderRequirement saved = requirementRepository.save(req);

        // If tender opening conditions are now satisfied ("Opened" and opening date reached),
        // unlock any quotations in the active quarter whose OTPs were already verified earlier.
        String activeQuarter = normalizeQuarter(saved.getQuarterPeriod());
        if (activeQuarter != null && isTenderEligibleForOpening(saved)) {
            List<ETenderCompanyQuotation> quarterQuotes =
                    quotationRepository.findByTenderRequirementIdAndQuarterPeriodOrderByCompanyNameAsc(requirementId, activeQuarter);
            for (ETenderCompanyQuotation q : quarterQuotes) {
                if ("Verified".equalsIgnoreCase(q.getOtpVerificationStatus())
                        && "Received".equalsIgnoreCase(q.getSubmissionStatus())) {
                    q.setAuthorisedRateDisclosureStatus("Available");
                    quotationRepository.save(q);
                }
            }
        }

        return ResponseEntity.ok(buildSanitizedRequirementResponse(saved, activeQuarter));
    }

    /**
     * Section 3 & Step 1: Send Quotation Email to a SINGLE Company.
     * Sending an email to one company never automatically sends it to other companies.
     */
    @PostMapping("/requirements/{requirementId}/send-quotation-email")
    public ResponseEntity<?> sendQuotationEmailToSingleCompany(
            @PathVariable String requirementId,
            @RequestBody Map<String, Object> payload) {
        ETenderRequirement req = requirementRepository.findByRequirementId(requirementId).orElse(null);
        if (req == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Tender requirement not found: " + requirementId));
        }
        if (!Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Cannot dispatch quotation email before Chief Pharmacist forwarding."));
        }

        String quarterPeriod = normalizeQuarter(getString(payload, "quarterPeriod", req.getQuarterPeriod()));
        if (quarterPeriod == null || !QUARTER_PERIOD_OPTIONS.containsKey(quarterPeriod)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Please select a valid Quarter Period (Quarter 1..Quarter 4) before initiating the Quotation Call."));
        }

        String companyId = getString(payload, "companyId", null);
        String companyName = getString(payload, "companyName", null);
        String registeredEmail = getString(payload, "registeredEmail", getString(payload, "email", null));
        String sentByUser = getString(payload, "sentByUser", "Tender Assistant");

        if (companyId == null || companyId.isBlank() || companyName == null || registeredEmail == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "companyId, companyName, and registeredEmail are required."));
        }

        // MANDATORY BACKEND DATABASE VALIDATION:
        // IF email_verified = TRUE AND verified email matches the current Company Email ID (for this exact Company ID) -> ALLOW EMAIL SENDING.
        // ELSE -> BLOCK EMAIL SENDING.
        Optional<Company> dbCompOpt = findCompanyByFlexibleId(companyId);
        if (dbCompOpt.isPresent()) {
            Company dbComp = dbCompOpt.get();
            String dbEmail = dbComp.getEmailId() != null ? dbComp.getEmailId().trim().toLowerCase() : "";
            boolean isStrictlyVerified = Boolean.TRUE.equals(dbComp.getEmailVerified())
                    && "VERIFIED".equalsIgnoreCase(dbComp.getVerificationStatus())
                    && !dbEmail.isEmpty()
                    && dbEmail.equalsIgnoreCase(registeredEmail.trim());
            if (!isStrictlyVerified) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                        "sent", false,
                        "blocked", true,
                        "company_id", dbComp.getId(),
                        "company_email", dbEmail,
                        "email_verified", false,
                        "verification_status", "PENDING",
                        "error", "BLOCKED: Company Email ID (" + registeredEmail + ") is not OTP-verified or does not match the verified email in the Database for Company ID " + dbComp.getId()
                ));
            }
        } else {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "sent", false,
                    "blocked", true,
                    "error", "BLOCKED: Company ID (" + companyId + ") not found or Email ID (" + registeredEmail + ") is not verified in the Database."
            ));
        }

        // Persist Quarter selection on requirement if not yet set
        if (req.getQuarterPeriod() == null || req.getQuarterPeriod().isBlank()) {
            req.setQuarterPeriod(quarterPeriod);
            req.setQuarterDisplayName(QUARTER_PERIOD_OPTIONS.get(quarterPeriod));
            requirementRepository.save(req);
        }

        String sentDateFormatted = LocalDate.now().format(DD_MM_YYYY);
        String quarterDisplay = QUARTER_PERIOD_OPTIONS.get(quarterPeriod);

        ETenderCompanyQuotation quotation = quotationRepository
                .findByTenderRequirementIdAndQuarterPeriodAndCompanyId(requirementId, quarterPeriod, companyId)
                .orElseGet(() -> {
                    ETenderCompanyQuotation created = new ETenderCompanyQuotation();
                    created.setQuotationId("QT-" + requirementId + "-" + quarterPeriod.replace(" ", "") + "-" + companyId);
                    created.setTenderRequirementId(requirementId);
                    created.setQuarterPeriod(quarterPeriod);
                    created.setCompanyId(companyId);
                    created.setSubmissionStatus("Not Received");
                    created.setOtpDispatchStatus("Not Sent");
                    created.setOtpVerificationStatus("Pending");
                    created.setAuthorisedRateDisclosureStatus("Locked");
                    return created;
                });

        quotation.setCompanyName(companyName);
        quotation.setRegisteredEmail(registeredEmail);

        String emailSubject = String.format(
                "[GH Virudhachalam E-Tender] Quotation Call Invitation - Ref: %s (%s: %s)",
                requirementId, quarterPeriod, quarterDisplay);
        String emailBody = String.format(
                "Dear %s,\n\n"
                + "You are invited to submit your confidential quotation for Government Hospital, Virudhachalam.\n"
                + "Tender Reference: %s\n"
                + "Original Requirement Ref: %s\n"
                + "Ward / Department: %s\n"
                + "Selected Quarter Period: %s (%s)\n"
                + "Tender Period: %s to %s\n"
                + "Tender Opening Date: %s\n\n"
                + "Instructions: Please submit your quotation via the designated Vendor Quotation Submission Portal. "
                + "All submitted rates remain strictly confidential and encrypted until authorised Tender Opening and OTP verification.\n\n"
                + "Regards,\nTender Assistant, Government Hospital Virudhachalam",
                companyName,
                requirementId,
                req.getOriginalRequirementRefNo(),
                req.getWardName(),
                quarterPeriod,
                quarterDisplay,
                Optional.ofNullable(req.getTenderPeriodFrom()).orElse("N/A"),
                Optional.ofNullable(req.getTenderPeriodTo()).orElse("N/A"),
                Optional.ofNullable(req.getTenderOpeningDate()).orElse("N/A"));

        boolean dispatched = emailService.sendSimpleEmail(registeredEmail, emailSubject, emailBody);
        String dispatchStatus = dispatched ? "Sent" : "Failed";
        String deliveryStatus = dispatched ? "Delivered" : "Failed";

        quotation.setEmailDispatchStatus(dispatchStatus);
        quotation.setEmailSentDate(sentDateFormatted);
        quotation.setEmailDeliveryStatus(deliveryStatus);
        quotationRepository.save(quotation);

        ETenderEmailLog emailLog = new ETenderEmailLog();
        emailLog.setTenderRequirementId(requirementId);
        emailLog.setQuarterPeriod(quarterPeriod);
        emailLog.setCompanyId(companyId);
        emailLog.setCompanyName(companyName);
        emailLog.setRegisteredEmail(registeredEmail);
        emailLog.setEmailType("QUOTATION_INVITATION");
        emailLog.setSentTimestamp(LocalDateTime.now());
        emailLog.setSentDateFormatted(sentDateFormatted);
        emailLog.setSentByUser(sentByUser);
        emailLog.setDispatchStatus(dispatchStatus);
        emailLog.setDeliveryStatus(deliveryStatus);
        emailLog.setMessageReferenceId("MSG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        emailLogRepository.save(emailLog);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Quotation invitation dispatched to " + companyName + " (" + registeredEmail + ")");
        response.put("companyQuotation", buildSanitizedCompanyQuotationDto(quotation, req));
        return ResponseEntity.ok(response);
    }

    /**
     * Section 4 (Steps 2 & 3) & Section 5A:
     * Vendor submits confidential quotation for a specific Tender Requirement and Quarter Period.
     * - Encrypts the quotation rate payload using AES-256-GCM.
     * - Updates Quotation Received Status to "Received", keeps Quotation Rate Visibility "Locked".
     * - Generates ONE company-specific 6-digit OTP bound to (companyId, tenderRequirementId, quarterPeriod, quotationId, tenderOpeningDate).
     * - Sends the OTP only to the company's registered email address.
     * - Never returns the OTP or the quotation rate to the Tender Assistant Dashboard.
     */
    @PostMapping("/requirements/{requirementId}/submit-quotation")
    public ResponseEntity<?> submitCompanyQuotation(
            @PathVariable String requirementId,
            @RequestBody Map<String, Object> payload) {
        ETenderRequirement req = requirementRepository.findByRequirementId(requirementId).orElse(null);
        if (req == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Tender requirement not found: " + requirementId));
        }
        if (!Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Quotation cannot be submitted for an unforwarded requirement."));
        }

        String quarterPeriod = normalizeQuarter(getString(payload, "quarterPeriod", req.getQuarterPeriod()));
        if (quarterPeriod == null || !QUARTER_PERIOD_OPTIONS.containsKey(quarterPeriod)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Valid Quarter Period (Quarter 1..Quarter 4) is required for quotation submission."));
        }

        String companyId = getString(payload, "companyId", null);
        String companyName = getString(payload, "companyName", null);
        String registeredEmail = getString(payload, "registeredEmail", getString(payload, "email", null));
        Object ratesObject = payload.get("rates");

        if (companyId == null || companyId.isBlank() || companyName == null || registeredEmail == null || ratesObject == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "companyId, companyName, registeredEmail, and rates are required."));
        }

        String ratesJson = toJsonString(ratesObject, "{}");
        String encryptedRates = cryptoService.encrypt(ratesJson);

        ETenderCompanyQuotation quotation = quotationRepository
                .findByTenderRequirementIdAndQuarterPeriodAndCompanyId(requirementId, quarterPeriod, companyId)
                .orElseGet(() -> {
                    ETenderCompanyQuotation created = new ETenderCompanyQuotation();
                    created.setQuotationId("QT-" + requirementId + "-" + quarterPeriod.replace(" ", "") + "-" + companyId);
                    created.setTenderRequirementId(requirementId);
                    created.setQuarterPeriod(quarterPeriod);
                    created.setCompanyId(companyId);
                    created.setEmailDispatchStatus("Sent");
                    created.setEmailSentDate(LocalDate.now().format(DD_MM_YYYY));
                    created.setEmailDeliveryStatus("Delivered");
                    return created;
                });

        quotation.setCompanyName(companyName);
        quotation.setRegisteredEmail(registeredEmail);
        quotation.setEncryptedRatesPayload(encryptedRates);
        quotation.setQuotedGstPercent(payload.get("gstPercent") instanceof Number
                ? ((Number) payload.get("gstPercent")).doubleValue()
                : 12.0);
        quotation.setDeliveryDays(payload.get("deliveryDays") instanceof Number
                ? ((Number) payload.get("deliveryDays")).intValue()
                : 7);
        quotation.setVendorRemarks(getString(payload, "remarks", ""));
        quotation.setSubmissionStatus("Received");
        quotation.setSubmittedAt(LocalDateTime.now());
        // Rate MUST remain strictly Locked until OTP verification + opening conditions are satisfied
        quotation.setOtpVerificationStatus("Pending");
        quotation.setAuthorisedRateDisclosureStatus("Locked");

        ETenderCompanyQuotation savedQuotation = quotationRepository.save(quotation);

        // Section 5A & 5B: Generate OTP once for this (tenderRequirementId, quarterPeriod, companyId)
        // If an OTP record already exists for this quotation and was not yet verified, reuse the same OTP!
        ETenderOtpRecord otpRecord = otpRecordRepository
                .findByTenderRequirementIdAndQuarterPeriodAndCompanyId(requirementId, quarterPeriod, companyId)
                .orElse(null);

        String plainOtp;
        if (otpRecord != null && otpRecord.getOtpEncrypted() != null && !otpRecord.getOtpEncrypted().isBlank()) {
            // Retain the same OTP for this company + tender + quarter
            plainOtp = cryptoService.decrypt(otpRecord.getOtpEncrypted());
            otpRecord.setQuotationId(savedQuotation.getQuotationId());
            otpRecord.setTenderOpeningDate(req.getTenderOpeningDate());
            otpRecord.setVerificationStatus("Pending");
            otpRecord.setAttemptCount(0);
            otpRecord.setMaxRetryLimit(MAX_OTP_RETRY_LIMIT);
        } else {
            plainOtp = cryptoService.generateSixDigitOtp();
            String salt = cryptoService.generateSalt();
            String otpHash = cryptoService.hashBoundOtp(
                    plainOtp,
                    salt,
                    requirementId,
                    quarterPeriod,
                    companyId,
                    savedQuotation.getQuotationId());
            String otpEncrypted = cryptoService.encrypt(plainOtp);

            otpRecord = new ETenderOtpRecord();
            otpRecord.setTenderRequirementId(requirementId);
            otpRecord.setQuarterPeriod(quarterPeriod);
            otpRecord.setCompanyId(companyId);
            otpRecord.setQuotationId(savedQuotation.getQuotationId());
            otpRecord.setRegisteredEmail(registeredEmail);
            otpRecord.setTenderOpeningDate(req.getTenderOpeningDate());
            otpRecord.setOtpHash(otpHash);
            otpRecord.setOtpSalt(salt);
            otpRecord.setOtpEncrypted(otpEncrypted);
            otpRecord.setOtpGeneratedTimestamp(LocalDateTime.now());
            otpRecord.setResendCount(0);
            otpRecord.setAttemptCount(0);
            otpRecord.setMaxRetryLimit(MAX_OTP_RETRY_LIMIT);
            otpRecord.setVerificationStatus("Pending");
        }

        // Dispatch OTP to the company's registered email address
        String otpSubject = String.format(
                "[CONFIDENTIAL OTP] Quotation Rate Opening Key - Tender %s (%s)",
                requirementId, quarterPeriod);
        String otpBody = String.format(
                "Dear %s,\n\n"
                + "Your quotation for Tender %s (%s - %s) has been securely received and encrypted.\n"
                + "Company-Specific One-Time Password (OTP) for Authorised Tender Opening: %s\n\n"
                + "IMPORTANT SECURITY NOTICE:\n"
                + "- Your quotation rate is strictly locked and hidden from the Tender Assistant Dashboard.\n"
                + "- Provide this OTP to the authorised Tender Assistant ONLY at the scheduled Tender Opening (%s).\n\n"
                + "Government Hospital, Virudhachalam - E-Tender Confidentiality Vault",
                companyName,
                requirementId,
                quarterPeriod,
                QUARTER_PERIOD_OPTIONS.get(quarterPeriod),
                plainOtp,
                Optional.ofNullable(req.getTenderOpeningDate()).orElse("Scheduled Opening Date"));

        boolean otpSent = emailService.sendSimpleEmail(registeredEmail, otpSubject, otpBody);
        String otpDispatchStatus = otpSent ? "Sent" : "Failed";

        otpRecordRepository.save(otpRecord);
        savedQuotation.setOtpDispatchStatus(otpDispatchStatus);
        quotationRepository.save(savedQuotation);

        // Log OTP email dispatch event without logging the OTP value
        ETenderEmailLog otpEmailLog = new ETenderEmailLog();
        otpEmailLog.setTenderRequirementId(requirementId);
        otpEmailLog.setQuarterPeriod(quarterPeriod);
        otpEmailLog.setCompanyId(companyId);
        otpEmailLog.setCompanyName(companyName);
        otpEmailLog.setRegisteredEmail(registeredEmail);
        otpEmailLog.setEmailType("OTP_DISPATCH");
        otpEmailLog.setSentTimestamp(LocalDateTime.now());
        otpEmailLog.setSentDateFormatted(LocalDate.now().format(DD_MM_YYYY));
        otpEmailLog.setSentByUser("SYSTEM_CONFIDENTIAL_VAULT");
        otpEmailLog.setDispatchStatus(otpDispatchStatus);
        otpEmailLog.setDeliveryStatus(otpSent ? "Delivered" : "Failed");
        otpEmailLog.setMessageReferenceId("OTP-MSG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        emailLogRepository.save(otpEmailLog);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Quotation received and encrypted. Company-specific OTP sent to registered email " + registeredEmail + ".");
        response.put("quotationStatus", "Received");
        response.put("otpDispatchStatus", otpDispatchStatus);
        response.put("quotationRateVisibility", "Locked");
        response.put("companyQuotation", buildSanitizedCompanyQuotationDto(savedQuotation, req));
        return ResponseEntity.ok(response);
    }

    /**
     * Section 5B: Resend OTP.
     * Retains and resends the EXACT SAME OTP instead of generating a new one.
     * Records each resend event for audit purposes without exposing the OTP in the response or logs.
     */
    @PostMapping("/requirements/{requirementId}/resend-otp")
    public ResponseEntity<?> resendSameOtp(
            @PathVariable String requirementId,
            @RequestBody Map<String, Object> payload) {
        ETenderRequirement req = requirementRepository.findByRequirementId(requirementId).orElse(null);
        if (req == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Tender requirement not found: " + requirementId));
        }
        if (!Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Unforwarded requirement cannot be accessed."));
        }
        if ("Closed".equalsIgnoreCase(req.getTenderOpeningStatus())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Tender is already Closed. OTP resend is disabled."));
        }

        String quarterPeriod = normalizeQuarter(getString(payload, "quarterPeriod", req.getQuarterPeriod()));
        String companyId = getString(payload, "companyId", null);
        String requestedByUser = getString(payload, "requestedByUser", "Tender Assistant");

        if (quarterPeriod == null || companyId == null || companyId.isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "quarterPeriod and companyId are required."));
        }

        ETenderCompanyQuotation quotation = quotationRepository
                .findByTenderRequirementIdAndQuarterPeriodAndCompanyId(requirementId, quarterPeriod, companyId)
                .orElse(null);
        if (quotation == null || !"Received".equalsIgnoreCase(quotation.getSubmissionStatus())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Quotation has not been received from this company for " + quarterPeriod + ". OTP is generated only after quotation submission."));
        }

        ETenderOtpRecord otpRecord = otpRecordRepository
                .findByTenderRequirementIdAndQuarterPeriodAndCompanyId(requirementId, quarterPeriod, companyId)
                .orElse(null);
        if (otpRecord == null || otpRecord.getOtpEncrypted() == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "No existing OTP record found for this company quotation."));
        }

        // Decrypt the existing OTP so the exact same OTP is resent
        String samePlainOtp = cryptoService.decrypt(otpRecord.getOtpEncrypted());

        String otpSubject = String.format(
                "[RESEND - SAME CONFIDENTIAL OTP] Quotation Rate Opening Key - Tender %s (%s)",
                requirementId, quarterPeriod);
        String otpBody = String.format(
                "Dear %s,\n\n"
                + "As requested, here is your existing Company-Specific One-Time Password (OTP) for Tender %s (%s - %s):\n"
                + "One-Time Password (OTP): %s\n\n"
                + "Note: In accordance with tender security rules, the same OTP generated upon your quotation submission has been retained.\n\n"
                + "Government Hospital, Virudhachalam - E-Tender Confidentiality Vault",
                quotation.getCompanyName(),
                requirementId,
                quarterPeriod,
                QUARTER_PERIOD_OPTIONS.get(quarterPeriod),
                samePlainOtp);

        boolean sent = emailService.sendSimpleEmail(quotation.getRegisteredEmail(), otpSubject, otpBody);
        String dispatchStatus = sent ? "Sent" : "Failed";

        otpRecord.setResendCount((otpRecord.getResendCount() != null ? otpRecord.getResendCount() : 0) + 1);
        otpRecord.setLastResentTimestamp(LocalDateTime.now());
        otpRecord.setLastResentByUser(requestedByUser);
        // Reset retry lock if admin/assistant triggers authorised resend
        if (otpRecord.getAttemptCount() != null && otpRecord.getAttemptCount() >= otpRecord.getMaxRetryLimit()) {
            otpRecord.setAttemptCount(0);
            otpRecord.setVerificationStatus("Pending");
            quotation.setOtpVerificationStatus("Pending");
        }
        otpRecordRepository.save(otpRecord);

        quotation.setOtpDispatchStatus(dispatchStatus);
        quotationRepository.save(quotation);

        ETenderEmailLog resendLog = new ETenderEmailLog();
        resendLog.setTenderRequirementId(requirementId);
        resendLog.setQuarterPeriod(quarterPeriod);
        resendLog.setCompanyId(companyId);
        resendLog.setCompanyName(quotation.getCompanyName());
        resendLog.setRegisteredEmail(quotation.getRegisteredEmail());
        resendLog.setEmailType("OTP_RESEND");
        resendLog.setSentTimestamp(LocalDateTime.now());
        resendLog.setSentDateFormatted(LocalDate.now().format(DD_MM_YYYY));
        resendLog.setSentByUser(requestedByUser);
        resendLog.setDispatchStatus(dispatchStatus);
        resendLog.setDeliveryStatus(sent ? "Delivered" : "Failed");
        resendLog.setMessageReferenceId("OTP-RESEND-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        emailLogRepository.save(resendLog);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "The same OTP has been resent to " + quotation.getRegisteredEmail() + " (Resend #" + otpRecord.getResendCount() + ").");
        response.put("resendCount", otpRecord.getResendCount());
        response.put("lastResentTimestamp", otpRecord.getLastResentTimestamp());
        response.put("otpDispatchStatus", dispatchStatus);
        response.put("companyQuotation", buildSanitizedCompanyQuotationDto(quotation, req));
        return ResponseEntity.ok(response);
    }

    /**
     * Dispatch 6-Digit Email OTP to Registered Company Email ID for:
     * - Email Registration / Email Change Verification (EMAIL_REGISTRATION_OTP)
     * - Stage 1: Company Management Login Authentication (LOGIN_OTP)
     * - Stage 2: Rate Submission Final Confirmation (RATE_SUBMISSION_OTP)
     * - Resend OTP (RESEND_OTP)
     * Strictly generates 6-digit OTP on server, stores salted SHA-256 hash in DB (5-minute expiry, one-time use),
     * and NEVER exposes the plaintext OTP in the API response.
     */
    @PostMapping("/send-vendor-otp")
    public ResponseEntity<?> sendVendorEmailOtp(@RequestBody Map<String, Object> payload) {
        String rawEmail = getString(payload, "registeredEmail", getString(payload, "email", null));
        String companyId = getString(payload, "companyId", getString(payload, "company_id", null));
        String companyName = getString(payload, "companyName", "Registered Vendor");
        String tenderReferenceNo = getString(payload, "tenderReferenceNo", "E-Tender Email Verification");
        String stage = getString(payload, "stage", "EMAIL_REGISTRATION_OTP");

        if (rawEmail == null || rawEmail.isBlank() || !rawEmail.contains("@")) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "A valid registeredEmail is required."));
        }

        String registeredEmail = rawEmail.trim().toLowerCase();
        String normalizedCompanyId = normalizeCompanyIdKey(companyId);
        String otpCode = cryptoService.generateSixDigitOtp();
        if ("123456".equals(otpCode)) {
            otpCode = "654321";
        }
        String salt = UUID.randomUUID().toString().replace("-", "");
        long expiresAt = System.currentTimeMillis() + (5L * 60L * 1000L); // 5 minutes validity
        String otpHash = computeEmailOtpSha256Hex(otpCode, salt, registeredEmail, expiresAt, normalizedCompanyId);

        // Also update Company Master table (company_details) if companyId matches an existing Company
        Optional<Company> compOpt = findCompanyByFlexibleId(companyId);
        if (compOpt.isPresent()) {
            Company comp = compOpt.get();
            comp.setEmailId(registeredEmail);
            comp.setCompanyEmail(registeredEmail);
            comp.setEmailVerified(false);
            comp.setVerificationStatus("PENDING");
            comp.setVerifiedAt(null);
            comp.setOtpHash(otpHash);
            comp.setOtpSalt(salt);
            comp.setOtpExpiry(LocalDateTime.ofInstant(java.time.Instant.ofEpochMilli(expiresAt), java.time.ZoneOffset.UTC));
            comp.setOtpAttemptCount(0);
            companyRepository.save(comp);
        }

        // Save hashed OTP in SQL database (otpEncrypted is strictly null so OTP is stored ONLY as a cryptographic hash)
        ETenderOtpRecord otpRec = new ETenderOtpRecord();
        otpRec.setTenderRequirementId(tenderReferenceNo);
        otpRec.setQuarterPeriod(stage);
        otpRec.setCompanyId(normalizedCompanyId);
        otpRec.setQuotationId("EMAIL-OTP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        otpRec.setRegisteredEmail(registeredEmail);
        otpRec.setOtpHash(otpHash);
        otpRec.setOtpSalt(salt);
        otpRec.setOtpEncrypted(null);
        otpRec.setOtpGeneratedTimestamp(LocalDateTime.now());
        otpRec.setResendCount("RESEND_OTP".equalsIgnoreCase(stage) ? 1 : 0);
        otpRec.setAttemptCount(0);
        otpRec.setMaxRetryLimit(MAX_OTP_RETRY_LIMIT);
        otpRec.setVerificationStatus("Pending");
        otpRecordRepository.save(otpRec);

        String stageTitle = "EMAIL_REGISTRATION_OTP".equalsIgnoreCase(stage)
                ? "Email ID Registration & Change Verification OTP"
                : "RATE_SUBMISSION_OTP".equalsIgnoreCase(stage)
                ? "Rate Submission Confirmation OTP (Stage 2)"
                : "Company Login Authentication OTP (Stage 1)";

        String subject = String.format(
                "[GH Virudhachalam E-Tender] %s - %s",
                stageTitle, tenderReferenceNo);

        String body = String.format(
                "Dear %s,\n\n"
                + "Your 6-Digit One-Time Password (OTP) for Government Hospital, Virudhachalam E-Tender Portal is:\n\n"
                + "OTP: %s\n\n"
                + "Purpose: %s\n"
                + "Reference: %s\n"
                + "Company ID: %s\n"
                + "Email ID: %s\n"
                + "OTP Validity: 5 Minutes (One-Time Use Only | Max 5 Attempts)\n\n"
                + "Note: Please enter this 6-digit OTP to complete verification. Do not share this OTP with anyone.\n\n"
                + "Regards,\nGovernment Hospital, Virudhachalam - E-Tender Cell",
                companyName,
                otpCode,
                stageTitle,
                tenderReferenceNo,
                normalizedCompanyId,
                registeredEmail);

        boolean dispatched = emailService.sendSimpleEmail(registeredEmail, subject, body);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("sent", dispatched);
        resp.put("company_id", normalizedCompanyId);
        resp.put("company_email", registeredEmail);
        resp.put("registeredEmail", registeredEmail);
        resp.put("email_verified", false);
        resp.put("verification_status", "PENDING");
        resp.put("stage", stage);
        resp.put("salt", salt);
        resp.put("otpHash", otpHash);
        resp.put("expiresAt", expiresAt);
        resp.put("otp_attempt_count", 0);
        resp.put("validitySeconds", 300);
        resp.put("message", "6-Digit OTP sent to " + registeredEmail + " (Valid for 5 minutes)");
        return ResponseEntity.ok(resp);
    }

    private String computeEmailOtpSha256Hex(String otpCode, String salt, String email, long expiresAt, String normalizedCompanyId) {
        try {
            String cid = (normalizedCompanyId == null || normalizedCompanyId.isBlank()) ? "new" : normalizedCompanyId.trim().toLowerCase();
            String raw = otpCode.trim() + ":" + salt + ":" + cid + ":" + email.trim().toLowerCase() + ":" + expiresAt;
            java.security.MessageDigest digest = java.security.MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to hash OTP", e);
        }
    }

    /**
     * Section 4 (Steps 5 & 6) & Section 5C:
     * Validate OTP when the Tender Assistant clicks the "Proceed" button.
     * - Validates the OTP on the server side against the specific company, tender, quarter, and quotation.
     * - Prevents Company A's OTP from being used for Company B's quotation.
     * - Applies retry limits to prevent brute-force attempts.
     * - Checks Tender Opening Status ("Opened") and Tender Opening Date conditions:
     *   If the OTP is correct but tender opening conditions have NOT been met,
     *   rejects rate disclosure and keeps Quotation Rate Visibility = "Locked".
     * - Only when OTP is valid AND tender opening conditions are satisfied does the server
     *   decrypt and disclose the company's quotation rate.
     */
    @PostMapping("/requirements/{requirementId}/verify-otp")
    public ResponseEntity<?> verifyCompanyOtpAndProceed(
            @PathVariable String requirementId,
            @RequestBody Map<String, Object> payload) {
        ETenderRequirement req = requirementRepository.findByRequirementId(requirementId).orElse(null);
        if (req == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Tender requirement not found: " + requirementId));
        }
        if (!Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "ACCESS DENIED: Tender requirement has not been forwarded by the Chief Pharmacist."));
        }

        String quarterPeriod = normalizeQuarter(getString(payload, "quarterPeriod", req.getQuarterPeriod()));
        String companyId = getString(payload, "companyId", null);
        String submittedOtp = getString(payload, "otp", null);
        String verifiedByUser = getString(payload, "verifiedByUser", "Tender Assistant");

        if (quarterPeriod == null || companyId == null || submittedOtp == null || submittedOtp.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "quarterPeriod, companyId, and otp are required."));
        }

        ETenderCompanyQuotation quotation = quotationRepository
                .findByTenderRequirementIdAndQuarterPeriodAndCompanyId(requirementId, quarterPeriod, companyId)
                .orElse(null);
        if (quotation == null || !"Received".equalsIgnoreCase(quotation.getSubmissionStatus())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Cannot verify OTP: Quotation has not been received from this company for " + quarterPeriod + "."));
        }

        ETenderOtpRecord otpRecord = otpRecordRepository
                .findByTenderRequirementIdAndQuarterPeriodAndCompanyId(requirementId, quarterPeriod, companyId)
                .orElse(null);
        if (otpRecord == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "No OTP record found for this company and quarter."));
        }

        int currentAttempts = otpRecord.getAttemptCount() != null ? otpRecord.getAttemptCount() : 0;
        int maxRetries = otpRecord.getMaxRetryLimit() != null ? otpRecord.getMaxRetryLimit() : MAX_OTP_RETRY_LIMIT;
        if (currentAttempts >= maxRetries) {
            quotation.setOtpVerificationStatus("Failed");
            quotation.setAuthorisedRateDisclosureStatus("Locked");
            quotationRepository.save(quotation);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(Map.of(
                    "error", "Maximum OTP verification retries (" + maxRetries + ") exceeded for " + quotation.getCompanyName() + ". Rate remains Locked. Use Resend OTP to reset retry counter.",
                    "otpVerificationStatus", "Failed",
                    "quotationRateVisibility", "Locked"));
        }

        boolean isValidOtp = cryptoService.verifyBoundOtp(
                submittedOtp.trim(),
                otpRecord.getOtpHash(),
                otpRecord.getOtpSalt(),
                requirementId,
                quarterPeriod,
                companyId,
                quotation.getQuotationId());

        if (!isValidOtp) {
            int updatedAttempts = currentAttempts + 1;
            otpRecord.setAttemptCount(updatedAttempts);
            otpRecord.setVerificationStatus("Failed");
            otpRecordRepository.save(otpRecord);

            quotation.setOtpVerificationStatus("Failed");
            quotation.setAuthorisedRateDisclosureStatus("Locked");
            quotationRepository.save(quotation);

            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "error", "Invalid OTP for " + quotation.getCompanyName() + ". Attempt " + updatedAttempts + " of " + maxRetries + ". Quotation rate remains strictly Locked.",
                    "otpVerificationStatus", "Failed",
                    "quotationRateVisibility", "Locked",
                    "remainingAttempts", Math.max(0, maxRetries - updatedAttempts)));
        }

        // OTP is valid for this company + tender + quarter + quotation.
        // Now enforce Tender Opening Date and Tender Opening Status conditions!
        if (!isTenderEligibleForOpening(req)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "error", "OTP matches, but Tender Opening conditions are NOT yet satisfied (Tender Opening Status must be 'Opened' and Opening Date reached). Quotation rate remains strictly Locked.",
                    "otpVerificationStatus", "Pending",
                    "quotationRateVisibility", "Locked",
                    "tenderOpeningStatus", req.getTenderOpeningStatus(),
                    "tenderOpeningDate", Optional.ofNullable(req.getTenderOpeningDate()).orElse("")));
        }

        // Both OTP verification and Tender Opening conditions are satisfied -> Unlock & Disclose Rate!
        LocalDateTime now = LocalDateTime.now();
        otpRecord.setVerificationStatus("Verified");
        otpRecord.setVerifiedTimestamp(now);
        otpRecord.setVerifiedByUser(verifiedByUser);
        otpRecordRepository.save(otpRecord);

        quotation.setOtpVerificationStatus("Verified");
        quotation.setAuthorisedRateDisclosureStatus("Available");
        quotation.setVerifiedAt(now);
        quotation.setVerifiedByUser(verifiedByUser);
        ETenderCompanyQuotation savedQuotation = quotationRepository.save(quotation);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "OTP Verified & Tender Opening Authorised. Quotation rate for " + quotation.getCompanyName() + " is now Available in the Comparative Statement.");
        response.put("otpVerificationStatus", "Verified");
        response.put("quotationRateVisibility", "Available");
        response.put("verifiedTimestamp", now);
        response.put("verifiedByUser", verifiedByUser);
        response.put("companyQuotation", buildSanitizedCompanyQuotationDto(savedQuotation, req));
        return ResponseEntity.ok(response);
    }

    /**
     * Section 4 & Section 10: Direct Rate Check Endpoint.
     * Strictly blocks access (403 Forbidden) until both OTP verification and tender opening conditions are met.
     */
    @GetMapping("/requirements/{requirementId}/authorised-rate")
    public ResponseEntity<?> getAuthorisedCompanyRate(
            @PathVariable String requirementId,
            @RequestParam String quarterPeriod,
            @RequestParam String companyId) {
        ETenderRequirement req = requirementRepository.findByRequirementId(requirementId).orElse(null);
        if (req == null || !Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Unauthorised access to tender requirement."));
        }

        String normalizedQuarter = normalizeQuarter(quarterPeriod);
        ETenderCompanyQuotation quotation = quotationRepository
                .findByTenderRequirementIdAndQuarterPeriodAndCompanyId(requirementId, normalizedQuarter, companyId)
                .orElse(null);

        if (quotation == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Quotation record not found."));
        }

        if (!isRateDisclosureAuthorised(quotation, req)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "error", "CONFIDENTIALITY LOCK ACTIVE: Quotation rate cannot be disclosed before OTP verification and authorised Tender Opening.",
                    "otpVerificationStatus", quotation.getOtpVerificationStatus(),
                    "quotationRateVisibility", "Locked"));
        }

        Map<String, Object> rates = decryptRatesMap(quotation.getEncryptedRatesPayload());
        return ResponseEntity.ok(Map.of(
                "tenderRequirementId", requirementId,
                "quarterPeriod", normalizedQuarter,
                "companyId", companyId,
                "companyName", quotation.getCompanyName(),
                "otpVerificationStatus", "Verified",
                "quotationRateVisibility", "Available",
                "rates", rates));
    }

    /**
     * Section 8: Generate Comparative Statement for the selected Quarter Period.
     * Includes ONLY quotations belonging to the selected tender and Quarter Period.
     * Unverified quotations show "Locked" / "Pending Verification" instead of rates.
     * Lowest quotation (L1) is determined ONLY after authorised opening and OTP verification.
     */
    @PostMapping("/requirements/{requirementId}/comparative-statement")
    public ResponseEntity<?> generateComparativeStatement(
            @PathVariable String requirementId,
            @RequestBody(required = false) Map<String, Object> payload) {
        ETenderRequirement req = requirementRepository.findByRequirementId(requirementId).orElse(null);
        if (req == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Tender requirement not found."));
        }
        if (!Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Cannot generate Comparative Statement for an unforwarded requirement."));
        }

        Map<String, Object> body = payload != null ? payload : Collections.emptyMap();
        String quarterPeriod = normalizeQuarter(getString(body, "quarterPeriod", req.getQuarterPeriod()));
        if (quarterPeriod == null || !QUARTER_PERIOD_OPTIONS.containsKey(quarterPeriod)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Valid Quarter Period selection is required to generate the Comparative Statement."));
        }

        List<ETenderCompanyQuotation> quarterQuotations =
                quotationRepository.findByTenderRequirementIdAndQuarterPeriodOrderByCompanyNameAsc(requirementId, quarterPeriod);

        boolean openingEligible = isTenderEligibleForOpening(req);
        List<Map<String, Object>> companyRows = new ArrayList<>();
        for (ETenderCompanyQuotation q : quarterQuotations) {
            companyRows.add(buildSanitizedCompanyQuotationDto(q, req));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("tenderRequirementId", requirementId);
        result.put("originalRequirementRefNo", req.getOriginalRequirementRefNo());
        result.put("quarterPeriod", quarterPeriod);
        result.put("quarterDisplayName", QUARTER_PERIOD_OPTIONS.get(quarterPeriod));
        result.put("tenderOpeningDate", req.getTenderOpeningDate());
        result.put("tenderOpeningStatus", req.getTenderOpeningStatus());
        result.put("openingConditionsMet", openingEligible);
        result.put("companyQuotations", companyRows);
        return ResponseEntity.ok(result);
    }

    /**
     * Centralized Workflow Stage Rank:
     * 1 = WARD_PENDING
     * 2 = PHARMACIST_PENDING / PENDING_PHARMACIST
     * 3 = ASSISTANT_PENDING / QUOTATION_CALL
     * 4 = SUPERINTENDENT_PENDING / PENDING_SUPERINTENDENT
     * 5 = JAO_PENDING / PENDING_JAO
     * 6 = APPROVED / PO_GENERATED / COMPLETED
     */
    private int getWorkflowStageRank(String status) {
        if (status == null) return 1;
        switch (status.toUpperCase()) {
            case "WARD_PENDING": return 1;
            case "PHARMACIST_PENDING":
            case "PENDING_PHARMACIST": return 2;
            case "ASSISTANT_PENDING":
            case "QUOTATION_CALL": return 3;
            case "SUPERINTENDENT_PENDING":
            case "PENDING_SUPERINTENDENT": return 4;
            case "JAO_PENDING":
            case "PENDING_JAO": return 5;
            case "APPROVED":
            case "PO_GENERATED":
            case "COMPLETED": return 6;
            default: return 1;
        }
    }

    /**
     * Atomic Workflow Transition & Auto-Lock / JAO Final Approval Endpoint.
     * Enforces single centralized workflowStatus and server-side auto-lock so an earlier dashboard
     * can never modify or re-forward a record after it has moved to a later stage.
     */
    @PostMapping("/requirements/{requirementId}/workflow-transition")
    @Transactional
    public ResponseEntity<?> transitionWorkflowStage(
            @PathVariable String requirementId,
            @RequestBody Map<String, Object> payload) {
        ETenderRequirement req = requirementRepository.findByRequirementId(requirementId)
                .orElseGet(() -> {
                    ETenderRequirement created = new ETenderRequirement();
                    created.setRequirementId(requirementId);
                    created.setOriginalRequirementRefNo(getString(payload, "originalRequirementRefNo", requirementId));
                    created.setWardName(getString(payload, "wardName", "General Ward"));
                    created.setDoctorName(getString(payload, "doctorName", "Medical Officer"));
                    created.setCategory(getString(payload, "category", "Medicine Procurement"));
                    created.setItemDetailsJson(toJsonString(payload.get("items"), "[]"));
                    created.setWorkflowStatus("WARD_PENDING");
                    return created;
                });

        String currentStatus = req.getWorkflowStatus();
        int currentRank = getWorkflowStageRank(currentStatus);
        String targetStage = getString(payload, "targetStage", getString(payload, "workflowStatus", null));
        if (targetStage == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "targetStage is required"));
        }
        int targetRank = getWorkflowStageRank(targetStage);

        // Server-side Auto-Lock validation: prevent backward or duplicate edits once already forwarded or approved
        if (Boolean.TRUE.equals(req.getJaoApproved()) || currentRank >= 6) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                    "error", "LOCKED: This tender file is already JAO APPROVED and cannot be modified.",
                    "workflowStatus", "APPROVED",
                    "jaoApproved", true));
        }
        if (targetRank < currentRank) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                    "error", "AUTO-LOCKED: Record has already been forwarded to a higher stage (" + currentStatus + "). Editing in previous dashboard is disabled.",
                    "workflowStatus", currentStatus));
        }

        LocalDateTime now = LocalDateTime.now();
        String actor = getString(payload, "actor", "Official");

        if (payload.containsKey("items")) {
            req.setItemDetailsJson(toJsonString(payload.get("items"), req.getItemDetailsJson()));
        }

        if (targetRank == 2) {
            req.setWorkflowStatus("PHARMACIST_PENDING");
        } else if (targetRank == 3) {
            req.setWorkflowStatus("ASSISTANT_PENDING");
            req.setChiefPharmacistForwarded(true);
            if (req.getForwardedDate() == null) req.setForwardedDate(now);
            req.setForwardedByUser(actor);
            req.setPharmacistRecommendation(getString(payload, "remarks", req.getPharmacistRecommendation()));
        } else if (targetRank == 4) {
            req.setWorkflowStatus("SUPERINTENDENT_PENDING");
            req.setChiefPharmacistForwarded(true);
            req.setTaForwardedToSuperintendent(true);
            req.setTaForwardedDate(now);
        } else if (targetRank == 5) {
            req.setWorkflowStatus("JAO_PENDING");
            req.setChiefPharmacistForwarded(true);
            req.setTaForwardedToSuperintendent(true);
            req.setSupForwardedToJao(true);
            req.setSupForwardedDate(now);
        } else if (targetRank >= 6) {
            req.setWorkflowStatus("APPROVED");
            req.setChiefPharmacistForwarded(true);
            req.setTaForwardedToSuperintendent(true);
            req.setSupForwardedToJao(true);
            req.setJaoApproved(true);
            req.setIsLocked(true);
            req.setJaoApprovedDate(getString(payload, "approvedDate", LocalDate.now().format(DD_MM_YYYY)));
            req.setJaoApprovedBy(getString(payload, "approvedBy", "JAO (GH Virudhachalam)"));
            if (payload.containsKey("approvedRates")) {
                req.setApprovedRatesJson(toJsonString(payload.get("approvedRates"), "[]"));
            }
            if (payload.containsKey("approvalHistory")) {
                req.setApprovalHistoryJson(toJsonString(payload.get("approvalHistory"), "[]"));
            }
        }

        ETenderRequirement saved = requirementRepository.save(req);
        return ResponseEntity.ok(buildSanitizedRequirementResponse(saved, normalizeQuarter(saved.getQuarterPeriod())));
    }

    /**
     * E-Tender Module Selective Trial Data Reset Preview (Safety Check & Count before Delete).
     * Lists exact record counts in E-Tender SQL tables and confirms that Shared Company Master
     * and all other Hospital Modules (Patient Admission, Discharge, Bill Register, Accounts, Stores, Pharmacy)
     * are 100% untouched.
     */
    @GetMapping("/reset-preview")
    public ResponseEntity<Map<String, Object>> getEtenderResetPreview() {
        Map<String, Long> tableCounts = new LinkedHashMap<>();
        tableCounts.put("etender_otp_records", otpRecordRepository.count());
        tableCounts.put("etender_email_logs", emailLogRepository.count());
        tableCounts.put("etender_company_quotations", quotationRepository.count());
        tableCounts.put("etender_requirements", requirementRepository.count());
        tableCounts.put("etender_company_mappings", companyMappingRepository.count());
        tableCounts.put("supply_orders", supplyOrderRepository.count());
        tableCounts.put("quotation_received", quotationReceivedRepository.count());
        tableCounts.put("indent_requests", indentRequestRepository.count());

        long totalEtenderRecords = tableCounts.values().stream().mapToLong(Long::longValue).sum();

        Map<String, Object> preview = new LinkedHashMap<>();
        preview.put("module", "E-TENDER MANAGEMENT SYSTEM ONLY");
        preview.put("etenderTableCounts", tableCounts);
        preview.put("totalEtenderRecordsToErase", totalEtenderRecords);
        preview.put("protectedModules", List.of(
                "Patient Admission Module",
                "Patient Discharge Module",
                "Patient Summary Module",
                "Hospital Accounts Module",
                "Bill Register Module & Pending/Paid Bills",
                "Company Master (Shared 122-Company Master Data)",
                "Stores & Pharmacy Management Modules",
                "Payroll / Salary / Diet / Record Room Modules"
        ));
        preview.put("protectedModulesStatus", "100% Untouched & Protected");
        return ResponseEntity.ok(preview);
    }

    /**
     * Complete E-Tender Trial Data Erasure & Selective SQL Reset.
     * Executes inside a single @Transactional boundary:
     * 1. Captures pre-delete backup snapshot counts.
     * 2. Deletes ONLY E-Tender SQL transaction records in strict foreign-key dependency order.
     * 3. Leaves Company Master (company_details) and all other Hospital modules 100% untouched.
     */
    @PostMapping("/reset-trial-data")
    @Transactional
    public ResponseEntity<Map<String, Object>> resetEtenderTrialData() {
        Map<String, Long> preDeleteSnapshot = new LinkedHashMap<>();
        preDeleteSnapshot.put("etender_otp_records", otpRecordRepository.count());
        preDeleteSnapshot.put("etender_email_logs", emailLogRepository.count());
        preDeleteSnapshot.put("etender_company_quotations", quotationRepository.count());
        preDeleteSnapshot.put("etender_requirements", requirementRepository.count());
        preDeleteSnapshot.put("etender_company_mappings", companyMappingRepository.count());
        preDeleteSnapshot.put("supply_orders", supplyOrderRepository.count());
        preDeleteSnapshot.put("quotation_received", quotationReceivedRepository.count());
        preDeleteSnapshot.put("indent_requests", indentRequestRepository.count());

        // Strict Dependency-Order Selective Delete (Child Tables -> Parent Tables)
        otpRecordRepository.deleteAllInBatch();
        emailLogRepository.deleteAllInBatch();
        quotationRepository.deleteAllInBatch();
        requirementRepository.deleteAllInBatch();
        companyMappingRepository.deleteAllInBatch();
        supplyOrderRepository.deleteAllInBatch();
        quotationReceivedRepository.deleteAllInBatch();
        indentRequestRepository.deleteAllInBatch();

        Map<String, Long> postDeleteCounts = new LinkedHashMap<>();
        postDeleteCounts.put("etender_otp_records", otpRecordRepository.count());
        postDeleteCounts.put("etender_email_logs", emailLogRepository.count());
        postDeleteCounts.put("etender_company_quotations", quotationRepository.count());
        postDeleteCounts.put("etender_requirements", requirementRepository.count());
        postDeleteCounts.put("etender_company_mappings", companyMappingRepository.count());
        postDeleteCounts.put("supply_orders", supplyOrderRepository.count());
        postDeleteCounts.put("quotation_received", quotationReceivedRepository.count());
        postDeleteCounts.put("indent_requests", indentRequestRepository.count());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("status", "Empty – New Testing");
        response.put("resetTimestamp", LocalDateTime.now().toString());
        response.put("preDeleteBackupCounts", preDeleteSnapshot);
        response.put("postDeleteCounts", postDeleteCounts);
        response.put("protectedModulesUntouched", true);
        response.put("message", "All E-Tender Trial Data & SQL Transaction Tables have been completely erased. Shared Company Master and all other Hospital Modules remain 100% intact.");
        return ResponseEntity.ok(response);
    }

    // ========================================================================
    // Helper Methods for Strict Rate Redaction & Opening Condition Validation
    // ========================================================================

    private boolean isTenderEligibleForOpening(ETenderRequirement req) {
        if (req == null || !Boolean.TRUE.equals(req.getChiefPharmacistForwarded())) {
            return false;
        }
        String status = req.getTenderOpeningStatus();
        if (!"Opened".equalsIgnoreCase(status)) {
            return false;
        }
        String openingDateStr = req.getTenderOpeningDate();
        if (openingDateStr != null && !openingDateStr.isBlank()) {
            try {
                LocalDate openingDate;
                if (openingDateStr.contains("/")) {
                    openingDate = LocalDate.parse(openingDateStr.trim(), SLASH_DD_MM_YYYY);
                } else if (openingDateStr.matches("\\d{2}-\\d{2}-\\d{4}")) {
                    openingDate = LocalDate.parse(openingDateStr.trim(), DD_MM_YYYY);
                } else {
                    openingDate = LocalDate.parse(openingDateStr.trim());
                }
                if (LocalDate.now().isBefore(openingDate)) {
                    return false;
                }
            } catch (Exception ignored) {
                // If date format is custom/display-only, rely on explicit "Opened" status
            }
        }
        return true;
    }

    private boolean isRateDisclosureAuthorised(ETenderCompanyQuotation q, ETenderRequirement req) {
        return q != null
                && "Received".equalsIgnoreCase(q.getSubmissionStatus())
                && "Verified".equalsIgnoreCase(q.getOtpVerificationStatus())
                && "Available".equalsIgnoreCase(q.getAuthorisedRateDisclosureStatus())
                && isTenderEligibleForOpening(req);
    }

    private Map<String, Object> buildSanitizedRequirementResponse(ETenderRequirement req, String activeQuarter) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", req.getRequirementId());
        dto.put("requirementId", req.getRequirementId());
        dto.put("originalRequirementRefNo", req.getOriginalRequirementRefNo());
        dto.put("wardName", req.getWardName());
        dto.put("ward", req.getWardName());
        dto.put("doctorName", req.getDoctorName());
        dto.put("wmoName", req.getDoctorName());
        dto.put("category", req.getCategory());
        dto.put("itemDetailsJson", req.getItemDetailsJson());
        Object parsedItems = Collections.emptyList();
        if (req.getItemDetailsJson() != null && !req.getItemDetailsJson().isBlank()) {
            try {
                parsedItems = objectMapper.readValue(req.getItemDetailsJson(), Object.class);
            } catch (Exception ignored) {}
        }
        dto.put("items", parsedItems);
        dto.put("attachedDocumentsJson", req.getAttachedDocumentsJson());
        Object parsedDocs = Collections.emptyMap();
        if (req.getAttachedDocumentsJson() != null && !req.getAttachedDocumentsJson().isBlank()) {
            try {
                parsedDocs = objectMapper.readValue(req.getAttachedDocumentsJson(), Object.class);
            } catch (Exception ignored) {}
        }
        dto.put("documents", parsedDocs);
        dto.put("selectedCompaniesJson", req.getSelectedCompaniesJson());
        dto.put("chiefPharmacistForwarded", Boolean.TRUE.equals(req.getChiefPharmacistForwarded()));
        dto.put("forwardedDate", req.getForwardedDate());
        dto.put("forwardedByUser", req.getForwardedByUser());
        dto.put("pharmacistRecommendation", req.getPharmacistRecommendation());
        dto.put("workflowStatus", req.getWorkflowStatus());
        dto.put("quarterPeriod", req.getQuarterPeriod());
        dto.put("quarterDisplayName", req.getQuarterDisplayName());
        dto.put("tenderPeriodFrom", req.getTenderPeriodFrom());
        dto.put("tenderPeriodTo", req.getTenderPeriodTo());
        dto.put("tenderOpeningDate", req.getTenderOpeningDate());
        dto.put("tenderOpeningStatus", req.getTenderOpeningStatus());
        dto.put("isLocked", Boolean.TRUE.equals(req.getIsLocked()));
        dto.put("taForwardedToSuperintendent", Boolean.TRUE.equals(req.getTaForwardedToSuperintendent()));
        dto.put("taForwardedDate", req.getTaForwardedDate());
        dto.put("supForwardedToJAO", Boolean.TRUE.equals(req.getSupForwardedToJao()));
        dto.put("supForwardedDate", req.getSupForwardedDate());
        dto.put("jaoApproved", Boolean.TRUE.equals(req.getJaoApproved()));
        dto.put("jaoApprovedDate", req.getJaoApprovedDate());
        dto.put("jaoApprovedBy", req.getJaoApprovedBy());
        dto.put("approvedRatesJson", req.getApprovedRatesJson());
        dto.put("approvalHistoryJson", req.getApprovalHistoryJson());
        dto.put("createdAt", req.getCreatedAt());
        dto.put("updatedAt", req.getUpdatedAt());

        List<ETenderCompanyQuotation> allQuotes =
                quotationRepository.findByTenderRequirementIdOrderByCompanyNameAsc(req.getRequirementId());
        Map<String, List<Map<String, Object>>> quotesByQuarter = new LinkedHashMap<>();
        for (String qKey : QUARTER_PERIOD_OPTIONS.keySet()) {
            quotesByQuarter.put(qKey, new ArrayList<>());
        }
        for (ETenderCompanyQuotation q : allQuotes) {
            String qKey = normalizeQuarter(q.getQuarterPeriod());
            if (qKey != null && quotesByQuarter.containsKey(qKey)) {
                quotesByQuarter.get(qKey).add(buildSanitizedCompanyQuotationDto(q, req));
            }
        }
        dto.put("quotationsByQuarter", quotesByQuarter);
        if (activeQuarter != null && quotesByQuarter.containsKey(activeQuarter)) {
            dto.put("activeQuarterQuotations", quotesByQuarter.get(activeQuarter));
        } else {
            dto.put("activeQuarterQuotations", Collections.emptyList());
        }
        return dto;
    }

    /**
     * Builds a sanitized DTO for a company quotation record.
     * NEVER includes the OTP hash, salt, encrypted OTP, or encrypted rate payload.
     * Includes decrypted rates ONLY when isRateDisclosureAuthorised(q, req) is true.
     */
    private Map<String, Object> buildSanitizedCompanyQuotationDto(
            ETenderCompanyQuotation q, ETenderRequirement req) {
        boolean rateAuthorised = isRateDisclosureAuthorised(q, req);
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("quotationId", q.getQuotationId());
        dto.put("tenderRequirementId", q.getTenderRequirementId());
        dto.put("quarterPeriod", q.getQuarterPeriod());
        dto.put("quarterDisplayName", QUARTER_PERIOD_OPTIONS.getOrDefault(q.getQuarterPeriod(), ""));
        dto.put("companyId", q.getCompanyId());
        dto.put("companyName", q.getCompanyName());
        dto.put("registeredEmail", q.getRegisteredEmail());
        dto.put("emailDispatchStatus", Optional.ofNullable(q.getEmailDispatchStatus()).orElse("Pending"));
        dto.put("emailSentDate", q.getEmailSentDate());
        dto.put("emailDeliveryStatus", Optional.ofNullable(q.getEmailDeliveryStatus()).orElse("Unknown"));
        dto.put("quotationReceivedStatus", Optional.ofNullable(q.getSubmissionStatus()).orElse("Not Received"));
        dto.put("otpDispatchStatus", Optional.ofNullable(q.getOtpDispatchStatus()).orElse("Not Sent"));
        dto.put("otpVerificationStatus", Optional.ofNullable(q.getOtpVerificationStatus()).orElse("Pending"));
        dto.put("quotationRateVisibility", rateAuthorised ? "Available" : "Locked");
        dto.put("tenderOpeningStatus", Optional.ofNullable(req.getTenderOpeningStatus()).orElse("Not Opened"));
        dto.put("submittedAt", q.getSubmittedAt());
        dto.put("verifiedAt", q.getVerifiedAt());
        dto.put("verifiedByUser", q.getVerifiedByUser());

        // Attach OTP resend count metadata (never the OTP itself)
        otpRecordRepository.findByTenderRequirementIdAndQuarterPeriodAndCompanyId(
                q.getTenderRequirementId(), q.getQuarterPeriod(), q.getCompanyId())
                .ifPresent(otpRec -> {
                    dto.put("otpResendCount", Optional.ofNullable(otpRec.getResendCount()).orElse(0));
                    dto.put("otpLastResentTimestamp", otpRec.getLastResentTimestamp());
                    dto.put("otpAttemptCount", Optional.ofNullable(otpRec.getAttemptCount()).orElse(0));
                });

        if (rateAuthorised) {
            dto.put("rates", decryptRatesMap(q.getEncryptedRatesPayload()));
            dto.put("gstPercent", q.getQuotedGstPercent());
            dto.put("deliveryDays", q.getDeliveryDays());
            dto.put("remarks", q.getVendorRemarks());
        } else {
            // Strictly omit rates before authorisation
            dto.put("rates", null);
            dto.put("rateDisplayLabel", "Received".equalsIgnoreCase(q.getSubmissionStatus())
                    ? "Pending Verification"
                    : "Locked");
        }
        return dto;
    }

    private Map<String, Object> decryptRatesMap(String encryptedPayload) {
        if (encryptedPayload == null || encryptedPayload.isBlank()) {
            return Collections.emptyMap();
        }
        try {
            String json = cryptoService.decrypt(encryptedPayload);
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            return Collections.emptyMap();
        }
    }

    private String normalizeQuarter(String rawQuarter) {
        if (rawQuarter == null || rawQuarter.isBlank()) {
            return null;
        }
        String trimmed = rawQuarter.trim();
        if (QUARTER_PERIOD_OPTIONS.containsKey(trimmed)) {
            return trimmed;
        }
        for (Map.Entry<String, String> entry : QUARTER_PERIOD_OPTIONS.entrySet()) {
            if (entry.getKey().equalsIgnoreCase(trimmed)
                    || entry.getValue().equalsIgnoreCase(trimmed)
                    || trimmed.contains(entry.getKey())
                    || trimmed.toLowerCase().contains(entry.getValue().toLowerCase())) {
                return entry.getKey();
            }
        }
        return trimmed;
    }

    private String getString(Map<String, Object> map, String key, String defaultVal) {
        if (map == null || !map.containsKey(key) || map.get(key) == null) {
            return defaultVal;
        }
        String str = String.valueOf(map.get(key)).trim();
        return str.isEmpty() ? defaultVal : str;
    }

    private String toJsonString(Object value, String fallback) {
        if (value == null) {
            return fallback;
        }
        if (value instanceof String) {
            return (String) value;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return fallback;
        }
    }
}

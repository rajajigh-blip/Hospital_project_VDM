package com.example.demo.controller;

import com.example.demo.entity.*;
import com.example.demo.security.JwtUtils;
import com.example.demo.service.LetterService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/letters")
public class LetterController {

    @Autowired
    private LetterService letterService;

    @Autowired
    private JwtUtils jwtUtils;

    private final String UPLOAD_DIR = "uploads/";

    public LetterController() {
        File dir = new File(UPLOAD_DIR);
        if (!dir.exists()) {
            dir.mkdirs();
        }
    }

    private String saveFile(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) return null;
        String filename = UUID.randomUUID().toString() + "_" + file.getOriginalFilename();
        Path path = Paths.get(UPLOAD_DIR + filename);
        Files.write(path, file.getBytes());
        return "/uploads/" + filename; // URL path mapping needed in config
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials) {
        try {
            String requestedRole = credentials.get("role");
            LetterAccess access = letterService.login(credentials.get("username"), credentials.get("password"));
            if (access != null) {
                String effectiveRole = access.getRole();
                if ("ALL".equalsIgnoreCase(effectiveRole) && requestedRole != null && !requestedRole.isEmpty() && !"ALL".equalsIgnoreCase(requestedRole)) {
                    effectiveRole = requestedRole;
                }
                String token = jwtUtils.generateToken(access.getUsername(), effectiveRole);
                return ResponseEntity.ok(Map.of(
                        "success", true,
                        "token", token,
                        "username", access.getUsername(),
                        "role", effectiveRole
                ));
            } else {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invalid Username or Password"));
            }
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    // --- Official Dashboard Endpoints ---

    // ✅ Returns only PENDING users that the caller's role is authorized to approve
    @GetMapping("/pending-approvals")
    @PreAuthorize("hasAnyRole('OS','MO','ADMIN')")
    public ResponseEntity<?> getPendingApprovals() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String callerRole = auth.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "");
        return ResponseEntity.ok(Map.of("success", true, "data", letterService.getPendingUsersByRoles(callerRole)));
    }

    @GetMapping("/pending")
    public ResponseEntity<List<LetterAccess>> getPendingUsers() {
        return ResponseEntity.ok(letterService.getPendingUsers());
    }

    @GetMapping("/granted")
    public ResponseEntity<List<LetterAccess>> getGrantedUsers() {
        return ResponseEntity.ok(letterService.getGrantedUsers());
    }

    // ✅ Approve a registration — enforced by hierarchy in service layer
    @PostMapping("/approve-user/{id}")
    @PreAuthorize("hasAnyRole('OS','MO','ADMIN')")
    public ResponseEntity<?> approveUser(@PathVariable Long id) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String callerRole = auth.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "");
            String callerUsername = auth.getName();
            LetterAccess approved = letterService.approveUser(id, callerRole, callerUsername);
            return ResponseEntity.ok(Map.of("success", true, "message", "User approved successfully", "username", approved.getUsername()));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    // ✅ Reject a registration — enforced by hierarchy in service layer
    @PostMapping("/reject-user/{id}")
    @PreAuthorize("hasAnyRole('OS','MO','ADMIN')")
    public ResponseEntity<?> rejectUser(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String callerRole = auth.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "");
            String callerUsername = auth.getName();
            String reason = payload.getOrDefault("reason", "No reason provided");
            LetterAccess rejected = letterService.rejectUser(id, callerRole, callerUsername, reason);
            return ResponseEntity.ok(Map.of("success", true, "message", "User rejected", "username", rejected.getUsername()));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    /**
     * Registers a new Letters department user.
     * Accessible by anyone (permitAll) to request registration.
     */
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> payload) {
        try {
            LetterAccess saved = letterService.register(
                payload.get("username"), payload.get("password"), payload.get("role"),
                payload.get("name"), payload.get("section"), payload.get("email"), payload.get("phone")
            );
            return ResponseEntity.ok(Map.of("success", true, "message", "Registration submitted. Awaiting approval from your higher official.", "username", saved.getUsername()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        try {
            letterService.updateStatus(id, payload.get("status"));
            return ResponseEntity.ok(Map.of("success", true, "message", "Status updated"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PutMapping("/toggle-pause/{id}")
    public ResponseEntity<?> togglePause(@PathVariable Long id) {
        try {
            letterService.togglePause(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Pause toggled"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @DeleteMapping("/remove/{id}")
    public ResponseEntity<?> removeUser(@PathVariable Long id) {
        try {
            letterService.removeUser(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "User removed"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    // --- Core Workflow Endpoints (JWT Role Enforced via @PreAuthorize) ---

    @PreAuthorize("hasRole('CLERK')")
    @PostMapping("/create")
    public ResponseEntity<?> createLetter(
            @RequestParam(value = "letterNo", required = false) String letterNo,
            @RequestParam(value = "date", required = false) @org.springframework.format.annotation.DateTimeFormat(pattern="dd-MM-yyyy") java.time.LocalDate date,
            @RequestParam("subject") String subject,
            @RequestParam(value = "receivedFromAddress", required = false) String receivedFromAddress,
            @RequestParam(value = "referenceNo", required = false) String referenceNo,
            @RequestParam(value = "referenceDate", required = false) @org.springframework.format.annotation.DateTimeFormat(pattern="dd-MM-yyyy") java.time.LocalDate referenceDate,
            @RequestParam(value = "remarks", required = false) String remarks,
            @RequestParam(value = "receiverAddress", required = false) String receiverAddress,
            @RequestParam(value = "copyToAddress", required = false) String copyToAddress,
            @RequestParam(value = "suggestedDepartment", required = false) String suggestedDepartment,
            @RequestParam(value = "letterType", required = false) String letterType,
            @RequestParam(value = "priority", required = false) String priority,
            @RequestParam(value = "suggestedReplyDraft", required = false) String suggestedReplyDraft,
            @RequestParam("username") String username,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "photo", required = false) MultipartFile photo) {
        try {
            HospitalLetter letter = new HospitalLetter();
            letter.setLetterNo(letterNo);
            if (date != null) {
                letter.setDate(date);
            }
            letter.setSubject(subject);
            letter.setReceivedFromAddress(receivedFromAddress);
            letter.setReferenceNo(referenceNo);
            if (referenceDate != null) {
                letter.setReferenceDate(referenceDate);
            }
            letter.setRemarks(remarks);
            letter.setReceiverAddress(receiverAddress);
            letter.setCopyToAddress(copyToAddress);
            letter.setSuggestedDepartment(suggestedDepartment);
            letter.setLetterType(letterType);
            letter.setPriority(priority);
            letter.setSuggestedReplyDraft(suggestedReplyDraft);
            
            letter.setUploadedFileUrl(saveFile(file));
            letter.setPhotoUrl(saveFile(photo));

            HospitalLetter created = letterService.createLetter(letter, username);
            return ResponseEntity.ok(Map.of("success", true, "data", created));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PreAuthorize("hasAnyRole('CLERK','ALL','ADMIN')")
    @PatchMapping("/{id}/forward-os")
    public ResponseEntity<?> forwardToOs(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        try {
            return ResponseEntity.ok(Map.of("success", true, "data", letterService.forwardToOs(id, payload.get("username"))));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PreAuthorize("hasAnyRole('OS','ALL','ADMIN')")
    @PatchMapping("/{id}/assign")
    public ResponseEntity<?> assignAssistant(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        try {
            return ResponseEntity.ok(Map.of("success", true, "data", 
                letterService.assignAssistant(id, payload.get("assignedAssistant"), payload.get("remarks"), payload.get("username"))));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PreAuthorize("hasAnyRole('ASSISTANT_A1','ASSISTANT_A2','ASSISTANT_A3','ASSISTANT_A4','ALL','ADMIN')")
    @PostMapping("/{id}/draft")
    public ResponseEntity<?> saveDraftReply(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        try {
            ReplyLetter reply = new ReplyLetter();
            reply.setSection((String) payload.get("section"));
            reply.setReceiverAddress((String) payload.get("receiverAddress"));
            reply.setCopyTo((String) payload.get("copyTo"));
            
            java.util.List<java.util.Map<String, String>> emailCopiesMap = (java.util.List<java.util.Map<String, String>>) payload.get("emailCopies");
            java.util.List<EmailRecipient> emailCopies = new java.util.ArrayList<>();
            if (emailCopiesMap != null) {
                for (java.util.Map<String, String> ecMap : emailCopiesMap) {
                    EmailRecipient ec = new EmailRecipient();
                    ec.setName(ecMap.get("name"));
                    ec.setDesignation(ecMap.get("designation"));
                    ec.setEmail(ecMap.get("email"));
                    emailCopies.add(ec);
                }
            }
            reply.setEmailCopies(emailCopies);

            reply.setSubject((String) payload.get("subject"));
            reply.setRegarding((String) payload.get("regarding"));
            reply.setReference((String) payload.get("reference"));
            reply.setBodyContent((String) payload.get("bodyContent"));
            reply.setTemplateModel((String) payload.get("templateModel"));
            reply.setSignatureUrl((String) payload.get("signatureUrl"));

            boolean forward = payload.containsKey("forward") && (Boolean) payload.get("forward");
            return ResponseEntity.ok(Map.of("success", true, "data", letterService.saveDraftReply(id, reply, (String) payload.get("username"), forward)));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PreAuthorize("hasAnyRole('OS','ALL','ADMIN')")
    @PatchMapping("/{id}/forward-mo")
    public ResponseEntity<?> forwardToMo(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        try {
            return ResponseEntity.ok(Map.of("success", true, "data", letterService.forwardToMo(id, payload.get("username"))));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PreAuthorize("hasAnyRole('MO','ALL','ADMIN')")
    @PatchMapping("/{id}/approve")
    public ResponseEntity<?> moApprove(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        try {
            String moRemarks = (String) payload.get("moRemarks");
            boolean approved = (Boolean) payload.get("approved");
            String username = (String) payload.get("username");
            return ResponseEntity.ok(Map.of("success", true, "data", letterService.moApprove(id, moRemarks, approved, username)));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PreAuthorize("hasAnyRole('ASSISTANT_A1','ASSISTANT_A2','ASSISTANT_A3','ASSISTANT_A4','FORWARDER','DISPATCHER','ALL','ADMIN')")
    @PostMapping(value = "/{id}/dispatch", consumes = {"multipart/form-data"})
    public ResponseEntity<?> dispatchLetter(
            @PathVariable Long id,
            @RequestParam("mode") String mode,
            @RequestParam("receiver") String receiver,
            @RequestParam(value = "trackingNo", required = false) String trackingNo,
            @RequestParam("username") String username,
            @RequestParam(value = "pdf", required = false) MultipartFile pdfFile) {
        try {
            Dispatch dispatch = new Dispatch();
            dispatch.setMode(mode);
            dispatch.setReceiver(receiver);
            dispatch.setTrackingNo(trackingNo);
            return ResponseEntity.ok(Map.of("success", true, "data", letterService.dispatchLetter(id, dispatch, username, pdfFile)));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getAllLetters(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestParam(value = "role", required = false) String queryRole) {
        String effectiveRole = "ALL";
        String effectiveUsername = null;

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            if (jwtUtils.validateToken(token)) {
                effectiveRole = jwtUtils.getRoleFromToken(token);
                effectiveUsername = jwtUtils.getUsernameFromToken(token);
            }
        }

        // Allow query param override only for ALL / ADMIN caller
        if (("ALL".equalsIgnoreCase(effectiveRole) || "ADMIN".equalsIgnoreCase(effectiveRole))
                && queryRole != null && !queryRole.isEmpty() && !"ALL".equalsIgnoreCase(queryRole)) {
            effectiveRole = queryRole;
        }

        return ResponseEntity.ok(Map.of("success", true, "data", letterService.getLettersForRole(effectiveRole, effectiveUsername)));
    }
    
    @GetMapping("/{id}/reply")
    public ResponseEntity<?> getReply(@PathVariable Long id) {
        return ResponseEntity.ok(Map.of("success", true, "data", letterService.getReplyByLetterId(id).orElse(null)));
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<?> getHistory(@PathVariable Long id) {
        return ResponseEntity.ok(Map.of("success", true, "data", letterService.getHistory(id)));
    }

    // Smart AI Mock Endpoint
    @PostMapping("/ai-suggest")
    public ResponseEntity<?> suggestSubject(@RequestBody Map<String, String> payload) {
        String keywords = payload.get("keywords");
        String lang = payload.get("language"); // "EN" or "TA"
        String suggested = "";
        
        if (keywords == null) keywords = "";
        
        if ("TA".equalsIgnoreCase(lang)) {
            if (keywords.toLowerCase().contains("ups") || keywords.toLowerCase().contains("repair")) {
                suggested = "பழுதடைந்த UPS இயந்திரத்தை பழுது பார்ப்பது - தொடர்பாக.";
            } else {
                suggested = "கோரிக்கை கடிதம் - தொடர்பாக.";
            }
        } else {
            if (keywords.toLowerCase().contains("ups") || keywords.toLowerCase().contains("repair")) {
                suggested = "Repair of damaged UPS machine - Regarding.";
            } else {
                suggested = "Request regarding " + keywords + ".";
            }
        }
        return ResponseEntity.ok(Map.of("success", true, "suggestion", suggested));
    }

    @PostMapping("/ai-suggest-body")
    public ResponseEntity<?> suggestBody(@RequestBody Map<String, String> payload) {
        String keywords = payload.get("keywords");
        String lang = payload.get("language");
        String suggested = "";
        
        if (keywords == null) keywords = "";
        
        if ("TA".equalsIgnoreCase(lang)) {
            suggested = "பார்வைக்குரிய கடிதத்தின்படி, தகுந்த நடவடிக்கைகள் எடுக்கப்பட்டுள்ளன என்பதை தெரிவித்துக் கொள்கிறோம். மேற்கொண்டு விவரங்களுக்கு எங்களை தொடர்பு கொள்ளவும்.";
        } else {
            suggested = "With reference to the subject cited above, we would like to inform you that necessary actions have been initiated regarding " + keywords + ".\n\nPlease find the enclosed documents for your reference.\n\nThank you.";
        }
        return ResponseEntity.ok(Map.of("success", true, "suggestion", suggested));
    }

    @PostMapping(value = "/ai-ocr-read", consumes = {"multipart/form-data"})
    public ResponseEntity<?> readOcr(@RequestParam("file") MultipartFile file) {
        try {
            // In a real scenario, we would send 'file.getBytes()' to an OCR engine/LLM
            // For this mock implementation, we return a structured payload simulating AI extraction
            String filename = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
            
            Map<String, String> extractedData = new java.util.HashMap<>();
            if (filename.contains("cleaning")) {
                extractedData.put("senderAddress", "Government Hospital Cuddalore");
                extractedData.put("subject", "Cleaning contract renewal request");
                extractedData.put("referenceNo", "7926/P1/2026");
                extractedData.put("referenceDate", "23-05-2026");
                extractedData.put("receiverAddress", "The Dean, GH Cuddalore");
                extractedData.put("copyToAddress", "District Collector, Cuddalore");
                extractedData.put("remarks", "Cleaning, Contract, Renewal");
                extractedData.put("suggestedDepartment", "ASSISTANT_A2");
                extractedData.put("letterType", "Request");
                extractedData.put("priority", "Normal");
            } else {
                extractedData.put("senderAddress", "Auto Detected Sender Address");
                extractedData.put("subject", "Auto Detected Subject from OCR");
                extractedData.put("referenceNo", "AUTO/REF/2026");
                extractedData.put("referenceDate", "23-05-2026");
                extractedData.put("receiverAddress", "The Dean, Hospital");
                extractedData.put("copyToAddress", "-");
                extractedData.put("remarks", "Auto Extracted");
                extractedData.put("suggestedDepartment", "ASSISTANT_A1");
                extractedData.put("letterType", "General");
                extractedData.put("priority", "Normal");
            }
            return ResponseEntity.ok(Map.of("success", true, "data", extractedData));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }
}

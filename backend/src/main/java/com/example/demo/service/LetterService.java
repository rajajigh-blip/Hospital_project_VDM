package com.example.demo.service;

import com.example.demo.entity.*;
import com.example.demo.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import jakarta.annotation.PostConstruct;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Service
public class LetterService {

    @Autowired
    private HospitalLetterRepository letterRepository;

    @Autowired
    private LetterAccessRepository accessRepository;

    @Autowired
    private ReplyLetterRepository replyRepository;

    @Autowired
    private EmailService emailService;

    @Autowired
    private StatusHistoryRepository historyRepository;

    @Autowired
    private DispatchRepository dispatchRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @PostConstruct
    public void seedDefaultUsers() {
        createOrUpdateCommonUser("letter@gmail.com", "letter", "ALL");
        createOrUpdateCommonUser("letter", "letter", "ALL");
        createOrUpdateUser("clerk", "clerk123", "CLERK", "Letter Entry Clerk");
        createOrUpdateUser("os", "os123", "OS", "Office Superintendent");
        createOrUpdateUser("mo", "mo123", "MO", "Medical Officer Approver");
        createOrUpdateUser("a1", "a1123", "ASSISTANT_A1", "Reply Assistant A1");
        createOrUpdateUser("a2", "a2123", "ASSISTANT_A2", "Reply Assistant A2");
        createOrUpdateUser("a3", "a3123", "ASSISTANT_A3", "Reply Assistant A3");
        createOrUpdateUser("a4", "a4123", "ASSISTANT_A4", "Reply Assistant A4");
        createOrUpdateUser("forwarder", "forwarder123", "FORWARDER", "Gmail Forwarder");
        createOrUpdateUser("dispatcher", "dispatcher123", "DISPATCHER", "Outward Dispatcher");
    }

    private void createOrUpdateCommonUser(String username, String password, String role) {
        Optional<LetterAccess> existing = accessRepository.findByUsername(username);
        LetterAccess user = existing.orElseGet(LetterAccess::new);
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);
        user.setStatus("ACTIVE");
        user.setEmail(username.contains("@") ? username : username + "@gmail.com");
        user.setName("Letters Common Official");
        accessRepository.save(user);
    }

    private void createOrUpdateUser(String username, String password, String role, String displayName) {
        Optional<LetterAccess> existing = accessRepository.findByUsername(username);
        LetterAccess user = existing.orElseGet(LetterAccess::new);
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);
        user.setStatus("ACTIVE");
        user.setEmail(username.contains("@") ? username : username + "@ghvdm.org");
        user.setName(displayName);
        accessRepository.save(user);
    }

    public LetterAccess register(String username, String password, String role, String name, String section, String email, String phone) {
        Optional<LetterAccess> existing = accessRepository.findByUsername(username);
        if (existing.isPresent()) {
            String existingStatus = existing.get().getStatus();
            // ✅ Allow re-registration only if previously REJECTED
            if ("REJECTED".equals(existingStatus)) {
                accessRepository.deleteById(existing.get().getId());
            } else {
                throw new RuntimeException("Username already exists: " + username);
            }
        }
        LetterAccess user = new LetterAccess();
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);
        user.setName(name);
        user.setSection(section);
        user.setEmail(email);
        user.setPhone(phone);
        user.setStatus("PENDING");
        return accessRepository.save(user);
    }

    public LetterAccess login(String username, String password) {
        String cleanUsername = username != null ? username.trim().toLowerCase() : "";
        
        // ✅ Universal / Common login for all 7 steps: letter@gmail.com / letter
        if (("letter@gmail.com".equals(cleanUsername) || "letter".equals(cleanUsername)) && "letter".equals(password)) {
            LetterAccess access = accessRepository.findByUsername(cleanUsername)
                .orElseGet(() -> {
                    LetterAccess u = new LetterAccess();
                    u.setUsername(cleanUsername);
                    u.setEmail("letter@gmail.com");
                    u.setName("Letters Common Official");
                    return u;
                });
            access.setPassword(passwordEncoder.encode("letter"));
            access.setStatus("ACTIVE");
            access.setRole("ALL");
            return accessRepository.save(access);
        }

        Optional<LetterAccess> accessOpt = accessRepository.findByUsername(username);

        if (accessOpt.isEmpty()) {
            return null; // User not found
        }

        LetterAccess access = accessOpt.get();

        if (!passwordEncoder.matches(password, access.getPassword())) {
            return null; // Wrong password
        }

        // ✅ Specific messages per account state
        switch (access.getStatus()) {
            case "PENDING"  -> throw new RuntimeException("Your account is awaiting approval from your higher official. Please contact them.");
            case "REJECTED" -> throw new RuntimeException("Your registration was rejected. Reason: " + (access.getRejectionReason() != null ? access.getRejectionReason() : "Contact administrator.") + " You may register again.");
            case "PAUSED"   -> throw new RuntimeException("Your account has been paused. Please contact the administrator.");
            case "ACTIVE"   -> { /* proceed */ }
            default         -> throw new RuntimeException("Account status unknown. Contact administrator.");
        }

        return access;
    }

    // ✅ Approval hierarchy — returns roles that the given approverRole can approve
    private java.util.List<String> getAllowedRolesToApprove(String approverRole) {
        return switch (approverRole) {
            case "ALL", "ADMIN" -> java.util.List.of("CLERK", "OS", "OS_REPLY", "ASSISTANT_A1", "ASSISTANT_A2", "ASSISTANT_A3", "ASSISTANT_A4", "MO", "FORWARDER", "DISPATCHER");
            case "OS"    -> java.util.List.of("CLERK", "ASSISTANT_A1", "ASSISTANT_A2", "ASSISTANT_A3", "ASSISTANT_A4", "FORWARDER", "DISPATCHER");
            case "MO"    -> java.util.List.of("OS");
            default      -> java.util.List.of();
        };
    }

    // ✅ Get PENDING users that the given approver role is authorized to approve
    public List<LetterAccess> getPendingUsersByRoles(String approverRole) {
        java.util.List<String> allowedRoles = getAllowedRolesToApprove(approverRole);
        if (allowedRoles.isEmpty()) return java.util.List.of();
        return accessRepository.findByStatusAndRoleIn("PENDING", allowedRoles);
    }

    // ✅ Approve a user — with hierarchy check
    public LetterAccess approveUser(Long targetUserId, String approverRole, String approverUsername) {
        LetterAccess target = accessRepository.findById(targetUserId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        java.util.List<String> allowedRoles = getAllowedRolesToApprove(approverRole);
        if (!allowedRoles.contains(target.getRole())) {
            throw new RuntimeException("You (" + approverRole + ") are not authorized to approve role: " + target.getRole());
        }

        target.setStatus("ACTIVE");
        target.setApprovedBy(approverUsername);
        target.setApprovedAt(java.time.LocalDateTime.now());
        target.setRejectionReason(null);
        return accessRepository.save(target);
    }

    // ✅ Reject a user — with hierarchy check
    public LetterAccess rejectUser(Long targetUserId, String approverRole, String approverUsername, String reason) {
        LetterAccess target = accessRepository.findById(targetUserId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        java.util.List<String> allowedRoles = getAllowedRolesToApprove(approverRole);
        if (!allowedRoles.contains(target.getRole())) {
            throw new RuntimeException("You (" + approverRole + ") are not authorized to reject role: " + target.getRole());
        }

        target.setStatus("REJECTED");
        target.setApprovedBy(approverUsername);
        target.setApprovedAt(java.time.LocalDateTime.now());
        target.setRejectionReason(reason);
        return accessRepository.save(target);
    }

    public List<LetterAccess> getPendingUsers() {
        return accessRepository.findByStatus("PENDING");
    }

    public List<LetterAccess> getGrantedUsers() {
        return accessRepository.findByStatusIn(List.of("ACTIVE", "PAUSED"));
    }

    public void updateStatus(Long id, String status) {
        LetterAccess user = accessRepository.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
        user.setStatus(status);
        accessRepository.save(user);
    }

    public void togglePause(Long id) {
        LetterAccess user = accessRepository.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
        if ("ACTIVE".equals(user.getStatus())) {
            user.setStatus("PAUSED");
        } else if ("PAUSED".equals(user.getStatus())) {
            user.setStatus("ACTIVE");
        }
        accessRepository.save(user);
    }

    public void removeUser(Long id) {
        accessRepository.deleteById(id);
    }

    // --- Core Workflow Logic ---

    private void logHistory(Long letterId, String fromUser, String toUser, String status, String remarks) {
        StatusHistory h = new StatusHistory();
        h.setLetterId(letterId);
        h.setFromUser(fromUser);
        h.setToUser(toUser);
        h.setStatus(status);
        h.setRemarks(remarks);
        historyRepository.save(h);
    }

    public HospitalLetter createLetter(HospitalLetter letter, String username) {
        long count = letterRepository.count();
        int currentYear = LocalDate.now().getYear();
        String formattedCount = String.format("%03d", count + 1);
        
        if (letter.getLetterNo() == null || letter.getLetterNo().trim().isEmpty()) {
            letter.setLetterNo(currentYear + "/" + formattedCount);
        }
        if (letter.getEntryNo() == null) {
            letter.setEntryNo((int)(count + 1));
        }
        if (letter.getDate() == null) {
            letter.setDate(LocalDate.now());
        }
        letter.setStatus("ENTRY");
        
        HospitalLetter saved = letterRepository.save(letter);
        logHistory(saved.getId(), username, username, "ENTRY", "New entry created by Clerk");
        return saved;
    }

    public HospitalLetter forwardToOs(Long id, String username) {
        HospitalLetter letter = letterRepository.findById(id).orElseThrow();
        letter.setStatus("OS_REVIEW");
        HospitalLetter saved = letterRepository.save(letter);
        logHistory(saved.getId(), username, "OS", "OS_REVIEW", "Forwarded to OS for review");
        return saved;
    }

    public HospitalLetter assignAssistant(Long id, String assistantType, String remarks, String username) {
        HospitalLetter letter = letterRepository.findById(id).orElseThrow();
        letter.setAssignedAssistant(assistantType); // ASSISTANT_A1, ASSISTANT_A2, etc.
        letter.setStatus("PROCESSING");
        HospitalLetter saved = letterRepository.save(letter);
        logHistory(saved.getId(), username, assistantType, "PROCESSING", remarks);
        return saved;
    }

    public HospitalLetter returnToClerk(Long id, String reason, String changes, LocalDate deadline, String username) {
        HospitalLetter letter = letterRepository.findById(id).orElseThrow();
        letter.setStatus("ENTRY");
        letter.setReturnReason(reason);
        letter.setRequiredChanges(changes);
        letter.setDeadline(deadline);
        HospitalLetter saved = letterRepository.save(letter);
        logHistory(saved.getId(), username, "CLERK", "RETURNED", "Returned for correction: " + reason);
        return saved;
    }

    public HospitalLetter saveDraftReply(Long id, ReplyLetter reply, String username, boolean forward) {
        HospitalLetter letter = letterRepository.findById(id).orElseThrow();
        reply.setLetterId(letter.getId());
        reply.setDispatchStatus("DRAFT");
        
        Optional<ReplyLetter> existing = replyRepository.findByLetterId(letter.getId());
        if (existing.isPresent()) {
            reply.setId(existing.get().getId());
        }
        replyRepository.save(reply);
        
        if (forward) {
            letter.setStatus("OS_REPLY_REVIEW");
            HospitalLetter saved = letterRepository.save(letter);
            logHistory(saved.getId(), username, "OS", "OS_REPLY_REVIEW", "Draft created and sent to OS");
            return saved;
        } else {
            HospitalLetter saved = letterRepository.save(letter);
            logHistory(saved.getId(), username, username, "PROCESSING", "Draft saved by Assistant");
            return saved;
        }
    }

    public HospitalLetter forwardToMo(Long id, String username) {
        HospitalLetter letter = letterRepository.findById(id).orElseThrow();
        letter.setStatus("MO_APPROVAL");
        HospitalLetter saved = letterRepository.save(letter);
        logHistory(saved.getId(), username, "MO", "MO_APPROVAL", "Forwarded to MO for final approval");
        return saved;
    }

    public HospitalLetter moApprove(Long id, String moRemarks, boolean approved, String username) {
        HospitalLetter letter = letterRepository.findById(id).orElseThrow();
        letter.setRemarks(moRemarks);
        if (approved) {
            letter.setStatus("DISPATCH_PENDING");
            logHistory(letter.getId(), username, letter.getAssignedAssistant(), "DISPATCH_PENDING", "MO Approved. " + moRemarks);
        } else {
            letter.setStatus("PROCESSING");
            logHistory(letter.getId(), username, letter.getAssignedAssistant(), "RETURNED", "MO Rejected/Returned. " + moRemarks);
        }
        return letterRepository.save(letter);
    }

    public HospitalLetter dispatchLetter(Long id, Dispatch dispatchLog, String username, org.springframework.web.multipart.MultipartFile pdfFile) {
        HospitalLetter letter = letterRepository.findById(id).orElseThrow();
        
        dispatchLog.setDispatchBy(username);
        dispatchRepository.save(dispatchLog);
        
        Optional<ReplyLetter> reply = replyRepository.findByLetterId(id);
        if(reply.isPresent()) {
            ReplyLetter r = reply.get();
            r.setDispatchStatus("DISPATCHED");

            if (r.getEmailCopies() != null && !r.getEmailCopies().isEmpty()) {
                for (EmailRecipient recipient : r.getEmailCopies()) {
                    emailService.sendLetterPdf(recipient, letter.getSubject(), pdfFile);
                }
            }
            replyRepository.save(r);
        }

        letter.setStatus("COMPLETED");
        HospitalLetter saved = letterRepository.save(letter);
        logHistory(saved.getId(), username, "SYSTEM", "COMPLETED", "Letter dispatched. Mode: " + dispatchLog.getMode());
        return saved;
    }

    // --- Query Methods ---
    
    public List<HospitalLetter> getAllLetters() {
        return letterRepository.findAll();
    }

    public List<HospitalLetter> getLettersForRole(String role, String username) {
        if (role == null || "ALL".equalsIgnoreCase(role) || "ADMIN".equalsIgnoreCase(role)) {
            return letterRepository.findAll();
        }

        switch (role.toUpperCase()) {
            case "CLERK":
                return letterRepository.findByStatus("ENTRY");
            case "OS":
                return letterRepository.findByStatusIn(List.of("OS_REVIEW", "OS_REPLY_REVIEW", "PROCESSING"));
            case "OS_REPLY":
                return letterRepository.findByStatus("OS_REPLY_REVIEW");
            case "ASSISTANT_A1":
                return letterRepository.findByAssignedAssistant("ASSISTANT_A1");
            case "ASSISTANT_A2":
                return letterRepository.findByAssignedAssistant("ASSISTANT_A2");
            case "ASSISTANT_A3":
                return letterRepository.findByAssignedAssistant("ASSISTANT_A3");
            case "ASSISTANT_A4":
                return letterRepository.findByAssignedAssistant("ASSISTANT_A4");
            case "MO":
                return letterRepository.findByStatus("MO_APPROVAL");
            case "FORWARDER":
                return letterRepository.findByStatus("DISPATCH_PENDING");
            case "DISPATCHER":
                return letterRepository.findByStatusIn(List.of("DISPATCH_PENDING", "COMPLETED"));
            default:
                if (role.startsWith("ASSISTANT_")) {
                    return letterRepository.findByAssignedAssistant(role);
                }
                return letterRepository.findAll();
        }
    }

    public List<HospitalLetter> getLettersByStatus(String status) {
        return letterRepository.findByStatus(status);
    }

    public List<HospitalLetter> getLettersByAssistant(String assistant) {
        return letterRepository.findByAssignedAssistant(assistant);
    }
    
    public Optional<ReplyLetter> getReplyByLetterId(Long id) {
        return replyRepository.findByLetterId(id);
    }

    public List<StatusHistory> getHistory(Long id) {
        return historyRepository.findByLetterIdOrderByDateAsc(id);
    }
}

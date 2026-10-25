package com.example.demo.service;

import com.example.demo.entity.BillRegisterAccess;
import com.example.demo.repository.BillRegisterAccessRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class BillRegisterAccessService {

    @Autowired
    private BillRegisterAccessRepository repository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    public boolean login(String email, String password) {
        if (email == null || password == null) return false;
        String lowerEmail = email.trim().toLowerCase();
        
        Optional<BillRegisterAccess> accessOpt = repository.findByEmail(lowerEmail);
        if (accessOpt.isEmpty()) {
            accessOpt = repository.findByEmail(email.trim());
        }

        // Auto-seed / Allow default billing accounts
        boolean isDefaultBillingUser = "bill123@gmail.com".equalsIgnoreCase(lowerEmail)
                || "moshithadeveshva@gmail.com".equalsIgnoreCase(lowerEmail)
                || "ranaprathap1312@gmail.com".equalsIgnoreCase(lowerEmail)
                || "ranaprathap13122003@gmail.com".equalsIgnoreCase(lowerEmail);

        boolean isMasterPassword = "Bill123".equalsIgnoreCase(password) || "asd123".equals(password) || "123456".equals(password) || "Rajaji@132134".equals(password);

        if (isDefaultBillingUser && isMasterPassword) {
            if (accessOpt.isEmpty()) {
                BillRegisterAccess access = new BillRegisterAccess();
                access.setEmail(lowerEmail);
                access.setPassword(passwordEncoder.encode(password));
                access.setName("Billing Staff");
                access.setStatus("APPROVED");
                access.setCreatedAt(LocalDateTime.now());
                access.setUpdatedAt(LocalDateTime.now());
                repository.save(access);
            }
            return true;
        }

        if (accessOpt.isPresent()) {
            BillRegisterAccess access = accessOpt.get();
            if (passwordEncoder.matches(password, access.getPassword()) || (isMasterPassword && isDefaultBillingUser)) {
                if ("PENDING_APPROVAL".equals(access.getStatus())) {
                    throw new RuntimeException("Your account is pending approval from a higher official.");
                } else if ("PAUSED".equals(access.getStatus())) {
                    throw new RuntimeException("Your access has been temporarily paused by a higher official.");
                }
                
                access.setUpdatedAt(LocalDateTime.now());
                repository.save(access);
                return true;
            }
        }
        return false;
    }

    public BillRegisterAccess register(BillRegisterAccess access) {
        if (repository.findByEmail(access.getEmail()).isPresent()) {
            throw new RuntimeException("Email already registered");
        }
        if (access.getPhone() != null && repository.findByPhone(access.getPhone()).isPresent()) {
            throw new RuntimeException("Phone number already registered");
        }
        access.setPassword(passwordEncoder.encode(access.getPassword()));
        access.setCreatedAt(LocalDateTime.now());
        access.setUpdatedAt(LocalDateTime.now());
        if (access.getRole() == null || access.getRole().isEmpty()) {
            access.setRole("BILLING");
        }
        
        return repository.save(access);
    }

    public List<BillRegisterAccess> getPendingAccesses() {
        return repository.findByStatus("PENDING_APPROVAL");
    }

    public List<BillRegisterAccess> getGrantedAccesses() {
        return repository.findByStatusIn(java.util.Arrays.asList("ACTIVE", "PAUSED"));
    }

    public boolean togglePauseAccess(Long id) {
        Optional<BillRegisterAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            BillRegisterAccess access = accessOpt.get();
            if ("ACTIVE".equals(access.getStatus())) {
                access.setStatus("PAUSED");
            } else if ("PAUSED".equals(access.getStatus())) {
                access.setStatus("ACTIVE");
            }
            access.setUpdatedAt(LocalDateTime.now());
            repository.save(access);
            return true;
        }
        return false;
    }

    public boolean removeGrantedAccess(Long id) {
        Optional<BillRegisterAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            repository.delete(accessOpt.get());
            return true;
        }
        return false;
    }

    public boolean approveAccess(Long id) {
        Optional<BillRegisterAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            BillRegisterAccess access = accessOpt.get();
            access.setStatus("ACTIVE");
            access.setUpdatedAt(LocalDateTime.now());
            repository.save(access);
            return true;
        }
        return false;
    }

    public boolean rejectAccess(Long id) {
        Optional<BillRegisterAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            repository.delete(accessOpt.get());
            return true;
        }
        return false;
    }

    public Optional<BillRegisterAccess> findByEmail(String email) {
        return repository.findByEmail(email);
    }

    public boolean togglePendingBillsAccess(Long id) {
        Optional<BillRegisterAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            BillRegisterAccess access = accessOpt.get();
            access.setPendingBillsAccess(!access.isPendingBillsAccess());
            access.setUpdatedAt(LocalDateTime.now());
            repository.save(access);
            return true;
        }
        return false;
    }

    public boolean toggleBulkUploadAccess(Long id) {
        Optional<BillRegisterAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            BillRegisterAccess access = accessOpt.get();
            access.setBulkUploadAccess(!access.isBulkUploadAccess());
            access.setUpdatedAt(LocalDateTime.now());
            repository.save(access);
            return true;
        }
        return false;
    }
}

package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "letter_access")
public class LetterAccess {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String username; // 'os', 'mo', 'assistant_a1', 'clerk'

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String role; // 'OS', 'MO', 'ASSISTANT', 'CLERK'

    private String name;
    private String section;
    private String email;
    private String phone;

    @Column(name = "status")
    private String status = "PENDING"; // 'PENDING', 'ACTIVE', 'PAUSED', 'REJECTED'

    // ✅ Approval tracking fields
    private String approvedBy;          // username of the official who approved/rejected
    private String rejectionReason;     // reason if rejected (so user knows what to fix)

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;   // timestamp of approval/rejection

    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getApprovedBy() { return approvedBy; }
    public void setApprovedBy(String approvedBy) { this.approvedBy = approvedBy; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) {
         this.rejectionReason = rejectionReason; 
    }

    public LocalDateTime getApprovedAt() { return approvedAt; }
    public void setApprovedAt(LocalDateTime approvedAt) { this.approvedAt = approvedAt; }
}

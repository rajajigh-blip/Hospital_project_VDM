package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "discharge_officers")
public class DischargeOfficer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ward_name", nullable = true)
    private String wardName;

    @Column(name = "staff_nurse_name", nullable = true)
    private String staffNurseName;

    @Column(name = "officer_name", nullable = false)
    private String officerName;

    @Column(name = "mobile_number", nullable = false, unique = true)
    private String mobileNumber;

    @Column(name = "password", nullable = false)
    private String password;

    @Column(name = "status", nullable = false)
    private String status; // APPROVED, PENDING, REJECTED

    @Column(name = "role", nullable = false)
    private String role; // DISCHARGE_ONLY

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    public DischargeOfficer() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getWardName() { return wardName; }
    public void setWardName(String wardName) { this.wardName = wardName; }

    public String getStaffNurseName() { return staffNurseName; }
    public void setStaffNurseName(String staffNurseName) { this.staffNurseName = staffNurseName; }

    public String getOfficerName() { return officerName; }
    public void setOfficerName(String officerName) { this.officerName = officerName; }

    public String getMobileNumber() { return mobileNumber; }
    public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}

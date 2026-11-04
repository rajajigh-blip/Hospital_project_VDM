package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "ward_medical_officer_requisitions")
public class WardMedicalOfficerRequisition {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reference_no", nullable = false, unique = true)
    private String referenceNo;

    @Column(name = "requirement_type", nullable = false)
    private String requirementType;

    @Column(name = "ward_name")
    private String wardName;

    @Column(name = "doctor_name")
    private String doctorName;

    @Column(name = "category")
    private String category;

    @Column(name = "items_json", columnDefinition = "TEXT")
    private String itemsJson;

    @Column(name = "uploaded_file_name", length = 500)
    private String uploadedFileName;

    @Column(name = "uploaded_file_data", columnDefinition = "TEXT")
    private String uploadedFileData;

    @Column(name = "requirement_date")
    private String requirementDate;

    @Column(name = "is_locked")
    private Boolean isLocked = false;

    @Column(name = "full_payload_json", columnDefinition = "TEXT")
    private String fullPayloadJson;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @Column(name = "workflow_status")
    private String workflowStatus = "SAVED";

    @Column(name = "forwarded_to_pharmacist")
    private Boolean forwardedToPharmacist = false;

    @Column(name = "created_at", columnDefinition = "TIMESTAMP WITH TIME ZONE")
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", columnDefinition = "TIMESTAMP WITH TIME ZONE")
    private OffsetDateTime updatedAt;

    @PrePersist
    public void onCreate() {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.ofHoursMinutes(5, 30));
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
        if (this.forwardedToPharmacist == null) this.forwardedToPharmacist = false;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = OffsetDateTime.now(ZoneOffset.ofHoursMinutes(5, 30));
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getReferenceNo() { return referenceNo; }
    public void setReferenceNo(String referenceNo) { this.referenceNo = referenceNo; }

    public String getRequirementType() { return requirementType; }
    public void setRequirementType(String requirementType) { this.requirementType = requirementType; }

    public String getWardName() { return wardName; }
    public void setWardName(String wardName) { this.wardName = wardName; }

    public String getDoctorName() { return doctorName; }
    public void setDoctorName(String doctorName) { this.doctorName = doctorName; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getItemsJson() { return itemsJson; }
    public void setItemsJson(String itemsJson) { this.itemsJson = itemsJson; }

    public String getUploadedFileName() { return uploadedFileName; }
    public void setUploadedFileName(String uploadedFileName) { this.uploadedFileName = uploadedFileName; }

    public String getUploadedFileData() { return uploadedFileData; }
    public void setUploadedFileData(String uploadedFileData) { this.uploadedFileData = uploadedFileData; }

    public String getRequirementDate() { return requirementDate; }
    public void setRequirementDate(String requirementDate) { this.requirementDate = requirementDate; }

    public Boolean getIsLocked() { return isLocked; }
    public void setIsLocked(Boolean isLocked) { this.isLocked = isLocked; }

    public String getFullPayloadJson() { return fullPayloadJson; }
    public void setFullPayloadJson(String fullPayloadJson) { this.fullPayloadJson = fullPayloadJson; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getWorkflowStatus() { return workflowStatus; }
    public void setWorkflowStatus(String workflowStatus) { this.workflowStatus = workflowStatus; }

    public Boolean getForwardedToPharmacist() { return forwardedToPharmacist; }
    public void setForwardedToPharmacist(Boolean forwardedToPharmacist) { this.forwardedToPharmacist = forwardedToPharmacist; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }

    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}

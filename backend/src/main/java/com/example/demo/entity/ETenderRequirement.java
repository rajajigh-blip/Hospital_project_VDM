package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "etender_requirements")
public class ETenderRequirement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "requirement_id", unique = true, nullable = false)
    private String requirementId;

    @Column(name = "original_requirement_ref_no", nullable = false)
    private String originalRequirementRefNo;

    @Column(name = "ward_name")
    private String wardName;

    @Column(name = "doctor_name")
    private String doctorName;

    @Column(name = "category")
    private String category;

    @Column(name = "item_details_json", columnDefinition = "TEXT")
    private String itemDetailsJson;

    @Column(name = "selected_companies_json", columnDefinition = "TEXT")
    private String selectedCompaniesJson;

    @Column(name = "attached_documents_json", columnDefinition = "TEXT")
    private String attachedDocumentsJson;

    @Column(name = "quarter_period")
    private String quarterPeriod;

    @Column(name = "quarter_display_name")
    private String quarterDisplayName;

    @Column(name = "chief_pharmacist_forwarded", nullable = false)
    private Boolean chiefPharmacistForwarded = false;

    @Column(name = "forwarded_date")
    private LocalDateTime forwardedDate;

    @Column(name = "forwarded_by_user")
    private String forwardedByUser;

    @Column(name = "pharmacist_recommendation", columnDefinition = "TEXT")
    private String pharmacistRecommendation;

    @Column(name = "ta_forwarded_to_superintendent")
    private Boolean taForwardedToSuperintendent = false;

    @Column(name = "ta_forwarded_date")
    private LocalDateTime taForwardedDate;

    @Column(name = "sup_forwarded_to_jao")
    private Boolean supForwardedToJao = false;

    @Column(name = "sup_forwarded_date")
    private LocalDateTime supForwardedDate;

    @Column(name = "jao_approved")
    private Boolean jaoApproved = false;

    @Column(name = "jao_approved_date")
    private String jaoApprovedDate;

    @Column(name = "jao_approved_by")
    private String jaoApprovedBy;

    @Column(name = "approved_rates_json", columnDefinition = "TEXT")
    private String approvedRatesJson;

    @Column(name = "approval_history_json", columnDefinition = "TEXT")
    private String approvalHistoryJson;

    @Column(name = "tender_period_from")
    private String tenderPeriodFrom;

    @Column(name = "tender_period_to")
    private String tenderPeriodTo;

    @Column(name = "tender_opening_date")
    private String tenderOpeningDate;

    @Column(name = "tender_opening_status")
    private String tenderOpeningStatus = "Not Opened";

    @Column(name = "workflow_status")
    private String workflowStatus = "WARD_PENDING";

    @Column(name = "is_locked")
    private Boolean isLocked = false;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public ETenderRequirement() {}

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.chiefPharmacistForwarded == null) this.chiefPharmacistForwarded = false;
        if (this.taForwardedToSuperintendent == null) this.taForwardedToSuperintendent = false;
        if (this.supForwardedToJao == null) this.supForwardedToJao = false;
        if (this.jaoApproved == null) this.jaoApproved = false;
        if (this.tenderOpeningStatus == null) this.tenderOpeningStatus = "Not Opened";
        if (this.isLocked == null) this.isLocked = false;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getRequirementId() { return requirementId; }
    public void setRequirementId(String requirementId) { this.requirementId = requirementId; }

    public String getOriginalRequirementRefNo() { return originalRequirementRefNo; }
    public void setOriginalRequirementRefNo(String originalRequirementRefNo) { this.originalRequirementRefNo = originalRequirementRefNo; }

    public String getWardName() { return wardName; }
    public void setWardName(String wardName) { this.wardName = wardName; }

    public String getDoctorName() { return doctorName; }
    public void setDoctorName(String doctorName) { this.doctorName = doctorName; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getItemDetailsJson() { return itemDetailsJson; }
    public void setItemDetailsJson(String itemDetailsJson) { this.itemDetailsJson = itemDetailsJson; }

    public String getSelectedCompaniesJson() { return selectedCompaniesJson; }
    public void setSelectedCompaniesJson(String selectedCompaniesJson) { this.selectedCompaniesJson = selectedCompaniesJson; }

    public String getAttachedDocumentsJson() { return attachedDocumentsJson; }
    public void setAttachedDocumentsJson(String attachedDocumentsJson) { this.attachedDocumentsJson = attachedDocumentsJson; }

    public String getQuarterPeriod() { return quarterPeriod; }
    public void setQuarterPeriod(String quarterPeriod) { this.quarterPeriod = quarterPeriod; }

    public String getQuarterDisplayName() { return quarterDisplayName; }
    public void setQuarterDisplayName(String quarterDisplayName) { this.quarterDisplayName = quarterDisplayName; }

    public Boolean getChiefPharmacistForwarded() { return chiefPharmacistForwarded; }
    public void setChiefPharmacistForwarded(Boolean chiefPharmacistForwarded) { this.chiefPharmacistForwarded = chiefPharmacistForwarded; }

    public LocalDateTime getForwardedDate() { return forwardedDate; }
    public void setForwardedDate(LocalDateTime forwardedDate) { this.forwardedDate = forwardedDate; }

    public String getForwardedByUser() { return forwardedByUser; }
    public void setForwardedByUser(String forwardedByUser) { this.forwardedByUser = forwardedByUser; }

    public String getPharmacistRecommendation() { return pharmacistRecommendation; }
    public void setPharmacistRecommendation(String pharmacistRecommendation) { this.pharmacistRecommendation = pharmacistRecommendation; }

    public Boolean getTaForwardedToSuperintendent() { return taForwardedToSuperintendent; }
    public void setTaForwardedToSuperintendent(Boolean taForwardedToSuperintendent) { this.taForwardedToSuperintendent = taForwardedToSuperintendent; }

    public LocalDateTime getTaForwardedDate() { return taForwardedDate; }
    public void setTaForwardedDate(LocalDateTime taForwardedDate) { this.taForwardedDate = taForwardedDate; }

    public Boolean getSupForwardedToJao() { return supForwardedToJao; }
    public void setSupForwardedToJao(Boolean supForwardedToJao) { this.supForwardedToJao = supForwardedToJao; }

    public LocalDateTime getSupForwardedDate() { return supForwardedDate; }
    public void setSupForwardedDate(LocalDateTime supForwardedDate) { this.supForwardedDate = supForwardedDate; }

    public Boolean getJaoApproved() { return jaoApproved; }
    public void setJaoApproved(Boolean jaoApproved) { this.jaoApproved = jaoApproved; }

    public String getJaoApprovedDate() { return jaoApprovedDate; }
    public void setJaoApprovedDate(String jaoApprovedDate) { this.jaoApprovedDate = jaoApprovedDate; }

    public String getJaoApprovedBy() { return jaoApprovedBy; }
    public void setJaoApprovedBy(String jaoApprovedBy) { this.jaoApprovedBy = jaoApprovedBy; }

    public String getApprovedRatesJson() { return approvedRatesJson; }
    public void setApprovedRatesJson(String approvedRatesJson) { this.approvedRatesJson = approvedRatesJson; }

    public String getApprovalHistoryJson() { return approvalHistoryJson; }
    public void setApprovalHistoryJson(String approvalHistoryJson) { this.approvalHistoryJson = approvalHistoryJson; }

    public String getTenderPeriodFrom() { return tenderPeriodFrom; }
    public void setTenderPeriodFrom(String tenderPeriodFrom) { this.tenderPeriodFrom = tenderPeriodFrom; }

    public String getTenderPeriodTo() { return tenderPeriodTo; }
    public void setTenderPeriodTo(String tenderPeriodTo) { this.tenderPeriodTo = tenderPeriodTo; }

    public String getTenderOpeningDate() { return tenderOpeningDate; }
    public void setTenderOpeningDate(String tenderOpeningDate) { this.tenderOpeningDate = tenderOpeningDate; }

    public String getTenderOpeningStatus() { return tenderOpeningStatus; }
    public void setTenderOpeningStatus(String tenderOpeningStatus) { this.tenderOpeningStatus = tenderOpeningStatus; }

    public String getWorkflowStatus() { return workflowStatus; }
    public void setWorkflowStatus(String workflowStatus) { this.workflowStatus = workflowStatus; }

    public Boolean getIsLocked() { return isLocked; }
    public void setIsLocked(Boolean isLocked) { this.isLocked = isLocked; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

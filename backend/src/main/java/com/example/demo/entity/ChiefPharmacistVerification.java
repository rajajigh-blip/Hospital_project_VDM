package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "chief_pharmacist_verifications")
public class ChiefPharmacistVerification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reference_no", nullable = false, unique = true)
    private String referenceNo;

    @Column(name = "ward_name")
    private String wardName;

    @Column(name = "verified_items_json", columnDefinition = "TEXT")
    private String verifiedItemsJson;

    @Column(name = "stock_verification_status")
    private String stockVerificationStatus = "VERIFIED";

    @Column(name = "recommendation", columnDefinition = "TEXT")
    private String recommendation;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @Column(name = "verified_by")
    private String verifiedBy;

    @Column(name = "forwarded_to_tender_assistant")
    private Boolean forwardedToTenderAssistant = false;

    @Column(name = "verified_at", columnDefinition = "TIMESTAMP WITH TIME ZONE")
    private OffsetDateTime verifiedAt;

    @PrePersist
    @PreUpdate
    public void onSave() {
        this.verifiedAt = OffsetDateTime.now(ZoneOffset.ofHoursMinutes(5, 30));
        if (this.forwardedToTenderAssistant == null) this.forwardedToTenderAssistant = false;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getReferenceNo() { return referenceNo; }
    public void setReferenceNo(String referenceNo) { this.referenceNo = referenceNo; }

    public String getWardName() { return wardName; }
    public void setWardName(String wardName) { this.wardName = wardName; }

    public String getVerifiedItemsJson() { return verifiedItemsJson; }
    public void setVerifiedItemsJson(String verifiedItemsJson) { this.verifiedItemsJson = verifiedItemsJson; }

    public String getStockVerificationStatus() { return stockVerificationStatus; }
    public void setStockVerificationStatus(String stockVerificationStatus) { this.stockVerificationStatus = stockVerificationStatus; }

    public String getRecommendation() { return recommendation; }
    public void setRecommendation(String recommendation) { this.recommendation = recommendation; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(String verifiedBy) { this.verifiedBy = verifiedBy; }

    public Boolean getForwardedToTenderAssistant() { return forwardedToTenderAssistant; }
    public void setForwardedToTenderAssistant(Boolean forwardedToTenderAssistant) { this.forwardedToTenderAssistant = forwardedToTenderAssistant; }

    public OffsetDateTime getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(OffsetDateTime verifiedAt) { this.verifiedAt = verifiedAt; }
}

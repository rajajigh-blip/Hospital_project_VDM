package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "diet_received_records")
public class DietReceivedRecord {

    @Id
    @Column(name = "received_date", length = 30)
    private String receivedDate;

    @Column(columnDefinition = "TEXT")
    private String dataJson;

    @Column(name = "total_amount")
    private Double totalAmount;

    @Column(name = "total_items")
    private Integer totalItems;

    @Column(name = "is_locked")
    private Boolean isLocked;

    @Column(name = "received_by", length = 150)
    private String receivedBy;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public DietReceivedRecord() {}

    public DietReceivedRecord(String receivedDate, String dataJson, Double totalAmount, Integer totalItems, Boolean isLocked, String receivedBy) {
        this.receivedDate = receivedDate;
        this.dataJson = dataJson;
        this.totalAmount = totalAmount;
        this.totalItems = totalItems;
        this.isLocked = isLocked != null ? isLocked : false;
        this.receivedBy = receivedBy;
        this.updatedAt = LocalDateTime.now();
    }

    public String getReceivedDate() { return receivedDate; }
    public void setReceivedDate(String receivedDate) { this.receivedDate = receivedDate; }

    public String getDataJson() { return dataJson; }
    public void setDataJson(String dataJson) { this.dataJson = dataJson; }

    public Double getTotalAmount() { return totalAmount; }
    public void setTotalAmount(Double totalAmount) { this.totalAmount = totalAmount; }

    public Integer getTotalItems() { return totalItems; }
    public void setTotalItems(Integer totalItems) { this.totalItems = totalItems; }

    public Boolean getIsLocked() { return isLocked; }
    public void setIsLocked(Boolean isLocked) { this.isLocked = isLocked; }

    public String getReceivedBy() { return receivedBy; }
    public void setReceivedBy(String receivedBy) { this.receivedBy = receivedBy; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

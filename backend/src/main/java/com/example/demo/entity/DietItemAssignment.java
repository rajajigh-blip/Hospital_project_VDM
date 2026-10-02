package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "diet_item_supplier_assignments")
public class DietItemAssignment {

    @Id
    @Column(name = "item_id")
    private Integer itemId;

    @Column(name = "item_name", length = 150)
    private String itemName;

    @Column(name = "item_name_en", length = 150)
    private String itemNameEn;

    @Column(name = "approved_rate")
    private Double approvedRate = 0.0;

    @Column(name = "contractor_id")
    private Integer contractorId;

    @Column(name = "contractor_name", length = 150)
    private String contractorName;

    @Column(name = "per_person_qty", length = 50)
    private String perPersonQty;

    @Column(name = "unit", length = 20)
    private String unit;

    @Column(name = "wastage_rate")
    private Double wastageRate;

    @Column(name = "is_egg")
    private Boolean isEgg = false;

    @Column(name = "is_custom")
    private Boolean isCustom = false;

    @Column(name = "is_locked")
    private Boolean isLocked = false;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public DietItemAssignment() {}

    public DietItemAssignment(Integer itemId, String itemName, String itemNameEn, Double approvedRate,
                              Integer contractorId, String contractorName, String perPersonQty, String unit,
                              Double wastageRate, Boolean isEgg, Boolean isCustom, Boolean isLocked) {
        this.itemId = itemId;
        this.itemName = itemName;
        this.itemNameEn = itemNameEn;
        this.approvedRate = approvedRate != null ? approvedRate : 0.0;
        this.contractorId = contractorId;
        this.contractorName = contractorName;
        this.perPersonQty = perPersonQty;
        this.unit = unit;
        this.wastageRate = wastageRate;
        this.isEgg = isEgg != null ? isEgg : false;
        this.isCustom = isCustom != null ? isCustom : false;
        this.isLocked = isLocked != null ? isLocked : false;
        this.updatedAt = LocalDateTime.now();
    }

    public DietItemAssignment(Integer itemId, String itemName, String itemNameEn, Integer contractorId,
                              String contractorName, String perPersonQty, String unit, Double wastageRate,
                              Boolean isEgg, Boolean isCustom, Boolean isLocked) {
        this(itemId, itemName, itemNameEn, 0.0, contractorId, contractorName, perPersonQty, unit, wastageRate, isEgg, isCustom, isLocked);
    }

    public Integer getItemId() { return itemId; }
    public void setItemId(Integer itemId) { this.itemId = itemId; }

    public String getItemName() { return itemName; }
    public void setItemName(String itemName) { this.itemName = itemName; }

    public String getItemNameEn() { return itemNameEn; }
    public void setItemNameEn(String itemNameEn) { this.itemNameEn = itemNameEn; }

    public Double getApprovedRate() { return approvedRate; }
    public void setApprovedRate(Double approvedRate) { this.approvedRate = approvedRate; }

    public Integer getContractorId() { return contractorId; }
    public void setContractorId(Integer contractorId) { this.contractorId = contractorId; }

    public String getContractorName() { return contractorName; }
    public void setContractorName(String contractorName) { this.contractorName = contractorName; }

    public String getPerPersonQty() { return perPersonQty; }
    public void setPerPersonQty(String perPersonQty) { this.perPersonQty = perPersonQty; }

    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }

    public Double getWastageRate() { return wastageRate; }
    public void setWastageRate(Double wastageRate) { this.wastageRate = wastageRate; }

    public Boolean getIsEgg() { return isEgg; }
    public void setIsEgg(Boolean egg) { isEgg = egg; }

    public Boolean getIsCustom() { return isCustom; }
    public void setIsCustom(Boolean custom) { isCustom = custom; }

    public Boolean getIsLocked() { return isLocked; }
    public void setIsLocked(Boolean locked) { isLocked = locked; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "indent_requests")
public class IndentRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "indent_id")
    private Long indentId;

    @Column(name = "indent_date", nullable = false)
    private LocalDate indentDate;

    @Column(name = "unit_name", nullable = false)
    private String unitName; // e.g. "Dialysis Unit"

    @Column(name = "item_name", nullable = false)
    private String itemName;

    @Column(nullable = false)
    private Integer quantity;

    private String remarks;

    @Column(name = "requested_by", nullable = false)
    private String requestedBy; // e.g. Staff Nurse Name

    @Column(name = "quarter_id", nullable = false)
    private Integer quarterId;

    public IndentRequest() {}

    public Long getIndentId() { return indentId; }
    public void setIndentId(Long indentId) { this.indentId = indentId; }

    public LocalDate getIndentDate() { return indentDate; }
    public void setIndentDate(LocalDate indentDate) { this.indentDate = indentDate; }

    public String getUnitName() { return unitName; }
    public void setUnitName(String unitName) { this.unitName = unitName; }

    public String getItemName() { return itemName; }
    public void setItemName(String itemName) { this.itemName = itemName; }

    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getRequestedBy() { return requestedBy; }
    public void setRequestedBy(String requestedBy) { this.requestedBy = requestedBy; }

    public Integer getQuarterId() { return quarterId; }
    public void setQuarterId(Integer quarterId) { this.quarterId = quarterId; }
}

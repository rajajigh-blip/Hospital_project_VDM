package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "deleted_bills")
public class DeletedBill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "bill_register_no")
    private String billRegisterNo;

    @Column(name = "received_date")
    private LocalDate receivedDate;

    @Column(name = "company_name_address", length = 500)
    private String companyNameAndAddress;

    @Column(name = "invoice_no")
    private String invoiceNo;

    @Column(name = "invoice_date")
    private LocalDate invoiceDate;

    @Column(name = "amount")
    private Double amount;

    // File Storage Fields
    @Column(name = "attached_invoice_name")
    private String attachedInvoiceName;

    @Column(name = "attached_invoice_type")
    private String attachedInvoiceType;

    @Lob
    @Column(name = "attached_invoice_data", columnDefinition = "LONGBLOB")
    private byte[] attachedInvoiceData;

    @Column(name = "attached_supply_order_name")
    private String attachedSupplyOrderName;

    @Column(name = "attached_supply_order_type")
    private String attachedSupplyOrderType;

    @Lob
    @Column(name = "attached_supply_order_data", columnDefinition = "LONGBLOB")
    private byte[] attachedSupplyOrderData;

    @Column(name = "supply_order_no")
    private String supplyOrderNo;

    @Column(name = "supply_order_date")
    private LocalDate supplyOrderDate;

    @Column(name = "supply_to")
    private String supplyTo;

    @Column(name = "bill_forward_to")
    private String billForwardTo;

    @Column(name = "stock_book_name")
    private String stockBookName;

    @Column(name = "stock_book_page_no")
    private String stockBookPageNo;

    @Column(name = "target_stock_officer")
    private String targetStockOfficer;

    @Column(name = "workflow_type")
    private String workflowType;

    @Column(name = "original_stage")
    private String originalStage;

    @Column(name = "original_status")
    private String originalStatus;

    @Column(name = "deleted_from_stage")
    private String deletedFromStage;

    @Column(name = "deleted_by")
    private String deletedBy;

    @Column(name = "delete_reason", length = 1000)
    private String deleteReason;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    public DeletedBill() {
        this.deletedAt = LocalDateTime.now();
    }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getBillRegisterNo() { return billRegisterNo; }
    public void setBillRegisterNo(String billRegisterNo) { this.billRegisterNo = billRegisterNo; }

    public LocalDate getReceivedDate() { return receivedDate; }
    public void setReceivedDate(LocalDate receivedDate) { this.receivedDate = receivedDate; }

    public String getCompanyNameAndAddress() { return companyNameAndAddress; }
    public void setCompanyNameAndAddress(String companyNameAndAddress) { this.companyNameAndAddress = companyNameAndAddress; }

    public String getInvoiceNo() { return invoiceNo; }
    public void setInvoiceNo(String invoiceNo) { this.invoiceNo = invoiceNo; }

    public LocalDate getInvoiceDate() { return invoiceDate; }
    public void setInvoiceDate(LocalDate invoiceDate) { this.invoiceDate = invoiceDate; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }

    public String getAttachedInvoiceName() { return attachedInvoiceName; }
    public void setAttachedInvoiceName(String attachedInvoiceName) { this.attachedInvoiceName = attachedInvoiceName; }

    public String getAttachedInvoiceType() { return attachedInvoiceType; }
    public void setAttachedInvoiceType(String attachedInvoiceType) { this.attachedInvoiceType = attachedInvoiceType; }

    public byte[] getAttachedInvoiceData() { return attachedInvoiceData; }
    public void setAttachedInvoiceData(byte[] attachedInvoiceData) { this.attachedInvoiceData = attachedInvoiceData; }

    public String getAttachedSupplyOrderName() { return attachedSupplyOrderName; }
    public void setAttachedSupplyOrderName(String attachedSupplyOrderName) { this.attachedSupplyOrderName = attachedSupplyOrderName; }

    public String getAttachedSupplyOrderType() { return attachedSupplyOrderType; }
    public void setAttachedSupplyOrderType(String attachedSupplyOrderType) { this.attachedSupplyOrderType = attachedSupplyOrderType; }

    public byte[] getAttachedSupplyOrderData() { return attachedSupplyOrderData; }
    public void setAttachedSupplyOrderData(byte[] attachedSupplyOrderData) { this.attachedSupplyOrderData = attachedSupplyOrderData; }

    public String getSupplyOrderNo() { return supplyOrderNo; }
    public void setSupplyOrderNo(String supplyOrderNo) { this.supplyOrderNo = supplyOrderNo; }

    public LocalDate getSupplyOrderDate() { return supplyOrderDate; }
    public void setSupplyOrderDate(LocalDate supplyOrderDate) { this.supplyOrderDate = supplyOrderDate; }

    public String getSupplyTo() { return supplyTo; }
    public void setSupplyTo(String supplyTo) { this.supplyTo = supplyTo; }

    public String getBillForwardTo() { return billForwardTo; }
    public void setBillForwardTo(String billForwardTo) { this.billForwardTo = billForwardTo; }

    public String getStockBookName() { return stockBookName; }
    public void setStockBookName(String stockBookName) { this.stockBookName = stockBookName; }

    public String getStockBookPageNo() { return stockBookPageNo; }
    public void setStockBookPageNo(String stockBookPageNo) { this.stockBookPageNo = stockBookPageNo; }

    public String getTargetStockOfficer() { return targetStockOfficer; }
    public void setTargetStockOfficer(String targetStockOfficer) { this.targetStockOfficer = targetStockOfficer; }

    public String getWorkflowType() { return workflowType; }
    public void setWorkflowType(String workflowType) { this.workflowType = workflowType; }

    public String getOriginalStage() { return originalStage; }
    public void setOriginalStage(String originalStage) { this.originalStage = originalStage; }

    public String getOriginalStatus() { return originalStatus; }
    public void setOriginalStatus(String originalStatus) { this.originalStatus = originalStatus; }

    public String getDeletedFromStage() { return deletedFromStage; }
    public void setDeletedFromStage(String deletedFromStage) { this.deletedFromStage = deletedFromStage; }

    public String getDeletedBy() { return deletedBy; }
    public void setDeletedBy(String deletedBy) { this.deletedBy = deletedBy; }

    public String getDeleteReason() { return deleteReason; }
    public void setDeleteReason(String deleteReason) { this.deleteReason = deleteReason; }

    public LocalDateTime getDeletedAt() { return deletedAt; }
    public void setDeletedAt(LocalDateTime deletedAt) { this.deletedAt = deletedAt; }
}

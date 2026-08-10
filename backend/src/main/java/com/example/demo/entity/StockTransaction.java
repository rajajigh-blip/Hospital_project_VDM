package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "stock_transactions")
public class StockTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "item_id", nullable = false)
    private StockItem stockItem;

    @Column(nullable = false)
    private String transactionType; // RECEIVED or ISSUED

    @Column(nullable = false)
    private LocalDate transactionDate; // Represents both Invoice Date (Received) or Issue Date (Issued)

    @Column(nullable = false)
    private Integer quantity;

    // Fields specific to RECEIVED
    private String supplier;
    private String invoiceNo;
    private LocalDate invoiceDate;
    private Double rate;
    private Double amount;
    private String billUploadUrl;

    // Fields specific to ISSUED
    private String departmentOrWard;
    private String receiverName;
    private String remarks;
    
    @Column(columnDefinition = "TEXT")
    private String signatureUrl;
    private String letterAttachmentUrl;

    public StockTransaction() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public StockItem getStockItem() { return stockItem; }
    public void setStockItem(StockItem stockItem) { this.stockItem = stockItem; }

    public String getTransactionType() { return transactionType; }
    public void setTransactionType(String transactionType) { this.transactionType = transactionType; }

    public LocalDate getTransactionDate() { return transactionDate; }
    public void setTransactionDate(LocalDate transactionDate) { this.transactionDate = transactionDate; }

    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }

    public String getSupplier() { return supplier; }
    public void setSupplier(String supplier) { this.supplier = supplier; }

    public String getInvoiceNo() { return invoiceNo; }
    public void setInvoiceNo(String invoiceNo) { this.invoiceNo = invoiceNo; }

    public LocalDate getInvoiceDate() { return invoiceDate; }
    public void setInvoiceDate(LocalDate invoiceDate) { this.invoiceDate = invoiceDate; }

    public Double getRate() { return rate; }
    public void setRate(Double rate) { this.rate = rate; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }

    public String getBillUploadUrl() { return billUploadUrl; }
    public void setBillUploadUrl(String billUploadUrl) { this.billUploadUrl = billUploadUrl; }

    public String getDepartmentOrWard() { return departmentOrWard; }
    public void setDepartmentOrWard(String departmentOrWard) { this.departmentOrWard = departmentOrWard; }

    public String getReceiverName() { return receiverName; }
    public void setReceiverName(String receiverName) { this.receiverName = receiverName; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getSignatureUrl() { return signatureUrl; }
    public void setSignatureUrl(String signatureUrl) { this.signatureUrl = signatureUrl; }

    public String getLetterAttachmentUrl() { return letterAttachmentUrl; }
    public void setLetterAttachmentUrl(String letterAttachmentUrl) { this.letterAttachmentUrl = letterAttachmentUrl; }
}

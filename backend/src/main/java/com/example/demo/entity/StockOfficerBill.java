package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "stock_officer_bills")
public class StockOfficerBill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // This is the reference to the original bill or just duplicated string
    @Column(name = "bill_register_no", nullable = false)
    private String billRegisterNo;

    // Which officer this bill is assigned to
    @Column(name = "target_officer", nullable = false)
    private String targetOfficer;

    @Column(name = "source_stock_officer")
    private String sourceStockOfficer;

    @Column(name = "received_date")
    private LocalDate receivedDate;

    @Column(name = "stock_received_at")
    private LocalDateTime stockReceivedAt;

    @Column(name = "stock_1_received_at")
    private LocalDateTime stock1ReceivedAt;

    @Column(name = "stock_2_received_at")
    private LocalDateTime stock2ReceivedAt;

    @Column(name = "stock_3_received_at")
    private LocalDateTime stock3ReceivedAt;

    @Column(name = "stock_4_received_at")
    private LocalDateTime stock4ReceivedAt;

    @Column(name = "stock_5_received_at")
    private LocalDateTime stock5ReceivedAt;

    public LocalDateTime getStockReceivedAt() { return stockReceivedAt; }
    public void setStockReceivedAt(LocalDateTime stockReceivedAt) { this.stockReceivedAt = stockReceivedAt; }

    public LocalDateTime getStock1ReceivedAt() { return stock1ReceivedAt; }
    public void setStock1ReceivedAt(LocalDateTime stock1ReceivedAt) { this.stock1ReceivedAt = stock1ReceivedAt; }

    public LocalDateTime getStock2ReceivedAt() { return stock2ReceivedAt; }
    public void setStock2ReceivedAt(LocalDateTime stock2ReceivedAt) { this.stock2ReceivedAt = stock2ReceivedAt; }

    public LocalDateTime getStock3ReceivedAt() { return stock3ReceivedAt; }
    public void setStock3ReceivedAt(LocalDateTime stock3ReceivedAt) { this.stock3ReceivedAt = stock3ReceivedAt; }

    public LocalDateTime getStock4ReceivedAt() { return stock4ReceivedAt; }
    public void setStock4ReceivedAt(LocalDateTime stock4ReceivedAt) { this.stock4ReceivedAt = stock4ReceivedAt; }

    public LocalDateTime getStock5ReceivedAt() { return stock5ReceivedAt; }
    public void setStock5ReceivedAt(LocalDateTime stock5ReceivedAt) { this.stock5ReceivedAt = stock5ReceivedAt; }

    @Column(name = "company_name_address", length = 500)
    private String companyNameAndAddress;

    @Column(name = "invoice_no")
    private String invoiceNo;

    @Column(name = "invoice_date")
    private LocalDate invoiceDate;

    @Column(name = "amount")
    private Double amount;

    @Column(name = "attached_invoice_name")
    private String attachedInvoiceName;

    @Column(name = "attached_invoice_type")
    private String attachedInvoiceType;

    @Lob
    @Column(name = "attached_invoice_data")
    private byte[] attachedInvoiceData;

    @Column(name = "attached_supply_order_name")
    private String attachedSupplyOrderName;

    @Column(name = "attached_supply_order_type")
    private String attachedSupplyOrderType;

    @Lob
    @Column(name = "attached_supply_order_data")
    private byte[] attachedSupplyOrderData;

    @Column(name = "supply_order_no")
    private String supplyOrderNo;

    @Column(name = "supply_order_date")
    private LocalDate supplyOrderDate;

    @Column(name = "supply_to")
    private String supplyTo;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "stock_book_name")
    private String stockBookName;

    @Column(name = "page_no")
    private String pageNo;

    @Column(name = "status")
    private String status = "PENDING";

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getBillRegisterNo() { return billRegisterNo; }
    public void setBillRegisterNo(String billRegisterNo) { this.billRegisterNo = billRegisterNo; }

    public String getTargetOfficer() { return targetOfficer; }
    public void setTargetOfficer(String targetOfficer) { this.targetOfficer = targetOfficer; }

    public String getSourceStockOfficer() { return sourceStockOfficer; }
    public void setSourceStockOfficer(String sourceStockOfficer) { this.sourceStockOfficer = sourceStockOfficer; }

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

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getStockBookName() { return stockBookName; }
    public void setStockBookName(String stockBookName) { this.stockBookName = stockBookName; }

    public String getPageNo() { return pageNo; }
    public void setPageNo(String pageNo) { this.pageNo = pageNo; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}

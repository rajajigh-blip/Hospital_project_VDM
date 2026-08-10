package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "approved_bills")
public class ApprovedBill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Core bill identity
    @Column(name = "bill_register_no")
    private String billRegisterNo;

    // Bill Register details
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

    @Column(name = "supply_order_no")
    private String supplyOrderNo;

    @Column(name = "supply_order_date")
    private LocalDate supplyOrderDate;

    @Column(name = "supply_to")
    private String supplyTo;

    // Stock Officer details
    @Column(name = "stock_book_name")
    private String stockBookName;

    @Column(name = "stock_book_page_no")
    private String stockBookPageNo;

    // Workflow tracking
    @Column(name = "source_assistant")
    private String sourceAssistant;     // Which assistant (A1/A2/A3) handled it

    @Column(name = "forwarded_at")
    private LocalDateTime forwardedAt;  // When assistant forwarded to distribute officer

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;   // When distribute officer approved

    // Payment details filled by the assistant
    @Column(name = "pending_paid")
    private String pendingPaid = "Paid";

    @Column(name = "payment_mode")
    private String paymentMode;

    @Column(name = "paid_invoice_amount")
    private Double paidInvoiceAmount;

    @Column(name = "bill_net_amount")
    private Double billNetAmount;

    @Column(name = "paid_date")
    private LocalDate paidDate;

    @Column(name = "payment_cheque_token_no")
    private String paymentChequeTokenNo;

    // File Storage Fields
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

    public String getSupplyOrderNo() { return supplyOrderNo; }
    public void setSupplyOrderNo(String supplyOrderNo) { this.supplyOrderNo = supplyOrderNo; }

    public LocalDate getSupplyOrderDate() { return supplyOrderDate; }
    public void setSupplyOrderDate(LocalDate supplyOrderDate) { this.supplyOrderDate = supplyOrderDate; }

    public String getSupplyTo() { return supplyTo; }
    public void setSupplyTo(String supplyTo) { this.supplyTo = supplyTo; }

    public String getStockBookName() { return stockBookName; }
    public void setStockBookName(String stockBookName) { this.stockBookName = stockBookName; }

    public String getStockBookPageNo() { return stockBookPageNo; }
    public void setStockBookPageNo(String stockBookPageNo) { this.stockBookPageNo = stockBookPageNo; }

    public String getSourceAssistant() { return sourceAssistant; }
    public void setSourceAssistant(String sourceAssistant) { this.sourceAssistant = sourceAssistant; }

    public LocalDateTime getForwardedAt() { return forwardedAt; }
    public void setForwardedAt(LocalDateTime forwardedAt) { this.forwardedAt = forwardedAt; }

    public LocalDateTime getApprovedAt() { return approvedAt; }
    public void setApprovedAt(LocalDateTime approvedAt) { this.approvedAt = approvedAt; }

    public String getPendingPaid() { return pendingPaid; }
    public void setPendingPaid(String pendingPaid) { this.pendingPaid = pendingPaid; }

    public String getPaymentMode() { return paymentMode; }
    public void setPaymentMode(String paymentMode) { this.paymentMode = paymentMode; }

    public Double getPaidInvoiceAmount() { return paidInvoiceAmount; }
    public void setPaidInvoiceAmount(Double paidInvoiceAmount) { this.paidInvoiceAmount = paidInvoiceAmount; }

    public Double getBillNetAmount() { return billNetAmount; }
    public void setBillNetAmount(Double billNetAmount) { this.billNetAmount = billNetAmount; }

    public LocalDate getPaidDate() { return paidDate; }
    public void setPaidDate(LocalDate paidDate) { this.paidDate = paidDate; }

    public String getPaymentChequeTokenNo() { return paymentChequeTokenNo; }
    public void setPaymentChequeTokenNo(String paymentChequeTokenNo) { this.paymentChequeTokenNo = paymentChequeTokenNo; }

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
}

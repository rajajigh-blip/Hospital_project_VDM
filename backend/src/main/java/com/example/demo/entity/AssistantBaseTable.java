package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@MappedSuperclass
public class AssistantBaseTable {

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

    @Column(name = "supply_order_no")
    private String supplyOrderNo;

    @Column(name = "supply_order_date")
    private LocalDate supplyOrderDate;

    @Column(name = "supply_to")
    private String supplyTo;

    @Column(name = "stock_book_name")
    private String stockBookName;

    @Column(name = "stock_book_page_no")
    private String stockBookPageNo;

    // Added columns from the image
    @Column(name = "pending_paid")
    private String pendingPaid = "Pending";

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

    @Column(name = "batch_no")
    private String batchNo;

    @Column(name = "sub_head")
    private String subHead;

    @Column(name = "gross_amount")
    private Double grossAmount;

    @Column(name = "operating_date")
    private LocalDate operatingDate;

    @Column(name = "payment_ref")
    private String paymentRef;

    @Column(name = "status")
    private String status = "ACTIVE";  // ACTIVE, FORWARDED_TO_DISTRIBUTE

    @Transient
    private String assistantTypeSource;

    public String getAssistantTypeSource() { return assistantTypeSource; }
    public void setAssistantTypeSource(String assistantTypeSource) { this.assistantTypeSource = assistantTypeSource; }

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

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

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

    public String getBatchNo() { return batchNo; }
    public void setBatchNo(String batchNo) { this.batchNo = batchNo; }

    public String getSubHead() { return subHead; }
    public void setSubHead(String subHead) { this.subHead = subHead; }

    public Double getGrossAmount() { return grossAmount; }
    public void setGrossAmount(Double grossAmount) { this.grossAmount = grossAmount; }

    public LocalDate getOperatingDate() { return operatingDate; }
    public void setOperatingDate(LocalDate operatingDate) { this.operatingDate = operatingDate; }

    public String getPaymentRef() { return paymentRef; }
    public void setPaymentRef(String paymentRef) { this.paymentRef = paymentRef; }

    public byte[] getAttachedSupplyOrderData() { return attachedSupplyOrderData; }
    public void setAttachedSupplyOrderData(byte[] attachedSupplyOrderData) { this.attachedSupplyOrderData = attachedSupplyOrderData; }
}

package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "supply_orders")
public class SupplyOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "supply_order_id")
    private Long supplyOrderId;

    @Column(name = "indent_id", nullable = false)
    private Long indentId;

    @Column(name = "vendor_id", nullable = false)
    private Long vendorId;

    @Column(name = "order_date", nullable = false)
    private LocalDate orderDate;

    @Column(nullable = false)
    private Double amount;

    public SupplyOrder() {}

    public SupplyOrder(Long indentId, Long vendorId, LocalDate orderDate, Double amount) {
        this.indentId = indentId;
        this.vendorId = vendorId;
        this.orderDate = orderDate;
        this.amount = amount;
    }

    public Long getSupplyOrderId() { return supplyOrderId; }
    public void setSupplyOrderId(Long supplyOrderId) { this.supplyOrderId = supplyOrderId; }

    public Long getIndentId() { return indentId; }
    public void setIndentId(Long indentId) { this.indentId = indentId; }

    public Long getVendorId() { return vendorId; }
    public void setVendorId(Long vendorId) { this.vendorId = vendorId; }

    public LocalDate getOrderDate() { return orderDate; }
    public void setOrderDate(LocalDate orderDate) { this.orderDate = orderDate; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }
}

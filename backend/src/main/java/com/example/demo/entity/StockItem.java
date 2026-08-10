package com.example.demo.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "stock_items")
public class StockItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String itemName;
    private String category;
    private String unit;
    private String stockBoxNo;
    private String registerPageNo;
    private Integer minimumStock;
    private String status; // Active, Inactive

    public StockItem() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getItemName() { return itemName; }
    public void setItemName(String itemName) { this.itemName = itemName; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }

    public String getStockBoxNo() { return stockBoxNo; }
    public void setStockBoxNo(String stockBoxNo) { this.stockBoxNo = stockBoxNo; }

    public String getRegisterPageNo() { return registerPageNo; }
    public void setRegisterPageNo(String registerPageNo) { this.registerPageNo = registerPageNo; }

    public Integer getMinimumStock() { return minimumStock; }
    public void setMinimumStock(Integer minimumStock) { this.minimumStock = minimumStock; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}

package com.example.demo.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "vendor_master")
public class VendorMaster {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "vendor_id")
    private Long vendorId;

    @Column(name = "company_name", nullable = false)
    private String companyName;

    private String address;
    private String contact;

    public VendorMaster() {}

    public VendorMaster(String companyName, String address, String contact) {
        this.companyName = companyName;
        this.address = address;
        this.contact = contact;
    }

    public Long getVendorId() { return vendorId; }
    public void setVendorId(Long vendorId) { this.vendorId = vendorId; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public String getContact() { return contact; }
    public void setContact(String contact) { this.contact = contact; }
}

package com.example.demo.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "master_receivers")
public class MasterReceiver {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    private String designation;
    private String office;

    @Column(columnDefinition = "TEXT")
    private String officeAddress;

    @Column(nullable = false)
    private String mobileNumber;

    private String email;

    public MasterReceiver() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDesignation() { return designation; }
    public void setDesignation(String designation) { this.designation = designation; }

    public String getOffice() { return office; }
    public void setOffice(String office) { this.office = office; }

    public String getOfficeAddress() { return officeAddress; }
    public void setOfficeAddress(String officeAddress) { this.officeAddress = officeAddress; }

    public String getMobileNumber() { return mobileNumber; }
    public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
}

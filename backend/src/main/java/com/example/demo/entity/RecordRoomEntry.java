package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "record_room_entries")
public class RecordRoomEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id; // Auto Serial Number (1, 2, 3...)

    @Column(nullable = false)
    private String type; // "RECORD", "LETTER"

    @Column(nullable = false)
    private String department;

    private String recordName; // from dropdown
    private String letterNumber; // if type is "LETTER"

    private String recordMaintainedBy;
    private String designation;

    private LocalDate startDate;
    private LocalDate endDate;
    private LocalDate receivedDate;

    private String retentionCategory; // "1 Year", "3 Years", "10 Years", "Permanent Preservation"
    private LocalDate destructionDueDate;

    private String proceedingsNumber;
    private String disposalOrderNumber;
    private String disposalOffice;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    // Storage Location
    private String almirahNumber;
    private String rackNumber;
    private String shelfNumber;
    private String boxNumber;
    private String bundleNumber;

    @Column(nullable = false)
    private String status = "AVAILABLE"; // "AVAILABLE", "ISSUED", "DESTROYED", "PERMANENT"

    public RecordRoomEntry() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }

    public String getRecordName() { return recordName; }
    public void setRecordName(String recordName) { this.recordName = recordName; }

    public String getLetterNumber() { return letterNumber; }
    public void setLetterNumber(String letterNumber) { this.letterNumber = letterNumber; }

    public String getRecordMaintainedBy() { return recordMaintainedBy; }
    public void setRecordMaintainedBy(String recordMaintainedBy) { this.recordMaintainedBy = recordMaintainedBy; }

    public String getDesignation() { return designation; }
    public void setDesignation(String designation) { this.designation = designation; }

    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }

    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }

    public LocalDate getReceivedDate() { return receivedDate; }
    public void setReceivedDate(LocalDate receivedDate) { this.receivedDate = receivedDate; }

    public String getRetentionCategory() { return retentionCategory; }
    public void setRetentionCategory(String retentionCategory) { this.retentionCategory = retentionCategory; }

    public LocalDate getDestructionDueDate() { return destructionDueDate; }
    public void setDestructionDueDate(LocalDate destructionDueDate) { this.destructionDueDate = destructionDueDate; }

    public String getProceedingsNumber() { return proceedingsNumber; }
    public void setProceedingsNumber(String proceedingsNumber) { this.proceedingsNumber = proceedingsNumber; }

    public String getDisposalOrderNumber() { return disposalOrderNumber; }
    public void setDisposalOrderNumber(String disposalOrderNumber) { this.disposalOrderNumber = disposalOrderNumber; }

    public String getDisposalOffice() { return disposalOffice; }
    public void setDisposalOffice(String disposalOffice) { this.disposalOffice = disposalOffice; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getAlmirahNumber() { return almirahNumber; }
    public void setAlmirahNumber(String almirahNumber) { this.almirahNumber = almirahNumber; }

    public String getRackNumber() { return rackNumber; }
    public void setRackNumber(String rackNumber) { this.rackNumber = rackNumber; }

    public String getShelfNumber() { return shelfNumber; }
    public void setShelfNumber(String shelfNumber) { this.shelfNumber = shelfNumber; }

    public String getBoxNumber() { return boxNumber; }
    public void setBoxNumber(String boxNumber) { this.boxNumber = boxNumber; }

    public String getBundleNumber() { return bundleNumber; }
    public void setBundleNumber(String bundleNumber) { this.bundleNumber = bundleNumber; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}

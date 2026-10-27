package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "discharge_entry")
public class DischargeEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_db_id")
    private Long patientDbId;

    @Column(name = "custom_patient_id")
    private String customPatientId;

    @Column(name = "discharge_type")
    private String dischargeType;

    @Column(name = "discharge_ward")
    private String dischargeWard;

    @Column(name = "discharge_date")
    private LocalDate dischargeDate;

    @Column(name = "discharge_time")
    private LocalTime dischargeTime;

    @Column(name = "case_type")
    private String caseType;

    @Column(name = "ar_no")
    private String arNo;

    @Column(name = "patient_name")
    private String patientName;

    private Integer age;

    private String gender;

    @Column(name = "op_no")
    private String opNo;

    @Column(name = "mother_name")
    private String motherName;

    @Column(name = "is_newborn")
    private Boolean isNewborn = false;

    @Column(name = "mother_ip_no")
    private String motherIpNo;

    @Column(name = "date_of_birth")
    private String dateOfBirth;

    @Column(name = "time_of_birth")
    private String timeOfBirth;

    @Column(name = "birth_weight")
    private String birthWeight;

    @Column(name = "baby_length")
    private String babyLength;

    @Column(name = "head_circumference")
    private String headCircumference;

    @Column(name = "delivery_type")
    private String deliveryType;

    @Column(name = "place_of_birth")
    private String placeOfBirth;

    @Column(name = "mobile_no")
    private String mobileNo;

    @Column(name = "aadhar_no")
    private String aadharNo;

    private String occupation;
    private String income;

    @Column(columnDefinition = "TEXT")
    private String summary;

    @Transient
    private String destinationTableId;

    public DischargeEntry() {
    }

    private String address;

    @Column(name = "admission_ward")
    private String admissionWard;

    @Column(name = "admission_date")
    private LocalDate admissionDate;

    @Column(name = "admission_time")
    private LocalTime admissionTime;

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getPatientDbId() { return patientDbId; }
    public void setPatientDbId(Long patientDbId) { this.patientDbId = patientDbId; }

    public String getCustomPatientId() { return customPatientId; }
    public void setCustomPatientId(String customPatientId) { this.customPatientId = customPatientId; }

    public String getDischargeType() { return dischargeType; }
    public void setDischargeType(String dischargeType) { this.dischargeType = dischargeType; }

    public String getDischargeWard() { return dischargeWard; }
    public void setDischargeWard(String dischargeWard) { this.dischargeWard = dischargeWard; }

    public LocalDate getDischargeDate() { return dischargeDate; }
    public void setDischargeDate(LocalDate dischargeDate) { this.dischargeDate = dischargeDate; }

    public LocalTime getDischargeTime() { return dischargeTime; }
    public void setDischargeTime(LocalTime dischargeTime) { this.dischargeTime = dischargeTime; }

    public String getCaseType() { return caseType; }
    public void setCaseType(String caseType) { this.caseType = caseType; }

    public String getArNo() { return arNo; }
    public void setArNo(String arNo) { this.arNo = arNo; }

    public String getPatientName() { return patientName; }
    public void setPatientName(String patientName) { this.patientName = patientName; }

    public Integer getAge() { return age; }
    public void setAge(Integer age) { this.age = age; }

    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }

    public String getMotherName() { return motherName; }
    public void setMotherName(String motherName) { this.motherName = motherName; }

    public String getMobileNo() { return mobileNo; }
    public void setMobileNo(String mobileNo) { this.mobileNo = mobileNo; }

    public String getAadharNo() { return aadharNo; }
    public void setAadharNo(String aadharNo) { this.aadharNo = aadharNo; }

    public String getOccupation() { return occupation; }
    public void setOccupation(String occupation) { this.occupation = occupation; }



    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public String getAdmissionWard() { return admissionWard; }
    public void setAdmissionWard(String admissionWard) { this.admissionWard = admissionWard; }

    public LocalDate getAdmissionDate() { return admissionDate; }
    public void setAdmissionDate(LocalDate admissionDate) { this.admissionDate = admissionDate; }

    public LocalTime getAdmissionTime() { return admissionTime; }
    public void setAdmissionTime(LocalTime admissionTime) { this.admissionTime = admissionTime; }

    @Column(name = "destination_table")
    private String destinationTable;

    @Column(name = "discharge_number")
    private String dischargeNumber;

    public String getIncome() { return income; }
    public void setIncome(String income) { this.income = income; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public String getDestinationTableId() { return destinationTableId; }
    public void setDestinationTableId(String destinationTableId) { this.destinationTableId = destinationTableId; }

    public String getDestinationTable() { return destinationTable; }
    public void setDestinationTable(String destinationTable) { this.destinationTable = destinationTable; }

    public String getDischargeNumber() { return dischargeNumber; }
    public void setDischargeNumber(String dischargeNumber) { this.dischargeNumber = dischargeNumber; }

    public String getOpNo() { return opNo; }
    public void setOpNo(String opNo) { this.opNo = opNo; }

    public Boolean getIsNewborn() { return isNewborn; }
    public void setIsNewborn(Boolean isNewborn) { this.isNewborn = isNewborn; }

    public String getMotherIpNo() { return motherIpNo; }
    public void setMotherIpNo(String motherIpNo) { this.motherIpNo = motherIpNo; }

    public String getDateOfBirth() { return dateOfBirth; }
    public void setDateOfBirth(String dateOfBirth) { this.dateOfBirth = dateOfBirth; }

    public String getTimeOfBirth() { return timeOfBirth; }
    public void setTimeOfBirth(String timeOfBirth) { this.timeOfBirth = timeOfBirth; }

    public String getBirthWeight() { return birthWeight; }
    public void setBirthWeight(String birthWeight) { this.birthWeight = birthWeight; }

    public String getBabyLength() { return babyLength; }
    public void setBabyLength(String babyLength) { this.babyLength = babyLength; }

    public String getHeadCircumference() { return headCircumference; }
    public void setHeadCircumference(String headCircumference) { this.headCircumference = headCircumference; }

    public String getDeliveryType() { return deliveryType; }
    public void setDeliveryType(String deliveryType) { this.deliveryType = deliveryType; }

    public String getPlaceOfBirth() { return placeOfBirth; }
    public void setPlaceOfBirth(String placeOfBirth) { this.placeOfBirth = placeOfBirth; }

    @Column(name = "document_completed_date")
    private LocalDate documentCompletedDate;

    @Column(name = "document_completed_time")
    private LocalTime documentCompletedTime;

    @Column(name = "document_prepared_by")
    private String documentPreparedBy;

    @Column(name = "daily_work_serial_no")
    private Integer dailyWorkSerialNo;

    public LocalDate getDocumentCompletedDate() { return documentCompletedDate; }
    public void setDocumentCompletedDate(LocalDate documentCompletedDate) { this.documentCompletedDate = documentCompletedDate; }

    public LocalTime getDocumentCompletedTime() { return documentCompletedTime; }
    public void setDocumentCompletedTime(LocalTime documentCompletedTime) { this.documentCompletedTime = documentCompletedTime; }

    public String getDocumentPreparedBy() { return documentPreparedBy; }
    public void setDocumentPreparedBy(String documentPreparedBy) { this.documentPreparedBy = documentPreparedBy; }

    public Integer getDailyWorkSerialNo() { return dailyWorkSerialNo; }
    public void setDailyWorkSerialNo(Integer dailyWorkSerialNo) { this.dailyWorkSerialNo = dailyWorkSerialNo; }
}


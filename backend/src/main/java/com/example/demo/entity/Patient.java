package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "active_patients")
public class Patient {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_id", unique = true)
    private String patientId;

    @Column(name = "patient_name")
    private String patientName;

    private Integer age;

    @Column(name = "mother_name")
    private String motherName;

    @Column(name = "admission_date")
    private LocalDate admissionDate;

    @Column(name = "admission_time")
    private LocalTime admissionTime;

    @Column(name = "ward_name")
    private String wardName;

    @Column(name = "mobile_no")
    private String mobileNo;

    @Column(name = "aadhar_no", unique = true)
    private String aadharNo;

    private String occupation;
    private String income;



    private String address;

    @Column(name = "case_type")
    private String caseType;

    @Column(name = "ar_no")
    private String arNo;

    private String gender;

    @Column(name = "op_no")
    private String opNo;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "status")
    private String status = "ADMITTED";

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

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }

    public String getPatientName() { return patientName; }
    public void setPatientName(String patientName) { this.patientName = patientName; }

    public Integer getAge() { return age; }
    public void setAge(Integer age) { this.age = age; }

    public String getMotherName() { return motherName; }
    public void setMotherName(String motherName) { this.motherName = motherName; }

    public LocalDate getAdmissionDate() { return admissionDate; }
    public void setAdmissionDate(LocalDate admissionDate) { this.admissionDate = admissionDate; }

    public LocalTime getAdmissionTime() { return admissionTime; }
    public void setAdmissionTime(LocalTime admissionTime) { this.admissionTime = admissionTime; }

    public String getWardName() { return wardName; }
    public void setWardName(String wardName) { this.wardName = wardName; }

    public String getMobileNo() { return mobileNo; }
    public void setMobileNo(String mobileNo) { this.mobileNo = mobileNo; }

    public String getAadharNo() { return aadharNo; }
    public void setAadharNo(String aadharNo) { this.aadharNo = aadharNo; }

    public String getOccupation() { return occupation; }
    public void setOccupation(String occupation) { this.occupation = occupation; }



    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public String getCaseType() { return caseType; }
    public void setCaseType(String caseType) { this.caseType = caseType; }

    public String getArNo() { return arNo; }
    public void setArNo(String arNo) { this.arNo = arNo; }

    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getIncome() { return income; }
    public void setIncome(String income) { this.income = income; }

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

    @Column(name = "diet_required")
    private Boolean dietRequired = false;

    @Column(name = "self_food")
    private Boolean selfFood = false;

    @Column(name = "egg_required")
    private Boolean eggRequired = false;

    @Column(name = "diet_remarks")
    private String dietRemarks = "";

    public Boolean getDietRequired() { return dietRequired != null ? dietRequired : false; }
    public void setDietRequired(Boolean dietRequired) { this.dietRequired = dietRequired; }

    public Boolean getSelfFood() { return selfFood != null ? selfFood : false; }
    public void setSelfFood(Boolean selfFood) { this.selfFood = selfFood; }

    public Boolean getEggRequired() { return eggRequired != null ? eggRequired : false; }
    public void setEggRequired(Boolean eggRequired) { this.eggRequired = eggRequired; }

    public String getDietRemarks() { return dietRemarks != null ? dietRemarks : ""; }
    public void setDietRemarks(String dietRemarks) { this.dietRemarks = dietRemarks; }
}

package com.example.demo.repository;

import java.time.LocalDateTime;

public interface Form16Metadata {
    Long getId();
    String getPanNumber();
    String getEmployeeName();
    String getEmployeeCode();
    String getFinancialYear();
    String getFileName();
    String getFileType();
    LocalDateTime getUploadDate();
}

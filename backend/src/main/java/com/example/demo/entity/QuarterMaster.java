package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "quarter_master")
public class QuarterMaster {

    @Id
    private Integer quarterId;

    @Column(name = "from_date", nullable = false)
    private LocalDate fromDate;

    @Column(name = "to_date", nullable = false)
    private LocalDate toDate;

    @Column(name = "quotation_call_date", nullable = false)
    private LocalDate quotationCallDate;

    @Column(name = "last_date", nullable = false)
    private LocalDate lastDate;

    @Column(name = "open_date", nullable = false)
    private LocalDate openDate;

    public QuarterMaster() {}

    public QuarterMaster(Integer quarterId, LocalDate fromDate, LocalDate toDate, LocalDate quotationCallDate, LocalDate lastDate, LocalDate openDate) {
        this.quarterId = quarterId;
        this.fromDate = fromDate;
        this.toDate = toDate;
        this.quotationCallDate = quotationCallDate;
        this.lastDate = lastDate;
        this.openDate = openDate;
    }

    public Integer getQuarterId() { return quarterId; }
    public void setQuarterId(Integer quarterId) { this.quarterId = quarterId; }

    public LocalDate getFromDate() { return fromDate; }
    public void setFromDate(LocalDate fromDate) { this.fromDate = fromDate; }

    public LocalDate getToDate() { return toDate; }
    public void setToDate(LocalDate toDate) { this.toDate = toDate; }

    public LocalDate getQuotationCallDate() { return quotationCallDate; }
    public void setQuotationCallDate(LocalDate quotationCallDate) { this.quotationCallDate = quotationCallDate; }

    public LocalDate getLastDate() { return lastDate; }
    public void setLastDate(LocalDate lastDate) { this.lastDate = lastDate; }

    public LocalDate getOpenDate() { return openDate; }
    public void setOpenDate(LocalDate openDate) { this.openDate = openDate; }
}

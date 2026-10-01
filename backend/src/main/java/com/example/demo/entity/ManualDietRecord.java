package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "manual_diet_records")
public class ManualDietRecord {

    @Id
    @Column(name = "diet_date", length = 30)
    private String dietDate;

    @Column(columnDefinition = "TEXT")
    private String dataJson;

    @Column(name = "total_diet")
    private Integer totalDiet;

    @Column(name = "total_self_food")
    private Integer totalSelfFood;

    @Column(name = "total_egg")
    private Integer totalEgg;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public ManualDietRecord() {}

    public ManualDietRecord(String dietDate, String dataJson, Integer totalDiet, Integer totalSelfFood, Integer totalEgg) {
        this.dietDate = dietDate;
        this.dataJson = dataJson;
        this.totalDiet = totalDiet;
        this.totalSelfFood = totalSelfFood;
        this.totalEgg = totalEgg;
        this.updatedAt = LocalDateTime.now();
    }

    public String getDietDate() { return dietDate; }
    public void setDietDate(String dietDate) { this.dietDate = dietDate; }

    public String getDataJson() { return dataJson; }
    public void setDataJson(String dataJson) { this.dataJson = dataJson; }

    public Integer getTotalDiet() { return totalDiet; }
    public void setTotalDiet(Integer totalDiet) { this.totalDiet = totalDiet; }

    public Integer getTotalSelfFood() { return totalSelfFood; }
    public void setTotalSelfFood(Integer totalSelfFood) { this.totalSelfFood = totalSelfFood; }

    public Integer getTotalEgg() { return totalEgg; }
    public void setTotalEgg(Integer totalEgg) { this.totalEgg = totalEgg; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

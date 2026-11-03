package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "daily_ward_diet_entries",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_daily_ward_diet_date_ward", columnNames = {"diet_date", "ward_id"})
    }
)
public class DailyWardDietEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "diet_date", length = 20, nullable = false)
    private String dietDate; // YYYY-MM-DD

    @Column(name = "display_date", length = 20)
    private String displayDate; // DD-MM-YYYY

    @Column(name = "ward_id", length = 50, nullable = false)
    private String wardId;

    @Column(name = "ward_name", length = 150, nullable = false)
    private String wardName;

    @Column(name = "diet_count", nullable = false)
    private Integer dietCount = 0;

    @Column(name = "self_food_count", nullable = false)
    private Integer selfFoodCount = 0;

    @Column(name = "egg_count", nullable = false)
    private Integer eggCount = 0;

    @Column(name = "remarks", length = 500)
    private String remarks = "";

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public DailyWardDietEntry() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getDietDate() { return dietDate; }
    public void setDietDate(String dietDate) { this.dietDate = dietDate; }

    public String getDisplayDate() { return displayDate; }
    public void setDisplayDate(String displayDate) { this.displayDate = displayDate; }

    public String getWardId() { return wardId; }
    public void setWardId(String wardId) { this.wardId = wardId; }

    public String getWardName() { return wardName; }
    public void setWardName(String wardName) { this.wardName = wardName; }

    public Integer getDietCount() { return dietCount; }
    public void setDietCount(Integer dietCount) { this.dietCount = dietCount; }

    public Integer getSelfFoodCount() { return selfFoodCount; }
    public void setSelfFoodCount(Integer selfFoodCount) { this.selfFoodCount = selfFoodCount; }

    public Integer getEggCount() { return eggCount; }
    public void setEggCount(Integer eggCount) { this.eggCount = eggCount; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

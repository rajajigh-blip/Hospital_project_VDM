package com.example.demo.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "master_record_types")
public class MasterRecordType {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String name;

    public MasterRecordType() {}

    public MasterRecordType(String name) {
        this.name = name;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
}

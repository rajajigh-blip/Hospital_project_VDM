package com.example.demo.config;

import com.example.demo.entity.Company;
import com.example.demo.repository.CompanyRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.util.Arrays;
import java.util.List;

@Component
public class CompanyDataSeeder implements CommandLineRunner {

    @Autowired
    private CompanyRepository companyRepository;

    @Autowired
    private EntityManager entityManager;

    public void migrateData() {
        try {
            // Check if old table 'companies' exists
            Object oldTableExists = entityManager.createNativeQuery(
                "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'companies')"
            ).getSingleResult();
            
            if (oldTableExists != null && (Boolean) oldTableExists) {
                System.out.println("Migrating data from 'companies' to 'company_details'...");
                // Copy data from companies to company_details
                entityManager.createNativeQuery(
                    "INSERT INTO company_details (id, name, address, gst_number, phone_number, bank_account_number, ifsc_code) " +
                    "SELECT id, name, address, gst_number, phone_number, bank_account_number, ifsc_code FROM companies " +
                    "ON CONFLICT (id) DO NOTHING"
                ).executeUpdate();
                System.out.println("Data migration completed successfully!");
            }
        } catch (Exception e) {
            System.err.println("Migration warning: " + e.getMessage());
        }
    }

    @Override
    public void run(String... args) throws Exception {
        migrateData();
        // Seeding disabled to maintain a clean and user-controlled Company Master
        System.out.println("CompanyDataSeeder run complete (auto-seeding disabled).");
    }
}

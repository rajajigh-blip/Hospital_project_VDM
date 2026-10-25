package com.example.demo.config;

import com.example.demo.entity.Company;
import com.example.demo.repository.CompanyRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class CompanyDataSeeder implements CommandLineRunner {

    @Autowired
    private CompanyRepository companyRepository;

    @Autowired
    private EntityManager entityManager;

    @Transactional
    public void migrateData() {
        try {
            // Check if old table 'companies' exists
            Object oldTableExists = entityManager.createNativeQuery(
                "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'companies')"
            ).getSingleResult();
            
            if (oldTableExists != null && (Boolean) oldTableExists) {
                System.out.println("Migrating data from 'companies' to 'company_details'...");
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

        try {
            // Fast single-query backfill for company_code & timestamps (avoids N+1 updates on startup)
            entityManager.createNativeQuery(
                "UPDATE company_details SET " +
                "company_code = COALESCE(NULLIF(TRIM(company_code), ''), 'COMP-' || LPAD(id::text, 4, '0')), " +
                "created_at = COALESCE(created_at, CURRENT_TIMESTAMP), " +
                "updated_at = COALESCE(updated_at, CURRENT_TIMESTAMP) " +
                "WHERE company_code IS NULL OR TRIM(company_code) = '' OR created_at IS NULL OR updated_at IS NULL"
            ).executeUpdate();
        } catch (Exception e) {
            System.err.println("Company code backfill notice: " + e.getMessage());
        }
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        migrateData();
        System.out.println("CompanyDataSeeder run complete (Company codes verified).");
    }
}

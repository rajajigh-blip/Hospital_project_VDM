package com.example.demo.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class CompanyDataSeeder implements CommandLineRunner {

    @Override
    public void run(String... args) throws Exception {
        // Seeding and migration handled safely without blocking startup transactions
        System.out.println("CompanyDataSeeder run complete (auto-seeding disabled).");
    }
}

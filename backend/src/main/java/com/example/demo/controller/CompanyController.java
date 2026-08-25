package com.example.demo.controller;

import com.example.demo.entity.Company;
import com.example.demo.repository.CompanyRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/companies")
public class CompanyController {

    @Autowired
    private CompanyRepository companyRepository;

    @GetMapping
    public List<Company> getAllCompanies() {
        return companyRepository.findAll();
    }

    private static final java.util.Set<String> GENERIC_WORDS = new java.util.HashSet<>(java.util.Arrays.asList(
        "private", "limited", "pvt", "ltd", "co", "company", "corp", "corporation",
        "agency", "agencies", "enterprise", "enterprises", "and", "or", "the", "of", "in"
    ));

    private static java.util.List<String> getCleanWords(String name) {
        if (name == null) return java.util.Collections.emptyList();
        String clean = name.toLowerCase().replaceAll("[^a-z0-9\\s]", " ").trim();
        String[] tokens = clean.split("\\s+");
        java.util.List<String> list = new java.util.ArrayList<>();
        for (String t : tokens) {
            if (t.length() >= 2 && !GENERIC_WORDS.contains(t)) {
                list.add(t);
            }
        }
        return list;
    }

    private Company findSharedWordsConflict(String newName, List<Company> existingCompanies, Long excludeId) {
        java.util.List<String> newWords = getCleanWords(newName);
        if (newWords.size() < 2) return null;

        for (Company c : existingCompanies) {
            if (excludeId != null && c.getId().equals(excludeId)) continue;
            if (c.getName().trim().equalsIgnoreCase(newName.trim())) {
                return c;
            }
            java.util.List<String> existingWords = getCleanWords(c.getName());
            int sharedCount = 0;
            for (String w : newWords) {
                if (existingWords.contains(w)) {
                    sharedCount++;
                }
            }
            if (sharedCount >= 2) {
                return c;
            }
        }
        return null;
    }

    @PostMapping
    public org.springframework.http.ResponseEntity<?> saveCompany(@RequestBody Company company) {
        if (company.getName() == null || company.getName().trim().isEmpty()) {
            return org.springframework.http.ResponseEntity.badRequest().body(java.util.Map.of("message", "Company name is required"));
        }

        List<Company> allCompanies = companyRepository.findAll();
        Company conflict = findSharedWordsConflict(company.getName(), allCompanies, company.getId());
        if (conflict != null) {
            return org.springframework.http.ResponseEntity.badRequest().body(java.util.Map.of(
                "message", "Company name cannot be registered because it shares two or more core words with existing company: '" + conflict.getName() + "'"
            ));
        }

        Company existing = companyRepository.findByName(company.getName());
        if (existing != null) {
            if (company.getAddress() != null) existing.setAddress(company.getAddress());
            if (company.getGstNumber() != null) existing.setGstNumber(company.getGstNumber());
            if (company.getPhoneNumber() != null) existing.setPhoneNumber(company.getPhoneNumber());
            if (company.getBankAccountNumber() != null) existing.setBankAccountNumber(company.getBankAccountNumber());
            if (company.getIfscCode() != null) existing.setIfscCode(company.getIfscCode());
            return org.springframework.http.ResponseEntity.ok(companyRepository.save(existing));
        }
        return org.springframework.http.ResponseEntity.ok(companyRepository.save(company));
    }

    @DeleteMapping("/all")
    public org.springframework.http.ResponseEntity<?> deleteAllCompanies() {
        companyRepository.deleteAll();
        return org.springframework.http.ResponseEntity.ok(java.util.Map.of("message", "All companies deleted successfully"));
    }

    @DeleteMapping("/{id}")
    public void deleteCompany(@PathVariable Long id) {
        companyRepository.deleteById(id);
    }
}

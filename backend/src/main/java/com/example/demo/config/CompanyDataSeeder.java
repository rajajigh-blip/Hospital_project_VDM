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

    @Transactional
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
            List<String> initialCompanies = Arrays.asList(
                    "AMSAM ELECTRICALS",
                    "AMUTHINI SURGICALS VRIDHACHALAM",
                    "ANBARASAN ELAMANGALAM",
                    "ANBAZHAGAN OPSET PRINTERS",
                    "ANBU TRADERS",
                    "ANDAVER TRADERS",
                    "ANTROCARE ENTERPRISES",
                    "APPLE SUTURE INVENT",
                    "AQUA TECH VRIDHACHALAM",
                    "AYYAKANNU SEPTIC TANK CLEANING VIRUDHACHALAM",
                    "BALAJI INDUSTRIES",
                    "BARANI GAS AND HARWARE",
                    "BRIGHT DENTAL EQUIPMENTS",
                    "CBE NLG DT SSSI CO-OP SOCIETY",
                    "CDPSI CO OP SOCIETY",
                    "CHANDRA REWI9NDING WORKS",
                    "CHENNAI ALUMINIUM & HARWARS",
                    "CHILL MAKERS SERVICE",
                    "COMPUTER SERVICE CHARGE",
                    "CUDDALORE CO OPRAT (STATIONERY)",
                    "CUDDALORE DISTRICT PRINTERS",
                    "CUDDALORE VACCINE",
                    "DBS ENGINEERING SERVICE",
                    "DINESH COMPUTER SERVICE VRIDHACHALAM.",
                    "DONVEY INFRA ENERGY",
                    "ESAR ENTERPRISES",
                    "ESK IMPLANTS",
                    "G.S COMPUTER VIRUDHACHALAM",
                    "GESCO HEALTH CARE",
                    "GIRIAS INVESTMENT PVT LTD",
                    "GOODS VECHCLE -LORRY RENT",
                    "GRACE ORTHO CARE",
                    "GS HEALTH CARE",
                    "GURU PAPERS STORE",
                    "HI-TECH AQUA R.O SYSTEM",
                    "IMS ELECTO CARE",
                    "INDUSTRIAL BEARING AND SERVICE WORKS",
                    "INT BIO TECH AND DIAGNOSTICS",
                    "J M MEDICAL SYSTEMS",
                    "JAMUNALI DIET CONTRACOTOR",
                    "JAYON IMPLANTS",
                    "JEMIMA INDAN GAS AGENCY",
                    "JJ STICKERS KEY PLACE",
                    "JOTHI PAPER STATIONARY VIRUDHACHALAM",
                    "KALKI MEDICAL ENTERPRISES",
                    "LEXBAX INDIA PVT LTD",
                    "LIFE CARE ENTERPRISES",
                    "MALAR MEDICAL CENTER VRIDHACHALAM",
                    "MAMMU HOTELS",
                    "MATHISH SERVICE",
                    "MEDI GLOBE SYSTEMS, PONDICHERRY.",
                    "MEDI SAGAR",
                    "MEDI SEARCH",
                    "MOULI DIAGNOSTICS",
                    "MRT GRAND RESIDENCY",
                    "MURUGAN FURNITURE WORKS",
                    "MUTHALVAR MARUNTHAGAM VRIDHACHALAM",
                    "MUTHUKUMAR DIET CONTRACTOR",
                    "MVM BILLS",
                    "N L C INDIA LIMITED",
                    "NATIONAL STEEL PRODECT CHENNAI",
                    "ORGINE HEALTH CARE",
                    "ORTHO CAER",
                    "PACHAIYAMMAN LABOUR WELDING WORKS",
                    "PHOENIX MEDICAL SYSTEMS PVT LTD",
                    "PONDICHERRY SOLID WASTE MANAGEMENT COMPANY PVT LTD",
                    "PRABATH SUPER STORE",
                    "PROFESSIONAL DIAGNOSTIC LAB",
                    "RADX MEDICAL SYSTEM LLP",
                    "RAJ ARTS SIGN",
                    "RAJA PRINTERS ,BANNERS & STATIONARY",
                    "RAJAN TV CENTER VRIDHCHALAM",
                    "RAMDEV ELECTRICALS",
                    "RASI HARDWARE",
                    "REDEEMS SURGICALS",
                    "RM SURGICALS",
                    "S V JAYARAMA MUDHALIYAR & SONS",
                    "SAKTHI PHARMA SURGICALS",
                    "SANJAY MEDICAL AGENCY VRIDHACHALAM",
                    "SENTHIL MURUGAN TRANSPORT VIRUDHACHALAM",
                    "SETHU MEDICAL CENTER",
                    "SIDHARTH HOSPITAL",
                    "SK TRADERS VRIDHACHALAM",
                    "SM TRASPORT CUDDALORE",
                    "SONA MEDICAL EQUIPMENTS",
                    "SRI GURU MARKETING",
                    "SRI KARPAGAVINAYAGA AGENCY VRIDHACHALAM",
                    "SRI MADURA SWEET &BAKKERY",
                    "SRI MURUGAN ATCHAGAM",
                    "SRI MURUGAN PRINTERS",
                    "SRI RAJAIYAN AGENCIES, SRI RAJAIYAN AGENCIES, Trichy - 02",
                    "SRI SRINIVASA ELECTRICAL",
                    "SRI VIRUDHAMBIKAI PHARMA",
                    "SRI VIRUTHAMBIKAI LINERS",
                    "SRI VIRUTHAMBIKAI PLASTIC STORES",
                    "SRINIVASAN DIET CONTRACTOR",
                    "STAR OPSET PRINTERS",
                    "SURGEON MEDICAL ENGINEERING - SELAM -30",
                    "TETRAMED SURGICAL CHENNAI",
                    "THE COIMBATORE AND NILGIRIS DISTRICTS SMALL SCALE SERVICE INDUSTRIAL CO-OPERATIVE SOCIETY LTD FIRE SEFTY",
                    "THILLLAI ELECTRICAL AGENCES VRIDHACHALAM",
                    "THIRD EYE VISION",
                    "TNTC RAISE BILL TAMILNADU CIVIL SUPPLY",
                    "TRAVEL EXPENSES",
                    "V N TRANSPORT",
                    "VINAIR GASES PVT LTD CHENNAI-46",
                    "VIRUTHAI TRADERS",
                    "VIWIN COMPUTER AND PRINTERS",
                    "VN MEDICAL SERVICES,CHENNAI-33",
                    "YOOSOOF STORES"
            );

            int addedCount = 0;
            for (String name : initialCompanies) {
                if (companyRepository.findByName(name) == null) {
                    Company c = new Company();
                    c.setName(name);
                    companyRepository.save(c);
                    addedCount++;
                }
            }
            
            System.out.println("Company database checked/seeded. Added " + addedCount + " new records.");
    }
}

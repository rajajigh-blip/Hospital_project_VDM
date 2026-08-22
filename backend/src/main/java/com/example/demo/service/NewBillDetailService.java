package com.example.demo.service;

import com.example.demo.entity.NewBillDetail;
import com.example.demo.repository.NewBillDetailRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import com.example.demo.repository.StockOfficerBillRepository;
import com.example.demo.entity.StockOfficerBill;
import com.example.demo.repository.A1Repository;
import com.example.demo.repository.A2Repository;
import com.example.demo.repository.A3Repository;
import com.example.demo.repository.A4Repository;
import com.example.demo.repository.AssistantBillRepository;
import com.example.demo.repository.ApprovalBillRepository;
import com.example.demo.repository.ApprovedBillRepository;
import com.example.demo.repository.RejectedBillRepository;
import com.example.demo.repository.BillSectionOfficerBillRepository;
import com.example.demo.entity.BillSectionOfficerBill;
import org.springframework.transaction.annotation.Transactional;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

@Service
public class NewBillDetailService {

    @Autowired
    private NewBillDetailRepository repository;

    @Autowired
    private StockOfficerBillRepository stockOfficerBillRepository;

    @Autowired private A1Repository a1Repository;
    @Autowired private A2Repository a2Repository;
    @Autowired private A3Repository a3Repository;
    @Autowired private A4Repository a4Repository;
    @Autowired private AssistantBillRepository assistantBillRepository;
    @Autowired private ApprovalBillRepository approvalBillRepository;
    @Autowired private ApprovedBillRepository approvedBillRepository;
    @Autowired private RejectedBillRepository rejectedBillRepository;
    @Autowired private BillSectionOfficerBillRepository billSectionOfficerBillRepository;

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional
    public int bulkDeleteBills(List<String> regNos) {
        int count = 0;
        for (String regNo : regNos) {
            boolean deletedAny = false;

            // Wipe the bill from all workflow tables using JPQL
            int deletedStockOfficer = entityManager.createQuery("DELETE FROM StockOfficerBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedA1 = entityManager.createQuery("DELETE FROM A1 WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedA2 = entityManager.createQuery("DELETE FROM A2 WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedA3 = entityManager.createQuery("DELETE FROM A3 WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedA4 = entityManager.createQuery("DELETE FROM A4 WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedAssistant = entityManager.createQuery("DELETE FROM AssistantBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedApproval = entityManager.createQuery("DELETE FROM ApprovalBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedApproved = entityManager.createQuery("DELETE FROM ApprovedBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedRejected = entityManager.createQuery("DELETE FROM RejectedBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            int deletedBillSection = entityManager.createQuery("DELETE FROM BillSectionOfficerBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();

            if (deletedStockOfficer > 0 || deletedA1 > 0 || deletedA2 > 0 || deletedA3 > 0 || deletedA4 > 0 
                || deletedAssistant > 0 || deletedApproval > 0 || deletedApproved > 0 || deletedRejected > 0 || deletedBillSection > 0) {
                deletedAny = true;
            }

            // Finally delete the master record if it exists
            Optional<NewBillDetail> opt = repository.findByBillRegisterNo(regNo);
            if (opt.isPresent()) {
                repository.deleteById(opt.get().getId());
                deletedAny = true;
            }

            if (deletedAny) {
                count++;
            }
        }
        return count;
    }

    public void deleteById(Long id) {
        repository.deleteById(id);
    }

    public int extractYearFromBill(NewBillDetail b) {
        if (b != null) {
            if (b.getReceivedDate() != null) {
                return b.getReceivedDate().getYear();
            }
            if (b.getInvoiceDate() != null) {
                return b.getInvoiceDate().getYear();
            }
            if (b.getBillRegisterNo() != null && b.getBillRegisterNo().contains("-")) {
                try {
                    String yearPart = b.getBillRegisterNo().substring(0, b.getBillRegisterNo().indexOf("-")).trim();
                    if (yearPart.matches("\\d{4}")) {
                        return Integer.parseInt(yearPart);
                    }
                } catch (Exception e) {}
            }
        }
        return java.time.Year.now().getValue();
    }

    public int extractSeqFromRegNo(String regNo, int targetYear) {
        if (regNo == null || regNo.trim().isEmpty()) return -1;
        String str = regNo.trim();
        String[] parts = str.split("[-/\\s]+");
        String yearStr = String.valueOf(targetYear);
        for (int i = parts.length - 1; i >= 0; i--) {
            String p = parts[i].replaceAll("\\D", "");
            if (!p.isEmpty() && !p.equals(yearStr)) {
                try {
                    int val = Integer.parseInt(p);
                    if (val > 1000000) val -= 1000000;
                    return val;
                } catch (Exception e) {}
            }
        }
        return -1;
    }

    public String generateNextBillRegisterNoForDate(String dateStr) {
        int targetYear = java.time.Year.now().getValue();
        if (dateStr != null && !dateStr.trim().isEmpty()) {
            String clean = dateStr.trim();
            if (clean.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
                try { targetYear = Integer.parseInt(clean.substring(0, 4)); } catch (Exception e) {}
            } else if (clean.matches("^\\d{2}[-/]\\d{2}[-/]\\d{4}$")) {
                String[] parts = clean.split("[-/]");
                try { targetYear = Integer.parseInt(parts[2]); } catch (Exception e) {}
            }
        }
        return generateNextBillRegisterNoForYear(targetYear);
    }

    public String generateNextBillRegisterNoForYear(int targetYear) {
        List<NewBillDetail> all = repository.findAll();
        int max = 0;
        for (NewBillDetail b : all) {
            int bYear = extractYearFromBill(b);
            if (bYear == targetYear) {
                int seq = extractSeqFromRegNo(b.getBillRegisterNo(), targetYear);
                if (seq > max) {
                    max = seq;
                }
            }
        }
        return targetYear + "-" + (max + 1);
    }

    public String generateNextBillRegisterNo() {
        return generateNextBillRegisterNoForYear(java.time.Year.now().getValue());
    }

    private void cleanCompanyAddress(NewBillDetail bill) {
        if (bill != null && bill.getCompanyNameAndAddress() != null) {
            String nameAndAddr = bill.getCompanyNameAndAddress().trim();
            String upper = nameAndAddr.toUpperCase();
            if (upper.startsWith("SRI RAJAIYAN AGENCIES") || upper.startsWith("SRI RAJAIYAN AGENCY")) {
                bill.setCompanyNameAndAddress("SRI RAJAIYAN AGENCIES, SRI RAJAIYAN AGENCIES, Trichy - 02");
            }
        }
    }

    public NewBillDetail saveBillDetail(NewBillDetail billDetail, MultipartFile invoiceFile, MultipartFile supplyOrderFile) throws IOException {
        cleanCompanyAddress(billDetail);
        int targetYear = extractYearFromBill(billDetail);
        int seq = extractSeqFromRegNo(billDetail.getBillRegisterNo(), targetYear);

        if (seq <= 0) {
            billDetail.setBillRegisterNo(generateNextBillRegisterNoForYear(targetYear));
        } else {
            billDetail.setBillRegisterNo(targetYear + "-" + seq);
        }

        if (repository.findByBillRegisterNo(billDetail.getBillRegisterNo()).isPresent()) {
            // If conflict, assign next available sequence for that year
            billDetail.setBillRegisterNo(generateNextBillRegisterNoForYear(targetYear));
        }

        if (checkDuplicateExists(billDetail.getInvoiceNo(), billDetail.getCompanyNameAndAddress(), null)) {
            throw new RuntimeException("DUPLICATE INVOICE ERROR: This Invoice Number already exists for the selected company! / நகல் விலைப்பட்டியல் பிழை: இந்த விலைப்பட்டியல் எண் ஏற்கனவே இந்த நிறுவனத்திற்குப் பதிவாகியுள்ளது!");
        }

    if (invoiceFile != null && !invoiceFile.isEmpty()) {
        billDetail.setAttachedInvoiceName(invoiceFile.getOriginalFilename());
        billDetail.setAttachedInvoiceType(invoiceFile.getContentType());
        billDetail.setAttachedInvoiceData(invoiceFile.getBytes());
    }

    if (supplyOrderFile != null && !supplyOrderFile.isEmpty()) {
        billDetail.setAttachedSupplyOrderName(supplyOrderFile.getOriginalFilename());
        billDetail.setAttachedSupplyOrderType(supplyOrderFile.getContentType());
        billDetail.setAttachedSupplyOrderData(supplyOrderFile.getBytes());
    }

    billDetail.setCreatedAt(LocalDateTime.now());
    billDetail.setUpdatedAt(LocalDateTime.now());
    
    String targetSO = billDetail.getTargetStockOfficer();
    if (targetSO == null || targetSO.trim().isEmpty()) {
        targetSO = billDetail.getBillForwardTo();
    }
    if (targetSO == null || targetSO.trim().isEmpty()) {
        targetSO = "Stock Officer-1";
    }
    
    billDetail.setTargetStockOfficer(targetSO);
    billDetail.setBillForwardTo(targetSO);
    billDetail.setCurrentStage("REGISTERING");
    billDetail.setBillStatus("REGISTERING");
    billDetail.setPendingPaid("Process");

    NewBillDetail saved = repository.save(billDetail);

    // Create Route 1 entry for Stock Officer
    StockOfficerBill officerBill = new StockOfficerBill();
    officerBill.setTargetOfficer(targetSO);
    officerBill.setBillRegisterNo(saved.getBillRegisterNo());
    officerBill.setReceivedDate(saved.getReceivedDate());
    officerBill.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
    officerBill.setInvoiceNo(saved.getInvoiceNo());
    officerBill.setInvoiceDate(saved.getInvoiceDate());
    officerBill.setAmount(saved.getAmount());
    officerBill.setAttachedInvoiceName(saved.getAttachedInvoiceName());
    officerBill.setAttachedInvoiceType(saved.getAttachedInvoiceType());
    officerBill.setAttachedInvoiceData(saved.getAttachedInvoiceData());
    officerBill.setAttachedSupplyOrderName(saved.getAttachedSupplyOrderName());
    officerBill.setAttachedSupplyOrderType(saved.getAttachedSupplyOrderType());
    officerBill.setAttachedSupplyOrderData(saved.getAttachedSupplyOrderData());
    officerBill.setSupplyOrderNo(saved.getSupplyOrderNo());
    officerBill.setSupplyOrderDate(saved.getSupplyOrderDate());
    officerBill.setSupplyTo(saved.getSupplyTo());
    officerBill.setCreatedAt(LocalDateTime.now());
    stockOfficerBillRepository.save(officerBill);

    // Create/update Route 2 entry for Billing Section Officer
    java.util.Optional<BillSectionOfficerBill> existingSecOpt = billSectionOfficerBillRepository.findByBillRegisterNo(saved.getBillRegisterNo());
    BillSectionOfficerBill sectionBill = existingSecOpt.orElseGet(BillSectionOfficerBill::new);
    sectionBill.setBillRegisterNo(saved.getBillRegisterNo());
    sectionBill.setReceivedDate(saved.getReceivedDate());
    sectionBill.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
    sectionBill.setInvoiceNo(saved.getInvoiceNo());
    sectionBill.setInvoiceDate(saved.getInvoiceDate());
    sectionBill.setAmount(saved.getAmount());
    if (sectionBill.getCreatedAt() == null) {
        sectionBill.setCreatedAt(LocalDateTime.now());
    }
    sectionBill.setStatus("PENDING");
    billSectionOfficerBillRepository.save(sectionBill);

    return saved;
}

    public List<NewBillDetail> saveBulkBills(List<NewBillDetail> bills) {
        java.util.Map<Integer, Integer> maxSeqByYear = new java.util.HashMap<>();
        List<NewBillDetail> all = repository.findAll();
        for (NewBillDetail b : all) {
            int yr = extractYearFromBill(b);
            String regNo = b.getBillRegisterNo();
            if (regNo != null) {
                String numPart = regNo.contains("-") ? regNo.substring(regNo.lastIndexOf("-") + 1) : regNo;
                try {
                    int val = Integer.parseInt(numPart.replaceAll("\\D", ""));
                    if (val > 1000000) val -= 1000000;
                    maxSeqByYear.put(yr, Math.max(maxSeqByYear.getOrDefault(yr, 0), val));
                } catch (Exception e) {}
            }
        }

        java.util.Set<String> batchInvoices = new java.util.HashSet<>();

        for (NewBillDetail bill : bills) {
            cleanCompanyAddress(bill);
            int targetYear = extractYearFromBill(bill);
            
            String invoiceNo = bill.getInvoiceNo();
            String companyNameAndAddress = bill.getCompanyNameAndAddress();
            
            if (invoiceNo != null && !invoiceNo.isBlank()) {
                String normalizedInvoice = invoiceNo.trim().toLowerCase();
                String coreCompany = getCoreCompanyName(companyNameAndAddress).toLowerCase();
                String batchKey = coreCompany + "|" + normalizedInvoice;
                
                // Check if duplicate exists in the database
                if (checkDuplicateExists(invoiceNo, companyNameAndAddress, null)) {
                    throw new RuntimeException(
                        "DUPLICATE INVOICE in row: Invoice No '" + invoiceNo +
                        "' already exists for company '" + companyNameAndAddress.split(",")[0].trim() + "'. / நகல் விலைப்பட்டியல் பிழை: விலைப்பட்டியல் எண் '" + invoiceNo +
                        "' ஏற்கனவே '" + companyNameAndAddress.split(",")[0].trim() + "' நிறுவனத்திற்குப் பதிவாகியுள்ளது.");
                }
                
                // Check if duplicate exists in this bulk upload batch itself
                if (batchInvoices.contains(batchKey)) {
                    throw new RuntimeException(
                        "DUPLICATE INVOICE in upload batch: Invoice No '" + invoiceNo +
                        "' is duplicated in your Excel sheet for company '" + companyNameAndAddress.split(",")[0].trim() + "'. / நகல் விலைப்பட்டியல் பிழை: உங்கள் எக்செல் தாளில் '" + companyNameAndAddress.split(",")[0].trim() + "' நிறுவனத்திற்கு விலைப்பட்டியல் எண் '" + invoiceNo + "' இரண்டு முறை பதிவாகியுள்ளது.");
                }
                
                batchInvoices.add(batchKey);
            }

            if (bill.getBillRegisterNo() == null || bill.getBillRegisterNo().trim().isEmpty()) {
                int nextSeq = maxSeqByYear.getOrDefault(targetYear, 0) + 1;
                maxSeqByYear.put(targetYear, nextSeq);
                bill.setBillRegisterNo(targetYear + "-" + nextSeq);
            } else {
                String regNo = bill.getBillRegisterNo().trim();
                if (!regNo.startsWith(targetYear + "-")) {
                    String numPart = regNo.contains("-") ? regNo.substring(regNo.lastIndexOf("-") + 1) : regNo;
                    int seq = 1;
                    try {
                        seq = Integer.parseInt(numPart.replaceAll("\\D", ""));
                        if (seq > 1000000) seq -= 1000000;
                    } catch (Exception e) {}
                    bill.setBillRegisterNo(targetYear + "-" + seq);
                }
            }
            bill.setCreatedAt(LocalDateTime.now());
            bill.setUpdatedAt(LocalDateTime.now());
            bill.setBillStatus("REGISTERING");

            @SuppressWarnings("unused")
            NewBillDetail saved = repository.save(bill);

            // No immediate forward during bulk upload.
        }
        return bills;
    }

    public static String getCoreCompanyName(String name) {
        if (name == null) return "";
        String clean = name.split(",")[0];
        clean = clean.toLowerCase()
                     .replaceAll("\\b(private|limited|pvt|ltd|co|company|corp|corporation)\\b", " ")
                     .replaceAll("[^a-z0-9\\s]", " ")
                     .replaceAll("\\s+", " ")
                     .trim();
        String[] words = clean.split(" ");
        if (words.length >= 2) {
            return words[0] + " " + words[1];
        } else if (words.length == 1) {
            return words[0];
        }
        return "";
    }

    private boolean checkDuplicateExists(String invoiceNo, String companyName, Long excludeId) {
        if (invoiceNo == null || invoiceNo.isBlank()) return false;
        List<NewBillDetail> sameInvoiceBills = repository.findByInvoiceNoIgnoreCase(invoiceNo.trim());
        if (sameInvoiceBills.isEmpty()) return false;
        
        if (companyName == null || companyName.isBlank()) {
            return sameInvoiceBills.stream()
                .anyMatch(b -> excludeId == null || !b.getId().equals(excludeId));
        }
        
        String inputCore = getCoreCompanyName(companyName);
        if (inputCore.isBlank()) return false;
        
        return sameInvoiceBills.stream()
            .anyMatch(b -> (excludeId == null || !b.getId().equals(excludeId)) &&
                           getCoreCompanyName(b.getCompanyNameAndAddress()).equalsIgnoreCase(inputCore));
    }

    // ── Check if an invoice number is a duplicate for a given company ──────────
    public boolean isInvoiceDuplicate(String invoiceNo, String companyName) {
        return checkDuplicateExists(invoiceNo, companyName, null);
    }

    public Optional<NewBillDetail> getDuplicateInvoice(String invoiceNo, String companyName) {
        if (invoiceNo == null || invoiceNo.isBlank()) return Optional.empty();
        List<NewBillDetail> sameInvoiceBills = repository.findByInvoiceNoIgnoreCase(invoiceNo.trim());
        if (sameInvoiceBills.isEmpty()) return Optional.empty();
        
        if (companyName == null || companyName.isBlank()) {
            return Optional.of(sameInvoiceBills.get(0));
        }
        
        String inputCore = getCoreCompanyName(companyName);
        if (inputCore.isBlank()) return Optional.empty();
        
        return sameInvoiceBills.stream()
            .filter(b -> getCoreCompanyName(b.getCompanyNameAndAddress()).equalsIgnoreCase(inputCore))
            .findFirst();
    }

    @Transactional
    public void resequenceAllBills() {
        List<NewBillDetail> all = repository.findAll();
        if (all.isEmpty()) return;

        java.util.Map<Integer, List<NewBillDetail>> billsByYear = new java.util.TreeMap<>();
        for (NewBillDetail b : all) {
            int yr = extractYearFromBill(b);
            billsByYear.computeIfAbsent(yr, k -> new java.util.ArrayList<>()).add(b);
        }

        for (java.util.Map.Entry<Integer, List<NewBillDetail>> entry : billsByYear.entrySet()) {
            int yr = entry.getKey();
            List<NewBillDetail> yearBills = entry.getValue();
            yearBills.sort((a, b) -> {
                java.time.LocalDate da = a.getReceivedDate() != null ? a.getReceivedDate() : a.getInvoiceDate();
                java.time.LocalDate db = b.getReceivedDate() != null ? b.getReceivedDate() : b.getInvoiceDate();
                if (da != null && db != null) {
                    int c = da.compareTo(db);
                    if (c != 0) return c;
                } else if (da != null) {
                    return -1;
                } else if (db != null) {
                    return 1;
                }
                return Long.compare(a.getId() != null ? a.getId() : 0L, b.getId() != null ? b.getId() : 0L);
            });

            int seq = 1;
            for (NewBillDetail bill : yearBills) {
                String newRegNo = yr + "-" + seq;
                String oldRegNo = bill.getBillRegisterNo();
                if (!newRegNo.equals(oldRegNo)) {
                    bill.setBillRegisterNo(newRegNo);
                    if (oldRegNo != null && !oldRegNo.isEmpty()) {
                        try {
                            entityManager.createQuery("UPDATE StockOfficerBill SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE A1 SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE A2 SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE A3 SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE A4 SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE AssistantBill SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE ApprovalBill SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE ApprovedBill SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE RejectedBill SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                            entityManager.createQuery("UPDATE BillSectionOfficerBill SET billRegisterNo = :newRegNo WHERE billRegisterNo = :oldRegNo")
                                .setParameter("newRegNo", newRegNo).setParameter("oldRegNo", oldRegNo).executeUpdate();
                        } catch (Exception e) {}
                    }
                }
                seq++;
            }
            repository.saveAll(yearBills);
        }
    }

    public List<NewBillDetail> getAllBillDetails() {
        try {
            resequenceAllBills();
        } catch (Exception e) {}
        return repository.findAll();
    }

    public org.springframework.data.domain.Page<NewBillDetail> getAllBillDetailsPaginated(org.springframework.data.domain.Pageable pageable) {
        try {
            resequenceAllBills();
        } catch (Exception e) {}
        return repository.findAll(pageable);
    }

    public org.springframework.data.domain.Page<NewBillDetail> getRegisteringBillsPaginated(org.springframework.data.domain.Pageable pageable) {
        return repository.findRegisteringBills(pageable);
    }

    public org.springframework.data.domain.Page<NewBillDetail> getMasterBillsPaginated(org.springframework.data.domain.Pageable pageable) {
        return repository.findByBillStatusNotOrderByIdDesc("REGISTERING", pageable);
    }

    // ── Update Bill Detail ────────────────────────────────────────────────────────
    public NewBillDetail updateBillDetail(Long id, java.util.Map<String, Object> payload) {
        return repository.findById(id).map(bill -> {
            if (payload.containsKey("billRegisterNo") && payload.get("billRegisterNo") != null)
                bill.setBillRegisterNo(payload.get("billRegisterNo").toString());
            if (payload.containsKey("receivedDate") && payload.get("receivedDate") != null
                    && !payload.get("receivedDate").toString().isBlank())
                bill.setReceivedDate(java.time.LocalDate.parse(payload.get("receivedDate").toString()));
            if (payload.containsKey("companyNameAndAddress"))
                bill.setCompanyNameAndAddress(payload.get("companyNameAndAddress") != null ? payload.get("companyNameAndAddress").toString() : null);
            if (payload.containsKey("invoiceNo"))
                bill.setInvoiceNo(payload.get("invoiceNo") != null ? payload.get("invoiceNo").toString() : null);
            if (payload.containsKey("invoiceDate") && payload.get("invoiceDate") != null
                    && !payload.get("invoiceDate").toString().isBlank())
                bill.setInvoiceDate(java.time.LocalDate.parse(payload.get("invoiceDate").toString()));
            if (payload.containsKey("amount") && payload.get("amount") != null
                    && !payload.get("amount").toString().isBlank())
                bill.setAmount(Double.parseDouble(payload.get("amount").toString()));
            if (payload.containsKey("supplyOrderNo"))
                bill.setSupplyOrderNo(payload.get("supplyOrderNo") != null ? payload.get("supplyOrderNo").toString() : null);
            if (payload.containsKey("supplyOrderDate") && payload.get("supplyOrderDate") != null
                    && !payload.get("supplyOrderDate").toString().isBlank())
                bill.setSupplyOrderDate(java.time.LocalDate.parse(payload.get("supplyOrderDate").toString()));
            if (payload.containsKey("supplyTo"))
                bill.setSupplyTo(payload.get("supplyTo") != null ? payload.get("supplyTo").toString() : null);

            // ── Duplicate invoice check excluding this bill ID ────────────────
            if (checkDuplicateExists(bill.getInvoiceNo(), bill.getCompanyNameAndAddress(), id)) {
                throw new RuntimeException("DUPLICATE INVOICE ERROR: This Invoice Number already exists for the selected company! / நகல் விலைப்பட்டியல் பிழை: இந்த விலைப்பட்டியல் எண் ஏற்கனவே இந்த நிறுவனத்திற்குப் பதிவாகியுள்ளது!");
            }

            bill.setUpdatedAt(LocalDateTime.now());
            return repository.save(bill);
        }).orElseThrow(() -> new RuntimeException("Bill not found with id " + id));
    }


    public int bulkForwardToStockOfficer(List<Long> ids, String stockOfficer) {
        int count = 0;
        for (Long id : ids) {
            Optional<NewBillDetail> opt = repository.findById(id);
            if (opt.isPresent()) {
                NewBillDetail bill = opt.get();
                bill.setBillForwardTo(stockOfficer);
                bill.setTargetStockOfficer(stockOfficer);
                bill.setCurrentStage("STOCK_OFFICER");
                bill.setBillStatus("FORWARDED_TO_STOCK");
                bill.setPendingPaid("Process");
                bill.setUpdatedAt(LocalDateTime.now());
                repository.save(bill);

                // Also create/update StockOfficerBill entry
                java.util.Optional<StockOfficerBill> existingStockOpt = stockOfficerBillRepository.findByBillRegisterNo(bill.getBillRegisterNo());
                StockOfficerBill officerBill = existingStockOpt.orElseGet(StockOfficerBill::new);
                officerBill.setStatus("PENDING");
                officerBill.setTargetOfficer(stockOfficer);
                officerBill.setBillRegisterNo(bill.getBillRegisterNo());
                officerBill.setReceivedDate(bill.getReceivedDate());
                officerBill.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
                officerBill.setInvoiceNo(bill.getInvoiceNo());
                officerBill.setInvoiceDate(bill.getInvoiceDate());
                officerBill.setAmount(bill.getAmount());
                officerBill.setAttachedInvoiceName(bill.getAttachedInvoiceName());
                officerBill.setAttachedInvoiceType(bill.getAttachedInvoiceType());
                officerBill.setAttachedInvoiceData(bill.getAttachedInvoiceData());
                officerBill.setAttachedSupplyOrderName(bill.getAttachedSupplyOrderName());
                officerBill.setAttachedSupplyOrderType(bill.getAttachedSupplyOrderType());
                officerBill.setAttachedSupplyOrderData(bill.getAttachedSupplyOrderData());
                officerBill.setSupplyOrderNo(bill.getSupplyOrderNo());
                officerBill.setSupplyOrderDate(bill.getSupplyOrderDate());
                officerBill.setSupplyTo(bill.getSupplyTo());
                officerBill.setCreatedAt(LocalDateTime.now());
                stockOfficerBillRepository.save(officerBill);

                // Also create/update BillSectionOfficerBill entry (Route 2)
                java.util.Optional<BillSectionOfficerBill> existingSecOpt = billSectionOfficerBillRepository.findByBillRegisterNo(bill.getBillRegisterNo());
                BillSectionOfficerBill sectionBill = existingSecOpt.orElseGet(BillSectionOfficerBill::new);
                sectionBill.setBillRegisterNo(bill.getBillRegisterNo());
                sectionBill.setReceivedDate(bill.getReceivedDate());
                sectionBill.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
                sectionBill.setInvoiceNo(bill.getInvoiceNo());
                sectionBill.setInvoiceDate(bill.getInvoiceDate());
                sectionBill.setAmount(bill.getAmount());
                if (sectionBill.getCreatedAt() == null) {
                    sectionBill.setCreatedAt(LocalDateTime.now());
                }
                sectionBill.setStatus("PENDING");
                billSectionOfficerBillRepository.save(sectionBill);

                count++;
            }
        }
        return count;
    }

    @Transactional
    public void clearAllData() {
        a1Repository.deleteAll();
        a2Repository.deleteAll();
        a3Repository.deleteAll();
        a4Repository.deleteAll();
        assistantBillRepository.deleteAll();
        approvalBillRepository.deleteAll();
        approvedBillRepository.deleteAll();
        rejectedBillRepository.deleteAll();
        billSectionOfficerBillRepository.deleteAll();
        stockOfficerBillRepository.deleteAll();
        repository.deleteAll();
    }
}


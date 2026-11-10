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
import java.util.Set;

import com.example.demo.entity.DeletedBill;
import com.example.demo.repository.DeletedBillRepository;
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
import com.example.demo.entity.AssistantBill;
import com.example.demo.entity.A1;
import com.example.demo.entity.A2;
import com.example.demo.entity.A3;
import com.example.demo.entity.ApprovalBill;
import com.example.demo.entity.Company;
import com.example.demo.repository.CompanyRepository;
import org.springframework.transaction.annotation.Transactional;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

@Service
public class NewBillDetailService {

    @Autowired
    private NewBillDetailRepository repository;

    @Autowired
    private StockOfficerBillRepository stockOfficerBillRepository;

    @Autowired private CompanyRepository companyRepository;
    @Autowired private A1Repository a1Repository;
    @Autowired private A2Repository a2Repository;
    @Autowired private A3Repository a3Repository;
    @Autowired private A4Repository a4Repository;
    @Autowired private AssistantBillRepository assistantBillRepository;
    @Autowired private ApprovalBillRepository approvalBillRepository;
    @Autowired private ApprovedBillRepository approvedBillRepository;
    @Autowired private RejectedBillRepository rejectedBillRepository;
    @Autowired private BillSectionOfficerBillRepository billSectionOfficerBillRepository;
    @Autowired private DeletedBillRepository deletedBillRepository;

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional
    public int bulkDeleteBills(List<String> regNos) {
        return bulkDeleteBills(regNos, null, "User", "WORKFLOW", "Deleted from dashboard");
    }

    @Transactional
    public int bulkDeleteBills(List<String> regNos, String deletedBy, String deletedFromStage, String deleteReason) {
        return bulkDeleteBills(regNos, null, deletedBy, deletedFromStage, deleteReason);
    }

    @Transactional
    public int routeBillsToOS(List<String> regNos, List<Long> ids, String routedBy, String reason) {
        Set<String> cleanRegSet = new java.util.LinkedHashSet<>();
        if (regNos != null) {
            for (String r : regNos) {
                if (r != null && !r.trim().isEmpty()) {
                    cleanRegSet.add(r.trim());
                }
            }
        }
        Set<Long> idSet = new java.util.LinkedHashSet<>();
        if (ids != null) {
            for (Long id : ids) {
                if (id != null) idSet.add(id);
            }
        }

        if (cleanRegSet.isEmpty() && idSet.isEmpty()) return 0;

        List<NewBillDetail> targetBills = new java.util.ArrayList<>();
        if (!cleanRegSet.isEmpty() && !idSet.isEmpty()) {
            targetBills = entityManager.createQuery(
                "SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs OR b.id IN :ids", NewBillDetail.class)
                .setParameter("regs", new java.util.ArrayList<>(cleanRegSet))
                .setParameter("ids", new java.util.ArrayList<>(idSet))
                .getResultList();
        } else if (!cleanRegSet.isEmpty()) {
            targetBills = entityManager.createQuery(
                "SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs", NewBillDetail.class)
                .setParameter("regs", new java.util.ArrayList<>(cleanRegSet))
                .getResultList();
        } else if (!idSet.isEmpty()) {
            targetBills = entityManager.createQuery(
                "SELECT b FROM NewBillDetail b WHERE b.id IN :ids", NewBillDetail.class)
                .setParameter("ids", new java.util.ArrayList<>(idSet))
                .getResultList();
        }

        LocalDateTime now = LocalDateTime.now();
        int routedCount = 0;
        List<String> affectedRegNos = new java.util.ArrayList<>();

        for (NewBillDetail mb : targetBills) {
            mb.setRoute1Status("ROUTED_TO_OS");
            mb.setCurrentStage("OS");
            mb.setBillStatus("FORWARDED_TO_DISTRIBUTE");
            mb.setPendingPaid("Process");
            mb.setUpdatedAt(now);
            repository.save(mb);

            String regNo = mb.getBillRegisterNo();
            if (regNo != null && !regNo.isBlank()) {
                affectedRegNos.add(regNo.trim());
                Optional<ApprovalBill> existingAppOpt = approvalBillRepository.findAll().stream()
                        .filter(a -> regNo.equalsIgnoreCase(a.getBillRegisterNo()))
                        .findFirst();

                ApprovalBill app = existingAppOpt.orElseGet(ApprovalBill::new);
                app.setBillRegisterNo(mb.getBillRegisterNo());
                app.setReceivedDate(mb.getReceivedDate());
                app.setCompanyNameAndAddress(mb.getCompanyNameAndAddress());
                app.setInvoiceNo(mb.getInvoiceNo());
                app.setInvoiceDate(mb.getInvoiceDate());
                app.setAmount(mb.getAmount());
                app.setSupplyOrderNo(mb.getSupplyOrderNo());
                app.setSupplyOrderDate(mb.getSupplyOrderDate());
                app.setSupplyTo(mb.getSupplyTo());
                app.setStockBookName(mb.getStockBookName());
                app.setStockBookPageNo(mb.getStockBookPageNo());
                app.setPendingPaid("Process");
                app.setStatus("FORWARDED_TO_DISTRIBUTE");
                app.setSourceAssistant("BILLING_ENTRY");
                app.setAssistantTypeSource("OS");
                app.setApprovalStatus("PENDING");
                app.setForwardedAt(now);
                app.setAttachedInvoiceName(mb.getAttachedInvoiceName());
                app.setAttachedInvoiceType(mb.getAttachedInvoiceType());
                app.setAttachedInvoiceData(mb.getAttachedInvoiceData());
                app.setAttachedSupplyOrderName(mb.getAttachedSupplyOrderName());
                app.setAttachedSupplyOrderType(mb.getAttachedSupplyOrderType());
                app.setAttachedSupplyOrderData(mb.getAttachedSupplyOrderData());

                approvalBillRepository.save(app);
            }
            routedCount++;
        }

        // Clean up from intermediate stock/assistant queues if any
        if (!affectedRegNos.isEmpty()) {
            List<String> intermediateEntities = List.of("StockOfficerBill", "A1", "A2", "A3", "A4", "AssistantBill");
            for (String entity : intermediateEntities) {
                try {
                    entityManager.createQuery("DELETE FROM " + entity + " WHERE billRegisterNo IN :regs")
                            .setParameter("regs", affectedRegNos)
                            .executeUpdate();
                } catch (Exception ignored) {}
            }
        }

        return routedCount > 0 ? routedCount : Math.max(cleanRegSet.size(), idSet.size());
    }

    @Transactional
    public int bulkDeleteBills(List<String> regNos, List<Long> ids, String deletedBy, String deletedFromStage, String deleteReason) {
        Set<String> cleanRegSet = new java.util.LinkedHashSet<>();
        if (regNos != null) {
            for (String r : regNos) {
                if (r != null && !r.trim().isEmpty()) {
                    cleanRegSet.add(r.trim());
                }
            }
        }
        Set<Long> idSet = new java.util.LinkedHashSet<>();
        if (ids != null) {
            for (Long id : ids) {
                if (id != null) idSet.add(id);
            }
        }

        if (cleanRegSet.isEmpty() && idSet.isEmpty()) return 0;

        List<NewBillDetail> targetBills = new java.util.ArrayList<>();
        if (!cleanRegSet.isEmpty() && !idSet.isEmpty()) {
            targetBills = entityManager.createQuery(
                "SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs OR b.id IN :ids", NewBillDetail.class)
                .setParameter("regs", new java.util.ArrayList<>(cleanRegSet))
                .setParameter("ids", new java.util.ArrayList<>(idSet))
                .getResultList();
        } else if (!cleanRegSet.isEmpty()) {
            targetBills = entityManager.createQuery(
                "SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs", NewBillDetail.class)
                .setParameter("regs", new java.util.ArrayList<>(cleanRegSet))
                .getResultList();
        } else if (!idSet.isEmpty()) {
            targetBills = entityManager.createQuery(
                "SELECT b FROM NewBillDetail b WHERE b.id IN :ids", NewBillDetail.class)
                .setParameter("ids", new java.util.ArrayList<>(idSet))
                .getResultList();
        }

        LocalDateTime now = LocalDateTime.now();
        int deletedCount = 0;
        Set<String> affectedRegNos = new java.util.LinkedHashSet<>(cleanRegSet);
        Set<Long> affectedIds = new java.util.LinkedHashSet<>(idSet);

        // 1. Process and save from NewBillDetail
        for (NewBillDetail mb : targetBills) {
            DeletedBill db = new DeletedBill();
            db.setBillRegisterNo(mb.getBillRegisterNo());
            db.setReceivedDate(mb.getReceivedDate());
            db.setCompanyNameAndAddress(mb.getCompanyNameAndAddress());
            db.setInvoiceNo(mb.getInvoiceNo());
            db.setInvoiceDate(mb.getInvoiceDate());
            db.setAmount(mb.getAmount());
            db.setAttachedInvoiceName(mb.getAttachedInvoiceName());
            db.setAttachedInvoiceType(mb.getAttachedInvoiceType());
            db.setAttachedInvoiceData(mb.getAttachedInvoiceData());
            db.setAttachedSupplyOrderName(mb.getAttachedSupplyOrderName());
            db.setAttachedSupplyOrderType(mb.getAttachedSupplyOrderType());
            db.setAttachedSupplyOrderData(mb.getAttachedSupplyOrderData());
            db.setSupplyOrderNo(mb.getSupplyOrderNo());
            db.setSupplyOrderDate(mb.getSupplyOrderDate());
            db.setSupplyTo(mb.getSupplyTo());
            db.setBillForwardTo(mb.getBillForwardTo());
            db.setStockBookName(mb.getStockBookName());
            db.setStockBookPageNo(mb.getStockBookPageNo());
            db.setTargetStockOfficer(mb.getTargetStockOfficer());
            db.setWorkflowType(mb.getWorkflowType());
            db.setOriginalStage(mb.getCurrentStage() != null ? mb.getCurrentStage() : deletedFromStage);
            db.setOriginalStatus(mb.getBillStatus() != null ? mb.getBillStatus() : "PENDING");
            db.setDeletedFromStage(deletedFromStage != null ? deletedFromStage : "WORKFLOW");
            db.setDeletedBy(deletedBy != null ? deletedBy : "User");
            db.setDeleteReason(deleteReason != null ? deleteReason : "Deleted from dashboard");
            db.setDeletedAt(now);

            deletedBillRepository.save(db);

            if (mb.getBillRegisterNo() != null && !mb.getBillRegisterNo().isBlank()) {
                affectedRegNos.add(mb.getBillRegisterNo().trim());
            }
            if (mb.getId() != null) {
                affectedIds.add(mb.getId());
            }
            deletedCount++;
        }

        // 2. Also check Assistant and Approval tables if some bills were only in queue tables
        List<String> queueEntities = List.of("ApprovalBill", "A1", "A2", "A3", "A4", "AssistantBill", "StockOfficerBill");
        Set<String> savedQueueRegs = new java.util.HashSet<>();
        for (String entity : queueEntities) {
            try {
                if (!cleanRegSet.isEmpty()) {
                    List<?> queueBills = entityManager.createQuery("SELECT b FROM " + entity + " b WHERE b.billRegisterNo IN :regs")
                            .setParameter("regs", new java.util.ArrayList<>(cleanRegSet))
                            .getResultList();
                    for (Object qb : queueBills) {
                        try {
                            java.lang.reflect.Method getReg = qb.getClass().getMethod("getBillRegisterNo");
                            String reg = (String) getReg.invoke(qb);
                            if (reg != null && !reg.isBlank()) {
                                affectedRegNos.add(reg.trim());
                                if (targetBills.isEmpty() && !savedQueueRegs.contains(reg.trim())) {
                                    savedQueueRegs.add(reg.trim());
                                    DeletedBill db = new DeletedBill();
                                    db.setBillRegisterNo(reg.trim());

                                    try {
                                        java.lang.reflect.Method getComp = qb.getClass().getMethod("getCompanyNameAndAddress");
                                        db.setCompanyNameAndAddress((String) getComp.invoke(qb));
                                    } catch (Exception ignored) {}

                                    try {
                                        java.lang.reflect.Method getInvNo = qb.getClass().getMethod("getInvoiceNo");
                                        db.setInvoiceNo((String) getInvNo.invoke(qb));
                                    } catch (Exception ignored) {}

                                    try {
                                        java.lang.reflect.Method getInvDate = qb.getClass().getMethod("getInvoiceDate");
                                        db.setInvoiceDate((java.time.LocalDate) getInvDate.invoke(qb));
                                    } catch (Exception ignored) {}

                                    try {
                                        java.lang.reflect.Method getAmt = qb.getClass().getMethod("getAmount");
                                        db.setAmount((Double) getAmt.invoke(qb));
                                    } catch (Exception ignored) {}

                                    try {
                                        java.lang.reflect.Method getRecDate = qb.getClass().getMethod("getReceivedDate");
                                        db.setReceivedDate((java.time.LocalDate) getRecDate.invoke(qb));
                                    } catch (Exception ignored) {}

                                    db.setOriginalStage(deletedFromStage != null ? deletedFromStage : "WORKFLOW");
                                    db.setOriginalStatus("PENDING");
                                    db.setDeletedFromStage(deletedFromStage != null ? deletedFromStage : "WORKFLOW");
                                    db.setDeletedBy(deletedBy != null ? deletedBy : "User");
                                    db.setDeleteReason(deleteReason != null ? deleteReason : "Deleted from dashboard");
                                    db.setDeletedAt(now);

                                    deletedBillRepository.save(db);
                                    deletedCount++;
                                }
                            }
                        } catch (Exception ignored) {}
                    }
                }
            } catch (Exception ignored) {}
        }

        // 3. If targetBills was empty and not saved from queue entities, save minimal DeletedBill entries to ensure Recycle Bin tracking
        if (deletedCount == 0 && !cleanRegSet.isEmpty()) {
            for (String reg : cleanRegSet) {
                if (!savedQueueRegs.contains(reg)) {
                    DeletedBill db = new DeletedBill();
                    db.setBillRegisterNo(reg);
                    db.setDeletedFromStage(deletedFromStage != null ? deletedFromStage : "WORKFLOW");
                    db.setDeletedBy(deletedBy != null ? deletedBy : "User");
                    db.setDeleteReason(deleteReason != null ? deleteReason : "Deleted from dashboard");
                    db.setDeletedAt(now);
                    deletedBillRepository.save(db);
                    deletedCount++;
                }
            }
        }

        // 4. Delete from all active queue tables by billRegisterNo and by id
        for (String entity : queueEntities) {
            try {
                if (!affectedRegNos.isEmpty()) {
                    entityManager.createQuery("DELETE FROM " + entity + " WHERE billRegisterNo IN :regs")
                            .setParameter("regs", new java.util.ArrayList<>(affectedRegNos))
                            .executeUpdate();
                }
                if (!affectedIds.isEmpty()) {
                    entityManager.createQuery("DELETE FROM " + entity + " WHERE id IN :ids")
                            .setParameter("ids", new java.util.ArrayList<>(affectedIds))
                            .executeUpdate();
                }
            } catch (Exception ignored) {}
        }

        // 5. Also remove master NewBillDetail records from active workflow
        try {
            if (!affectedRegNos.isEmpty()) {
                entityManager.createQuery("DELETE FROM NewBillDetail WHERE billRegisterNo IN :regs")
                        .setParameter("regs", new java.util.ArrayList<>(affectedRegNos))
                        .executeUpdate();
            }
            if (!affectedIds.isEmpty()) {
                entityManager.createQuery("DELETE FROM NewBillDetail WHERE id IN :ids")
                        .setParameter("ids", new java.util.ArrayList<>(affectedIds))
                        .executeUpdate();
            }
        } catch (Exception ignored) {}

        return deletedCount > 0 ? deletedCount : Math.max(cleanRegSet.size(), idSet.size());
    }

    @Transactional
    public NewBillDetail restoreDeletedBill(Long deletedBillId) {
        DeletedBill db = deletedBillRepository.findById(deletedBillId)
                .orElseThrow(() -> new RuntimeException("Deleted bill not found with id: " + deletedBillId));

        NewBillDetail bill = new NewBillDetail();
        bill.setBillRegisterNo(db.getBillRegisterNo());
        bill.setReceivedDate(db.getReceivedDate());
        bill.setCompanyNameAndAddress(db.getCompanyNameAndAddress());
        bill.setInvoiceNo(db.getInvoiceNo());
        bill.setInvoiceDate(db.getInvoiceDate());
        bill.setAmount(db.getAmount());
        bill.setAttachedInvoiceName(db.getAttachedInvoiceName());
        bill.setAttachedInvoiceType(db.getAttachedInvoiceType());
        bill.setAttachedInvoiceData(db.getAttachedInvoiceData());
        bill.setAttachedSupplyOrderName(db.getAttachedSupplyOrderName());
        bill.setAttachedSupplyOrderType(db.getAttachedSupplyOrderType());
        bill.setAttachedSupplyOrderData(db.getAttachedSupplyOrderData());
        bill.setSupplyOrderNo(db.getSupplyOrderNo());
        bill.setSupplyOrderDate(db.getSupplyOrderDate());
        bill.setSupplyTo(db.getSupplyTo());
        bill.setBillForwardTo(db.getBillForwardTo());
        bill.setStockBookName(db.getStockBookName());
        bill.setStockBookPageNo(db.getStockBookPageNo());
        bill.setTargetStockOfficer(db.getTargetStockOfficer());
        bill.setWorkflowType(db.getWorkflowType() != null ? db.getWorkflowType() : "WAY_1");
        bill.setCurrentStage(db.getOriginalStage() != null ? db.getOriginalStage() : "REGISTERING");
        bill.setBillStatus(db.getOriginalStatus() != null ? db.getOriginalStatus() : "PENDING");
        bill.setPendingPaid("Process");
        bill.setCreatedAt(LocalDateTime.now());
        bill.setUpdatedAt(LocalDateTime.now());

        NewBillDetail saved = repository.save(bill);

        // Also recreate in the stage table it was deleted from
        String stage = db.getDeletedFromStage();
        if (stage == null || stage.isBlank()) stage = db.getOriginalStage();

        if ("STOCK_OFFICER".equalsIgnoreCase(stage) || (stage != null && stage.startsWith("Stock Officer"))) {
            StockOfficerBill sob = new StockOfficerBill();
            sob.setTargetOfficer(db.getTargetStockOfficer() != null ? db.getTargetStockOfficer() : "Stock Officer-1");
            sob.setBillRegisterNo(saved.getBillRegisterNo());
            sob.setReceivedDate(saved.getReceivedDate());
            sob.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
            sob.setInvoiceNo(saved.getInvoiceNo());
            sob.setInvoiceDate(saved.getInvoiceDate());
            sob.setAmount(saved.getAmount());
            sob.setAttachedInvoiceName(saved.getAttachedInvoiceName());
            sob.setAttachedInvoiceType(saved.getAttachedInvoiceType());
            sob.setAttachedInvoiceData(saved.getAttachedInvoiceData());
            sob.setAttachedSupplyOrderName(saved.getAttachedSupplyOrderName());
            sob.setAttachedSupplyOrderType(saved.getAttachedSupplyOrderType());
            sob.setAttachedSupplyOrderData(saved.getAttachedSupplyOrderData());
            sob.setSupplyOrderNo(saved.getSupplyOrderNo());
            sob.setSupplyOrderDate(saved.getSupplyOrderDate());
            sob.setSupplyTo(saved.getSupplyTo());
            sob.setStatus("PENDING");
            sob.setCreatedAt(LocalDateTime.now());
            stockOfficerBillRepository.save(sob);
        } else if ("RC".equalsIgnoreCase(stage) || "RECORD_CLERK".equalsIgnoreCase(stage)) {
            AssistantBill ab = new AssistantBill();
            ab.setBillRegisterNo(saved.getBillRegisterNo());
            ab.setReceivedDate(saved.getReceivedDate());
            ab.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
            ab.setInvoiceNo(saved.getInvoiceNo());
            ab.setInvoiceDate(saved.getInvoiceDate());
            ab.setAmount(saved.getAmount());
            ab.setAttachedInvoiceName(saved.getAttachedInvoiceName());
            ab.setAttachedInvoiceType(saved.getAttachedInvoiceType());
            ab.setAttachedInvoiceData(saved.getAttachedInvoiceData());
            ab.setAttachedSupplyOrderName(saved.getAttachedSupplyOrderName());
            ab.setAttachedSupplyOrderType(saved.getAttachedSupplyOrderType());
            ab.setAttachedSupplyOrderData(saved.getAttachedSupplyOrderData());
            ab.setSupplyOrderNo(saved.getSupplyOrderNo());
            ab.setSupplyOrderDate(saved.getSupplyOrderDate());
            ab.setSupplyTo(saved.getSupplyTo());
            ab.setPendingPaid("Process");
            ab.setStatus("PENDING");
            ab.setTargetAssistant("RC");
            assistantBillRepository.save(ab);
        } else if ("A1".equalsIgnoreCase(stage)) {
            A1 a1 = new A1();
            a1.setBillRegisterNo(saved.getBillRegisterNo());
            a1.setReceivedDate(saved.getReceivedDate());
            a1.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
            a1.setInvoiceNo(saved.getInvoiceNo());
            a1.setInvoiceDate(saved.getInvoiceDate());
            a1.setAmount(saved.getAmount());
            a1.setAttachedInvoiceName(saved.getAttachedInvoiceName());
            a1.setAttachedInvoiceType(saved.getAttachedInvoiceType());
            a1.setAttachedInvoiceData(saved.getAttachedInvoiceData());
            a1.setAttachedSupplyOrderName(saved.getAttachedSupplyOrderName());
            a1.setAttachedSupplyOrderType(saved.getAttachedSupplyOrderType());
            a1.setAttachedSupplyOrderData(saved.getAttachedSupplyOrderData());
            a1.setSupplyOrderNo(saved.getSupplyOrderNo());
            a1.setSupplyOrderDate(saved.getSupplyOrderDate());
            a1.setSupplyTo(saved.getSupplyTo());
            a1.setPendingPaid("Process");
            a1.setStatus("PENDING");
            a1Repository.save(a1);
        } else if ("A2".equalsIgnoreCase(stage)) {
            A2 a2 = new A2();
            a2.setBillRegisterNo(saved.getBillRegisterNo());
            a2.setReceivedDate(saved.getReceivedDate());
            a2.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
            a2.setInvoiceNo(saved.getInvoiceNo());
            a2.setInvoiceDate(saved.getInvoiceDate());
            a2.setAmount(saved.getAmount());
            a2.setAttachedInvoiceName(saved.getAttachedInvoiceName());
            a2.setAttachedInvoiceType(saved.getAttachedInvoiceType());
            a2.setAttachedInvoiceData(saved.getAttachedInvoiceData());
            a2.setAttachedSupplyOrderName(saved.getAttachedSupplyOrderName());
            a2.setAttachedSupplyOrderType(saved.getAttachedSupplyOrderType());
            a2.setAttachedSupplyOrderData(saved.getAttachedSupplyOrderData());
            a2.setSupplyOrderNo(saved.getSupplyOrderNo());
            a2.setSupplyOrderDate(saved.getSupplyOrderDate());
            a2.setSupplyTo(saved.getSupplyTo());
            a2.setPendingPaid("Process");
            a2.setStatus("PENDING");
            a2Repository.save(a2);
        } else if ("A3".equalsIgnoreCase(stage)) {
            A3 a3 = new A3();
            a3.setBillRegisterNo(saved.getBillRegisterNo());
            a3.setReceivedDate(saved.getReceivedDate());
            a3.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
            a3.setInvoiceNo(saved.getInvoiceNo());
            a3.setInvoiceDate(saved.getInvoiceDate());
            a3.setAmount(saved.getAmount());
            a3.setAttachedInvoiceName(saved.getAttachedInvoiceName());
            a3.setAttachedInvoiceType(saved.getAttachedInvoiceType());
            a3.setAttachedInvoiceData(saved.getAttachedInvoiceData());
            a3.setAttachedSupplyOrderName(saved.getAttachedSupplyOrderName());
            a3.setAttachedSupplyOrderType(saved.getAttachedSupplyOrderType());
            a3.setAttachedSupplyOrderData(saved.getAttachedSupplyOrderData());
            a3.setSupplyOrderNo(saved.getSupplyOrderNo());
            a3.setSupplyOrderDate(saved.getSupplyOrderDate());
            a3.setSupplyTo(saved.getSupplyTo());
            a3.setPendingPaid("Process");
            a3.setStatus("PENDING");
            a3Repository.save(a3);
        } else if ("BILL_SECTION".equalsIgnoreCase(stage)) {
            BillSectionOfficerBill bsob = new BillSectionOfficerBill();
            bsob.setBillRegisterNo(saved.getBillRegisterNo());
            bsob.setReceivedDate(saved.getReceivedDate());
            bsob.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
            bsob.setInvoiceNo(saved.getInvoiceNo());
            bsob.setInvoiceDate(saved.getInvoiceDate());
            bsob.setAmount(saved.getAmount());
            bsob.setStatus("PENDING");
            bsob.setCreatedAt(LocalDateTime.now());
            billSectionOfficerBillRepository.save(bsob);
        } else {
            // Default to AssistantBill or StockOfficerBill
            AssistantBill ab = new AssistantBill();
            ab.setBillRegisterNo(saved.getBillRegisterNo());
            ab.setReceivedDate(saved.getReceivedDate());
            ab.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
            ab.setInvoiceNo(saved.getInvoiceNo());
            ab.setInvoiceDate(saved.getInvoiceDate());
            ab.setAmount(saved.getAmount());
            ab.setAttachedInvoiceName(saved.getAttachedInvoiceName());
            ab.setAttachedInvoiceType(saved.getAttachedInvoiceType());
            ab.setAttachedInvoiceData(saved.getAttachedInvoiceData());
            ab.setAttachedSupplyOrderName(saved.getAttachedSupplyOrderName());
            ab.setAttachedSupplyOrderType(saved.getAttachedSupplyOrderType());
            ab.setAttachedSupplyOrderData(saved.getAttachedSupplyOrderData());
            ab.setSupplyOrderNo(saved.getSupplyOrderNo());
            ab.setSupplyOrderDate(saved.getSupplyOrderDate());
            ab.setSupplyTo(saved.getSupplyTo());
            ab.setPendingPaid("Process");
            ab.setStatus("PENDING");
            ab.setTargetAssistant("RC");
            assistantBillRepository.save(ab);
        }

        // Ensure BillSectionOfficerBill entry is recreated/updated for Route 2
        try {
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
        } catch (Exception ignored) {}

        // Delete from DeletedBill table
        deletedBillRepository.deleteById(deletedBillId);

        return saved;
    }

    @Transactional
    public int restoreAllDeletedBills() {
        List<DeletedBill> allDeleted = deletedBillRepository.findAll();
        int count = 0;
        for (DeletedBill db : allDeleted) {
            try {
                restoreDeletedBill(db.getId());
                count++;
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
        return count;
    }

    @Transactional
    public NewBillDetail pushBackToBillingEntry(Long deletedBillId, String reason) {
        return pushBackToTargetStage(deletedBillId, "BILLING_ENTRY", reason);
    }

    @Transactional
    public NewBillDetail pushBackToTargetStage(Long deletedBillId, String targetStage, String reason) {
        DeletedBill db = deletedBillRepository.findById(deletedBillId)
                .orElseThrow(() -> new RuntimeException("Deleted bill not found with id: " + deletedBillId));

        String regNo = db.getBillRegisterNo();

        // Clear any workflow table records for this billRegisterNo
        if (regNo != null && !regNo.isBlank()) {
            try {
                entityManager.createQuery("DELETE FROM StockOfficerBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM A1 WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM A2 WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM A3 WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM A4 WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM AssistantBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM ApprovalBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM ApprovedBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM RejectedBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
                entityManager.createQuery("DELETE FROM BillSectionOfficerBill WHERE billRegisterNo = :regNo").setParameter("regNo", regNo).executeUpdate();
            } catch (Exception e) {}
        }

        Optional<NewBillDetail> existingOpt = regNo != null ? repository.findByBillRegisterNo(regNo) : Optional.empty();
        NewBillDetail bill = existingOpt.orElseGet(NewBillDetail::new);

        bill.setBillRegisterNo(db.getBillRegisterNo());
        bill.setReceivedDate(db.getReceivedDate());
        bill.setCompanyNameAndAddress(db.getCompanyNameAndAddress());
        bill.setInvoiceNo(db.getInvoiceNo());
        bill.setInvoiceDate(db.getInvoiceDate());
        bill.setAmount(db.getAmount());
        bill.setAttachedInvoiceName(db.getAttachedInvoiceName());
        bill.setAttachedInvoiceType(db.getAttachedInvoiceType());
        bill.setAttachedInvoiceData(db.getAttachedInvoiceData());
        bill.setAttachedSupplyOrderName(db.getAttachedSupplyOrderName());
        bill.setAttachedSupplyOrderType(db.getAttachedSupplyOrderType());
        bill.setAttachedSupplyOrderData(db.getAttachedSupplyOrderData());
        bill.setSupplyOrderNo(db.getSupplyOrderNo());
        bill.setSupplyOrderDate(db.getSupplyOrderDate());
        bill.setSupplyTo(db.getSupplyTo());
        bill.setBillForwardTo(db.getBillForwardTo());
        bill.setStockBookName(db.getStockBookName());
        bill.setStockBookPageNo(db.getStockBookPageNo());
        bill.setTargetStockOfficer(db.getTargetStockOfficer() != null ? db.getTargetStockOfficer() : "Stock Officer-1");
        bill.setWorkflowType(db.getWorkflowType() != null ? db.getWorkflowType() : "WAY_1");

        String stage = targetStage != null ? targetStage.toUpperCase().trim() : "BILLING_ENTRY";
        if ("BILLING_ENTRY".equals(stage) || "REGISTERING".equals(stage)) {
            bill.setCurrentStage("REGISTERING");
            bill.setBillStatus("REGISTERING");
            bill.setPendingPaid("Process");
        } else if ("RECORD_CLERK".equals(stage) || "RC".equals(stage)) {
            bill.setCurrentStage("RECORD_CLERK");
            bill.setBillStatus("FORWARDED_TO_RC");
            bill.setPendingPaid("Pending");
            AssistantBill ab = new AssistantBill();
            ab.setBillRegisterNo(bill.getBillRegisterNo());
            ab.setReceivedDate(bill.getReceivedDate());
            ab.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            ab.setInvoiceNo(bill.getInvoiceNo());
            ab.setInvoiceDate(bill.getInvoiceDate());
            ab.setAmount(bill.getAmount());
            ab.setPendingPaid("Pending");
            ab.setStatus("FORWARDED_TO_RC");
            ab.setTargetAssistant("RC");
            assistantBillRepository.save(ab);
        } else if ("A1".equals(stage)) {
            bill.setCurrentStage("A1");
            bill.setBillStatus("FORWARDED_TO_A1");
            bill.setPendingPaid("Pending");
            A1 a1 = new A1();
            a1.setBillRegisterNo(bill.getBillRegisterNo());
            a1.setReceivedDate(bill.getReceivedDate());
            a1.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            a1.setInvoiceNo(bill.getInvoiceNo());
            a1.setInvoiceDate(bill.getInvoiceDate());
            a1.setAmount(bill.getAmount());
            a1.setPendingPaid("Pending");
            a1.setStatus("FORWARDED_TO_A1");
            a1Repository.save(a1);
        } else if ("A2".equals(stage)) {
            bill.setCurrentStage("A2");
            bill.setBillStatus("FORWARDED_TO_A2");
            bill.setPendingPaid("Pending");
            A2 a2 = new A2();
            a2.setBillRegisterNo(bill.getBillRegisterNo());
            a2.setReceivedDate(bill.getReceivedDate());
            a2.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            a2.setInvoiceNo(bill.getInvoiceNo());
            a2.setInvoiceDate(bill.getInvoiceDate());
            a2.setAmount(bill.getAmount());
            a2.setPendingPaid("Pending");
            a2.setStatus("FORWARDED_TO_A2");
            a2Repository.save(a2);
        } else if ("A3".equals(stage)) {
            bill.setCurrentStage("A3");
            bill.setBillStatus("FORWARDED_TO_A3");
            bill.setPendingPaid("Pending");
            A3 a3 = new A3();
            a3.setBillRegisterNo(bill.getBillRegisterNo());
            a3.setReceivedDate(bill.getReceivedDate());
            a3.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            a3.setInvoiceNo(bill.getInvoiceNo());
            a3.setInvoiceDate(bill.getInvoiceDate());
            a3.setAmount(bill.getAmount());
            a3.setPendingPaid("Pending");
            a3.setStatus("FORWARDED_TO_A3");
            a3Repository.save(a3);
        } else if ("OS".equals(stage) || "SUPERINTENDENT".equals(stage) || "DO".equals(stage)) {
            bill.setCurrentStage("OS");
            bill.setBillStatus("FORWARDED_TO_DISTRIBUTE");
            bill.setPendingPaid("Pending");
            AssistantBill ab = new AssistantBill();
            ab.setBillRegisterNo(bill.getBillRegisterNo());
            ab.setReceivedDate(bill.getReceivedDate());
            ab.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            ab.setInvoiceNo(bill.getInvoiceNo());
            ab.setInvoiceDate(bill.getInvoiceDate());
            ab.setAmount(bill.getAmount());
            ab.setPendingPaid("Pending");
            ab.setStatus("FORWARDED_TO_DISTRIBUTE");
            ab.setTargetAssistant("OS");
            assistantBillRepository.save(ab);
        } else if ("JAO".equals(stage) || "JAO_APPROVER".equals(stage)) {
            bill.setCurrentStage("JAO");
            bill.setBillStatus("FORWARDED_TO_JAO");
            bill.setPendingPaid("Pending");
            ApprovalBill app = new ApprovalBill();
            app.setBillRegisterNo(bill.getBillRegisterNo());
            app.setReceivedDate(bill.getReceivedDate());
            app.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            app.setInvoiceNo(bill.getInvoiceNo());
            app.setInvoiceDate(bill.getInvoiceDate());
            app.setAmount(bill.getAmount());
            app.setPendingPaid("Pending");
            app.setStatus("FORWARDED_TO_JAO");
            approvalBillRepository.save(app);
        } else {
            bill.setCurrentStage("REGISTERING");
            bill.setBillStatus("REGISTERING");
            bill.setPendingPaid("Process");
        }

        bill.setReturnReason(reason != null && !reason.isBlank() ? reason : ("Pushed back to " + stage));
        if (bill.getCreatedAt() == null) {
            bill.setCreatedAt(LocalDateTime.now());
        }
        bill.setUpdatedAt(LocalDateTime.now());

        NewBillDetail saved = repository.save(bill);

        // Delete from DeletedBill table
        deletedBillRepository.deleteById(deletedBillId);

        return saved;
    }

    public void deleteById(Long id) {
        Optional<NewBillDetail> opt = repository.findById(id);
        if (opt.isPresent()) {
            bulkDeleteBills(List.of(opt.get().getBillRegisterNo()));
        } else {
            repository.deleteById(id);
        }
    }

    public int extractYearFromBill(NewBillDetail b) {
        if (b != null) {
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
            if (b.getReceivedDate() != null) {
                return b.getReceivedDate().getYear();
            }
        }
        return java.time.Year.now().getValue();
    }

    public int extractSeqFromRegNo(String regNo, int targetYear) {
        if (regNo == null || regNo.trim().isEmpty()) return -999999;
        String str = regNo.trim();
        String yearStr = String.valueOf(targetYear);

        // If string starts with "2026-" or "YYYY-"
        if (str.startsWith(yearStr + "-")) {
            String remainder = str.substring(yearStr.length() + 1).trim();
            try {
                int val = Integer.parseInt(remainder);
                if (val > 1000000) val -= 1000000;
                return val;
            } catch (Exception e) {}
        }

        // Direct integer parse (e.g. "-10", "0", "5")
        try {
            int direct = Integer.parseInt(str);
            if (direct != targetYear) {
                return direct;
            }
        } catch (Exception e) {}

        // Trailing number regex
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(-?\\d+)$").matcher(str);
        if (m.find()) {
            try {
                int val = Integer.parseInt(m.group(1));
                if (val != targetYear) {
                    if (val > 1000000) val -= 1000000;
                    return val;
                }
            } catch (Exception e) {}
        }
        return -999999;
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
        java.util.Set<Integer> usedSeqs = new java.util.HashSet<>();

        for (NewBillDetail b : all) {
            int bYear = extractYearFromBill(b);
            if (bYear == targetYear) {
                int seq = extractSeqFromRegNo(b.getBillRegisterNo(), targetYear);
                if (seq != -999999 && seq < 9000) {
                    usedSeqs.add(seq);
                }
            }
        }

        // Check test sequences: -10 to 0
        boolean hasTestSeqs = false;
        int maxTest = -999999;
        for (int s : usedSeqs) {
            if (s >= -10 && s <= 0) {
                hasTestSeqs = true;
                if (s > maxTest) {
                    maxTest = s;
                }
            }
        }

        if (!hasTestSeqs) {
            // Start test sequence at -10
            return targetYear + "--10";
        } else if (maxTest < 0) {
            // Test sequence in progress (-10 to -1)
            int nextTest = maxTest + 1;
            if (nextTest < 0) {
                return targetYear + "--" + Math.abs(nextTest);
            } else {
                return targetYear + "-0";
            }
        } else {
            // Test sequence finished (reached 0), proceed with positive sequences (1, 2, 3...)
            int maxPositive = 0;
            for (int s : usedSeqs) {
                if (s > maxPositive) {
                    maxPositive = s;
                }
            }
            return targetYear + "-" + (maxPositive + 1);
        }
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

        if (billDetail.getBillRegisterNo() == null || billDetail.getBillRegisterNo().trim().isEmpty() || seq == -999999) {
            billDetail.setBillRegisterNo(generateNextBillRegisterNoForYear(targetYear));
        } else {
            if (seq < 0) {
                billDetail.setBillRegisterNo(targetYear + "--" + Math.abs(seq));
            } else {
                billDetail.setBillRegisterNo(targetYear + "-" + seq);
            }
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

    return repository.save(billDetail);
}

    @Transactional
    public List<NewBillDetail> saveBulkBills(List<NewBillDetail> bills) {
        java.util.Map<Integer, java.util.Set<Integer>> usedSeqsByYear = new java.util.HashMap<>();
        List<NewBillDetail> all = repository.findAll();
        java.util.Set<String> existingDbInvoices = new java.util.HashSet<>();

        for (NewBillDetail b : all) {
            int yr = extractYearFromBill(b);
            int seq = extractSeqFromRegNo(b.getBillRegisterNo(), yr);
            if (seq != -999999 && seq < 9000) {
                usedSeqsByYear.computeIfAbsent(yr, k -> new java.util.HashSet<>()).add(seq);
            }

            if (b.getInvoiceNo() != null && !b.getInvoiceNo().isBlank()) {
                String normInv = b.getInvoiceNo().trim().replaceAll("\\s*[|/]\\s*", "-").replaceAll("\\s+", "").toUpperCase();
                existingDbInvoices.add(normInv);
            }
        }

        // Fetch existing registered companies from Company Master
        List<Company> existingCompanies = companyRepository.findAll();
        java.util.Set<String> existingCompanyNames = new java.util.HashSet<>();
        for (Company c : existingCompanies) {
            if (c.getName() != null) {
                existingCompanyNames.add(c.getName().trim().replaceAll("\\s+", " ").toUpperCase());
            }
        }

        java.util.Set<String> batchInvoices = new java.util.HashSet<>();
        List<NewBillDetail> billsToSave = new java.util.ArrayList<>();

        java.util.Set<String> existingDbRegNos = new java.util.HashSet<>();
        for (NewBillDetail b : all) {
            if (b.getBillRegisterNo() != null && !b.getBillRegisterNo().isBlank()) {
                existingDbRegNos.add(b.getBillRegisterNo().trim().toUpperCase());
            }
        }
        java.util.Set<String> batchRegNos = new java.util.HashSet<>();

        int rowIndex = 0;
        for (NewBillDetail bill : bills) {
            rowIndex++;
            if (bill.getReceivedDate() == null) {
                bill.setReceivedDate(java.time.LocalDate.now());
            }

            // Validate Company Name against Registered Company Master (before cleanCompanyAddress mutates string)
            String rawInputComp = bill.getCompanyNameAndAddress() != null ? bill.getCompanyNameAndAddress().trim() : "";
            String compNameOnly = rawInputComp.contains(",") ? rawInputComp.substring(0, rawInputComp.indexOf(",")).trim() : rawInputComp;
            String normCompName = compNameOnly.replaceAll("\\s+", " ").toUpperCase();
            if (normCompName.isBlank()) {
                throw new RuntimeException("Row " + rowIndex + ": Company Name is mandatory.");
            }
            if (!existingCompanyNames.isEmpty() && !existingCompanyNames.contains(normCompName)) {
                throw new RuntimeException("Row " + rowIndex + ": Company Name \"" + compNameOnly + "\" does not match Registered Company Master.");
            }

            cleanCompanyAddress(bill);
            int targetYear = extractYearFromBill(bill);

            // Validate Invoice Date & Invoice No. (YYYY-NO) & Duplicate Invoice Numbers
            if (bill.getInvoiceDate() == null) {
                throw new RuntimeException("Row " + rowIndex + ": Invoice Date is mandatory (DD-MM-YYYY).");
            }
            String invoiceNo = bill.getInvoiceNo() != null ? bill.getInvoiceNo().trim() : "";
            if (invoiceNo.isBlank() || !invoiceNo.matches("^(19|20)\\d{2}-\\d+$")) {
                throw new RuntimeException("Row " + rowIndex + ": Invoice No. is mandatory and must be in YYYY-NO format (e.g. 2026-124).");
            }
            String normInv = invoiceNo.replaceAll("\\s*[|/]\\s*", "-").replaceAll("\\s+", "").toUpperCase();
            if (batchInvoices.contains(normInv)) {
                throw new RuntimeException("Row " + rowIndex + ": Duplicate Invoice No. \"" + invoiceNo + "\" in uploaded file.");
            }
            if (existingDbInvoices.contains(normInv)) {
                throw new RuntimeException("Row " + rowIndex + ": Duplicate Invoice No. \"" + invoiceNo + "\" already exists in database.");
            }
            batchInvoices.add(normInv);
            existingDbInvoices.add(normInv);

            // Round Invoice Amount to whole Rupees (HALF_UP: < 0.50 down, >= 0.50 up, no paise retained)
            double rawAmt = bill.getAmount() != null ? bill.getAmount() : 0.0;
            long roundedWholeRupees = java.math.BigDecimal.valueOf(rawAmt)
                    .setScale(0, java.math.RoundingMode.HALF_UP)
                    .longValue();
            bill.setAmount((double) roundedWholeRupees);

            // Auto-generate Bill Register No. from existing sequence if empty or colliding
            java.util.Set<Integer> yearSeqs = usedSeqsByYear.computeIfAbsent(targetYear, k -> new java.util.HashSet<>());
            String candidateReg = bill.getBillRegisterNo() != null ? bill.getBillRegisterNo().trim() : "";
            if (candidateReg.isEmpty() || batchRegNos.contains(candidateReg.toUpperCase()) || existingDbRegNos.contains(candidateReg.toUpperCase())) {
                String generatedReg = computeNextSeqForSet(targetYear, yearSeqs);
                bill.setBillRegisterNo(generatedReg);
                batchRegNos.add(generatedReg.toUpperCase());
                existingDbRegNos.add(generatedReg.toUpperCase());
            } else {
                bill.setBillRegisterNo(candidateReg);
                batchRegNos.add(candidateReg.toUpperCase());
                existingDbRegNos.add(candidateReg.toUpperCase());
                int parsedSeq = extractSeqFromRegNo(candidateReg, targetYear);
                if (parsedSeq != -999999 && parsedSeq < 9000) {
                    yearSeqs.add(parsedSeq);
                }
            }

            String rawForward = bill.getBillForwardTo();
            String targetSO = bill.getTargetStockOfficer();
            if (targetSO == null || targetSO.trim().isEmpty()) {
                targetSO = rawForward;
            }
            if (targetSO != null && !targetSO.isBlank()) {
                String upper = targetSO.toUpperCase();
                if (upper.contains("STOCK OFFICER-5") || upper.contains("STOCK OFFICER 5") || upper.contains("SO-5") || upper.contains("SO5") || upper.contains("STOCK5") || upper.contains("STOCK-5")) {
                    targetSO = "Stock Officer-5";
                } else if (upper.contains("STOCK OFFICER-4") || upper.contains("STOCK OFFICER 4") || upper.contains("SO-4") || upper.contains("SO4") || upper.contains("STOCK4") || upper.contains("STOCK-4")) {
                    targetSO = "Stock Officer-4";
                } else if (upper.contains("STOCK OFFICER-3") || upper.contains("STOCK OFFICER 3") || upper.contains("SO-3") || upper.contains("SO3") || upper.contains("STOCK3") || upper.contains("STOCK-3")) {
                    targetSO = "Stock Officer-3";
                } else if (upper.contains("STOCK OFFICER-2") || upper.contains("STOCK OFFICER 2") || upper.contains("SO-2") || upper.contains("SO2") || upper.contains("STOCK2") || upper.contains("STOCK-2")) {
                    targetSO = "Stock Officer-2";
                } else {
                    targetSO = "Stock Officer-1";
                }
            } else {
                targetSO = "Stock Officer-1";
            }
            bill.setTargetStockOfficer(targetSO);
            bill.setBillForwardTo(targetSO);
            bill.setCurrentStage("REGISTERING");
            bill.setBillStatus("REGISTERING");
            bill.setPendingPaid("Process");
            bill.setWorkflowType(bill.getWorkflowType() != null ? bill.getWorkflowType() : "WAY_1");
            bill.setCreatedAt(LocalDateTime.now());
            bill.setUpdatedAt(LocalDateTime.now());

            billsToSave.add(bill);
        }

        return repository.saveAll(billsToSave);
    }

    private String computeNextSeqForSet(int targetYear, java.util.Set<Integer> usedSeqs) {
        boolean hasTestSeqs = false;
        int maxTest = -999999;
        for (int s : usedSeqs) {
            if (s >= -10 && s <= 0) {
                hasTestSeqs = true;
                if (s > maxTest) {
                    maxTest = s;
                }
            }
        }
        if (!hasTestSeqs) {
            usedSeqs.add(-10);
            return targetYear + "--10";
        } else if (maxTest < 0) {
            int nextTest = maxTest + 1;
            usedSeqs.add(nextTest);
            if (nextTest < 0) {
                return targetYear + "--" + Math.abs(nextTest);
            } else {
                return targetYear + "-0";
            }
        } else {
            int maxPositive = 0;
            for (int s : usedSeqs) {
                if (s > maxPositive) {
                    maxPositive = s;
                }
            }
            int nextPos = maxPositive + 1;
            usedSeqs.add(nextPos);
            return targetYear + "-" + nextPos;
        }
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
            if (payload.containsKey("invoiceSubNo"))
                bill.setInvoiceSubNo(payload.get("invoiceSubNo") != null ? payload.get("invoiceSubNo").toString() : null);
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
            NewBillDetail saved = repository.save(bill);

            try {
                if (saved.getBillRegisterNo() != null) {
                    java.util.Optional<BillSectionOfficerBill> secOpt = billSectionOfficerBillRepository.findByBillRegisterNo(saved.getBillRegisterNo());
                    if (secOpt.isPresent()) {
                        BillSectionOfficerBill sb = secOpt.get();
                        sb.setReceivedDate(saved.getReceivedDate());
                        sb.setCompanyNameAndAddress(saved.getCompanyNameAndAddress());
                        sb.setInvoiceNo(saved.getInvoiceNo());
                        sb.setInvoiceDate(saved.getInvoiceDate());
                        sb.setAmount(saved.getAmount());
                        billSectionOfficerBillRepository.save(sb);
                    }
                }
            } catch (Exception ignored) {}

            return saved;
        }).orElseThrow(() -> new RuntimeException("Bill not found with id " + id));
    }


    public int bulkForwardToStockOfficer(List<Long> ids, String stockOfficer) {
        int count = 0;
        for (Long id : ids) {
            Optional<NewBillDetail> opt = repository.findById(id);
            if (opt.isPresent()) {
                NewBillDetail bill = opt.get();
                LocalDateTime now = LocalDateTime.now();
                bill.setBillForwardTo(stockOfficer);
                bill.setTargetStockOfficer(stockOfficer);
                bill.setCurrentStage("STOCK_OFFICER");
                bill.setBillStatus("FORWARDED_TO_STOCK");
                bill.setPendingPaid("Process");
                bill.setUpdatedAt(now);

                String soStr = (stockOfficer != null) ? stockOfficer.toUpperCase() : "";
                if (soStr.contains("1") && bill.getStock1ReceivedAt() == null) bill.setStock1ReceivedAt(now);
                else if (soStr.contains("2") && bill.getStock2ReceivedAt() == null) bill.setStock2ReceivedAt(now);
                else if (soStr.contains("3") && bill.getStock3ReceivedAt() == null) bill.setStock3ReceivedAt(now);
                else if (soStr.contains("4") && bill.getStock4ReceivedAt() == null) bill.setStock4ReceivedAt(now);
                else if (soStr.contains("5") && bill.getStock5ReceivedAt() == null) bill.setStock5ReceivedAt(now);
                if (bill.getBillSectionOfficerReceivedAt() == null) bill.setBillSectionOfficerReceivedAt(now);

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
                if (officerBill.getStockReceivedAt() == null) officerBill.setStockReceivedAt(now);
                if (soStr.contains("1") && officerBill.getStock1ReceivedAt() == null) officerBill.setStock1ReceivedAt(now);
                else if (soStr.contains("2") && officerBill.getStock2ReceivedAt() == null) officerBill.setStock2ReceivedAt(now);
                else if (soStr.contains("3") && officerBill.getStock3ReceivedAt() == null) officerBill.setStock3ReceivedAt(now);
                else if (soStr.contains("4") && officerBill.getStock4ReceivedAt() == null) officerBill.setStock4ReceivedAt(now);
                else if (soStr.contains("5") && officerBill.getStock5ReceivedAt() == null) officerBill.setStock5ReceivedAt(now);
                officerBill.setCreatedAt(now);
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
                if (sectionBill.getBillSectionOfficerReceivedAt() == null) {
                    sectionBill.setBillSectionOfficerReceivedAt(now);
                }
                if (sectionBill.getCreatedAt() == null) {
                    sectionBill.setCreatedAt(now);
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


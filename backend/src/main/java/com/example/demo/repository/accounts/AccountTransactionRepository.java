package com.example.demo.repository.accounts;

import com.example.demo.entity.accounts.AccountTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface AccountTransactionRepository extends JpaRepository<AccountTransaction, Long> {
    List<AccountTransaction> findByLedgerIdAndTransactionDateBetweenOrderByTransactionDateAsc(Long ledgerId, LocalDate startDate, LocalDate endDate);
    List<AccountTransaction> findByTransactionDateBetweenOrderByTransactionDateAsc(LocalDate startDate, LocalDate endDate);
    boolean existsByChequeNo(String chequeNo);
    boolean existsByVoucherNo(String voucherNo);
    boolean existsByChequeNoAndIdNot(String chequeNo, Long id);
    boolean existsByVoucherNoAndIdNot(String voucherNo, Long id);
    List<AccountTransaction> findByChequeNo(String chequeNo);
    List<AccountTransaction> findByVoucherNo(String voucherNo);

    @org.springframework.data.jpa.repository.Query("SELECT MAX(t.autoNo) FROM AccountTransaction t")
    Long findMaxAutoNo();

    boolean existsByAutoNo(Long autoNo);
    boolean existsByAutoNoAndIdNot(Long autoNo, Long id);
    java.util.Optional<AccountTransaction> findByAutoNo(Long autoNo);
}

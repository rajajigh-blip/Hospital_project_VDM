package com.example.demo.repository.accounts;

import com.example.demo.entity.accounts.AccountLedger;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AccountLedgerRepository extends JpaRepository<AccountLedger, Long> {
    Optional<AccountLedger> findByLedgerName(String ledgerName);
    Optional<AccountLedger> findByLedgerNumber(String ledgerNumber);
    boolean existsByLedgerName(String ledgerName);
}

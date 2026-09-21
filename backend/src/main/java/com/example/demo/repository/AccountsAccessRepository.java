package com.example.demo.repository;

import com.example.demo.entity.AccountsAccess;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AccountsAccessRepository extends JpaRepository<AccountsAccess, Long> {
    Optional<AccountsAccess> findByEmail(String email);
    Optional<AccountsAccess> findByEmailIgnoreCase(String email);
    Optional<AccountsAccess> findByPhoneNumber(String phoneNumber);
    List<AccountsAccess> findByStatus(AccountsAccess.Status status);
    List<AccountsAccess> findByStatusIn(List<AccountsAccess.Status> statuses);
}

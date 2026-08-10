package com.example.demo.service;

import com.example.demo.entity.AccountsAccess;
import com.example.demo.repository.AccountsAccessRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.Arrays;

@Service
public class AccountsAccessService {

    @Autowired
    private AccountsAccessRepository repository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    public AccountsAccess register(AccountsAccess access) {
        if (repository.findByEmail(access.getEmail()).isPresent()) {
            throw new RuntimeException("Email already registered");
        }
        if (repository.findByPhoneNumber(access.getPhoneNumber()).isPresent()) {
            throw new RuntimeException("Phone number already registered");
        }
        access.setPassword(passwordEncoder.encode(access.getPassword()));
        return repository.save(access);
    }

    public AccountsAccess save(AccountsAccess access) {
        return repository.save(access);
    }

    public AccountsAccess login(String identifier, String password) {
        Optional<AccountsAccess> userOpt = repository.findByEmail(identifier);
        if (userOpt.isEmpty()) {
            userOpt = repository.findByPhoneNumber(identifier);
        }

        if (userOpt.isPresent()) {
            AccountsAccess user = userOpt.get();
            if (passwordEncoder.matches(password, user.getPassword())) {
                if (user.getStatus() == AccountsAccess.Status.PAUSED) {
                    throw new RuntimeException("Your access has been temporarily paused by a higher official.");
                }
                if (user.getStatus() != AccountsAccess.Status.APPROVED) {
                    throw new RuntimeException("Account is " + user.getStatus().name() + ". Please wait for higher official approval.");
                }
                return user;
            } else {
                throw new RuntimeException("Invalid password");
            }
        }
        throw new RuntimeException("User not found");
    }

    public List<AccountsAccess> getPendingApprovals() {
        return repository.findByStatus(AccountsAccess.Status.PENDING);
    }

    public List<AccountsAccess> getGrantedAccesses() {
        return repository.findByStatusIn(Arrays.asList(AccountsAccess.Status.APPROVED, AccountsAccess.Status.PAUSED));
    }

    public boolean togglePauseAccess(Long id) {
        Optional<AccountsAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            AccountsAccess access = accessOpt.get();
            if (access.getStatus() == AccountsAccess.Status.APPROVED) {
                access.setStatus(AccountsAccess.Status.PAUSED);
            } else if (access.getStatus() == AccountsAccess.Status.PAUSED) {
                access.setStatus(AccountsAccess.Status.APPROVED);
            }
            repository.save(access);
            return true;
        }
        return false;
    }

    public boolean removeGrantedAccess(Long id) {
        Optional<AccountsAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            repository.delete(accessOpt.get());
            return true;
        }
        return false;
    }

    public AccountsAccess updateStatus(Long id, AccountsAccess.Status status) {
        AccountsAccess user = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));
        user.setStatus(status);
        return repository.save(user);
    }
}

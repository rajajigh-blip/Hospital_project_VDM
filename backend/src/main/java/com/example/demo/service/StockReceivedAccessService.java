package com.example.demo.service;

import com.example.demo.entity.StockReceivedAccess;
import com.example.demo.repository.StockReceivedAccessRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class StockReceivedAccessService {

    @Autowired
    private StockReceivedAccessRepository repository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    public StockReceivedAccess register(StockReceivedAccess access) {
        if (repository.findByEmail(access.getEmail()).isPresent()) {
            throw new RuntimeException("Email already registered");
        }
        if (repository.findByPhoneNumber(access.getPhoneNumber()).isPresent()) {
            throw new RuntimeException("Phone number already registered");
        }
        access.setPassword(passwordEncoder.encode(access.getPassword()));
        return repository.save(access);
    }

    public StockReceivedAccess login(String identifier, String password) {
        Optional<StockReceivedAccess> userOpt = repository.findByEmail(identifier);
        if (userOpt.isEmpty()) {
            userOpt = repository.findByPhoneNumber(identifier);
        }

        if (userOpt.isPresent()) {
            StockReceivedAccess user = userOpt.get();
            if (passwordEncoder.matches(password, user.getPassword())) {
                if (user.getStatus() == StockReceivedAccess.Status.PAUSED) {
                    throw new RuntimeException("Your access has been temporarily paused by a higher official.");
                }
                if (user.getStatus() != StockReceivedAccess.Status.ACTIVE) {
                    throw new RuntimeException("Account is " + user.getStatus().name() + ". Please wait for higher official approval.");
                }
                return user;
            } else {
                throw new RuntimeException("Invalid password");
            }
        }
        throw new RuntimeException("User not found");
    }

    public List<StockReceivedAccess> getPendingApprovals() {
        return repository.findByStatus(StockReceivedAccess.Status.PENDING_APPROVAL);
    }

    public List<StockReceivedAccess> getGrantedAccesses() {
        return repository.findByStatusIn(java.util.Arrays.asList(StockReceivedAccess.Status.ACTIVE, StockReceivedAccess.Status.PAUSED));
    }

    public boolean togglePauseAccess(Long id) {
        Optional<StockReceivedAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            StockReceivedAccess access = accessOpt.get();
            if (access.getStatus() == StockReceivedAccess.Status.ACTIVE) {
                access.setStatus(StockReceivedAccess.Status.PAUSED);
            } else if (access.getStatus() == StockReceivedAccess.Status.PAUSED) {
                access.setStatus(StockReceivedAccess.Status.ACTIVE);
            }
            repository.save(access);
            return true;
        }
        return false;
    }

    public boolean removeGrantedAccess(Long id) {
        Optional<StockReceivedAccess> accessOpt = repository.findById(id);
        if (accessOpt.isPresent()) {
            repository.delete(accessOpt.get());
            return true;
        }
        return false;
    }

    public StockReceivedAccess updateStatus(Long id, StockReceivedAccess.Status status) {
        StockReceivedAccess user = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));
        user.setStatus(status);
        return repository.save(user);
    }
}


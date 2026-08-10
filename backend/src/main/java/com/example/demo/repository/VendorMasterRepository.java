package com.example.demo.repository;

import com.example.demo.entity.VendorMaster;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface VendorMasterRepository extends JpaRepository<VendorMaster, Long> {
    Optional<VendorMaster> findByCompanyName(String companyName);
}

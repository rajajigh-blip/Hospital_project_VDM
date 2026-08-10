package com.example.demo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@org.springframework.scheduling.annotation.EnableScheduling
public class HospitalAdmissionApplication {

	public static void main(String[] args) {
		SpringApplication.run(HospitalAdmissionApplication.class, args);
	}

}

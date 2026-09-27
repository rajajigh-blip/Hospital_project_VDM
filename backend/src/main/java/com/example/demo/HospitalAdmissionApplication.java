package com.example.demo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.servlet.support.SpringBootServletInitializer;
import org.springframework.scheduling.annotation.EnableScheduling;

import org.springframework.boot.web.context.WebServerInitializedEvent;
import org.springframework.context.event.EventListener;

@SpringBootApplication
@EnableScheduling
public class HospitalAdmissionApplication extends SpringBootServletInitializer {

	@Override
	protected SpringApplicationBuilder configure(SpringApplicationBuilder application) {
		return application.sources(HospitalAdmissionApplication.class);
	}

	@EventListener(WebServerInitializedEvent.class)
	public void onWebServerReady(WebServerInitializedEvent event) {
		System.out.println("=================================================");
		System.out.println(">>> [SERVER READY] BOUND SUCCESSFULLY TO PORT: " + event.getWebServer().getPort());
		System.out.println("=================================================");
	}

	public static void main(String[] args) {
		try {
			SpringApplication.run(HospitalAdmissionApplication.class, args);
		} catch (Throwable t) {
			System.err.println("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
			System.err.println(">>> [CRITICAL STARTUP FAILURE] Cause: " + t.getMessage());
			t.printStackTrace();
			System.err.println("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
			throw t;
		}
	}

}

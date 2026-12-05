package com.example.demo.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;
import java.sql.Connection;

@Configuration
public class AssistantDatabaseConfig {

    private static final Logger log = LoggerFactory.getLogger(AssistantDatabaseConfig.class);

    @Autowired
    private DataSource mainDataSource;

    @Value("${spring.datasource.url:}")
    private String defaultMainUrl;

    @Value("${spring.datasource.username:}")
    private String defaultUsername;

    @Value("${spring.datasource.password:}")
    private String defaultPassword;

    private DataSource cmchisDataSourceInstance;
    private DataSource b1DataSourceInstance;
    private boolean cmchisDedicatedDbActive = false;
    private boolean b1DedicatedDbActive = false;

    public synchronized DataSource getCmchisDataSource() {
        if (cmchisDataSourceInstance != null) {
            return cmchisDataSourceInstance;
        }

        String customUrl = System.getenv("CMCHIS_DB_URL");
        if (customUrl == null || customUrl.trim().isEmpty()) {
            customUrl = System.getenv("CMCHIS_DATASOURCE_URL");
        }

        if (customUrl != null && !customUrl.trim().isEmpty()) {
            try {
                HikariConfig config = new HikariConfig();
                config.setJdbcUrl(customUrl.trim());
                config.setUsername(System.getenv().getOrDefault("CMCHIS_DB_USER", defaultUsername));
                config.setPassword(System.getenv().getOrDefault("CMCHIS_DB_PASSWORD", defaultPassword));
                config.setMaximumPoolSize(3);
                config.setPoolName("HikariPool-CMCHIS");
                config.setConnectionTimeout(10000);

                HikariDataSource ds = new HikariDataSource(config);
                try (Connection conn = ds.getConnection()) {
                    log.info("Successfully connected to dedicated CMCHIS PostgreSQL Database: {}", customUrl);
                    cmchisDataSourceInstance = ds;
                    cmchisDedicatedDbActive = true;
                    return cmchisDataSourceInstance;
                }
            } catch (Exception e) {
                log.warn("Could not connect to dedicated CMCHIS DB URL ({}). Falling back to isolated CMCHIS storage schema/tables on primary DB: {}", customUrl, e.getMessage());
            }
        }

        cmchisDataSourceInstance = mainDataSource;
        cmchisDedicatedDbActive = false;
        return cmchisDataSourceInstance;
    }

    public synchronized DataSource getB1DataSource() {
        if (b1DataSourceInstance != null) {
            return b1DataSourceInstance;
        }

        String customUrl = System.getenv("B1_DB_URL");
        if (customUrl == null || customUrl.trim().isEmpty()) {
            customUrl = System.getenv("B1_DATASOURCE_URL");
        }

        if (customUrl != null && !customUrl.trim().isEmpty()) {
            try {
                HikariConfig config = new HikariConfig();
                config.setJdbcUrl(customUrl.trim());
                config.setUsername(System.getenv().getOrDefault("B1_DB_USER", defaultUsername));
                config.setPassword(System.getenv().getOrDefault("B1_DB_PASSWORD", defaultPassword));
                config.setMaximumPoolSize(3);
                config.setPoolName("HikariPool-B1");
                config.setConnectionTimeout(10000);

                HikariDataSource ds = new HikariDataSource(config);
                try (Connection conn = ds.getConnection()) {
                    log.info("Successfully connected to dedicated B1 PostgreSQL Database: {}", customUrl);
                    b1DataSourceInstance = ds;
                    b1DedicatedDbActive = true;
                    return b1DataSourceInstance;
                }
            } catch (Exception e) {
                log.warn("Could not connect to dedicated B1 DB URL ({}). Falling back to isolated B1 storage schema/tables on primary DB: {}", customUrl, e.getMessage());
            }
        }

        b1DataSourceInstance = mainDataSource;
        b1DedicatedDbActive = false;
        return b1DataSourceInstance;
    }

    public boolean isCmchisDedicatedDbActive() {
        return cmchisDedicatedDbActive;
    }

    public boolean isB1DedicatedDbActive() {
        return b1DedicatedDbActive;
    }

    public String getDatabaseName(String assistantType) {
        String cleanType = (assistantType != null && assistantType.toUpperCase().contains("B1")) ? "B1" : "CMCHIS";
        if ("B1".equals(cleanType)) {
            return b1DedicatedDbActive ? "b1_assistant1_db" : "hospital_project_vdm (b1_storage)";
        } else {
            return cmchisDedicatedDbActive ? "cmchis_assistant4_db" : "hospital_project_vdm (cmchis_storage)";
        }
    }
}

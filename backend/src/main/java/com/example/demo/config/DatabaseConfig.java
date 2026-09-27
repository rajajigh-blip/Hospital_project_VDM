package com.example.demo.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;
import java.net.URI;

@Configuration
public class DatabaseConfig {

    @Bean(name = "dataSource")
    @Primary
    public DataSource dataSource() {
        String defaultRenderUrl = "postgresql://hospital_db_ktyo_user:QfNsJRoVnxJ0HnHyZiMWXN7PWyX6m3je@dpg-d7hstjt8nd3s73892vm0-a.oregon-postgres.render.com/hospital_db_ktyo?sslmode=require";

        String dbUrlEnv = System.getenv("SPRING_DATASOURCE_URL");
        if (dbUrlEnv == null || dbUrlEnv.isEmpty()) {
            dbUrlEnv = System.getenv("DB_URL");
        }
        if (dbUrlEnv == null || dbUrlEnv.isEmpty()) {
            dbUrlEnv = System.getenv("DATABASE_URL");
        }

        // Auto-configure active Render DB when running on Render
        boolean isRender = System.getenv("RENDER") != null 
                || (System.getenv("PORT") != null && !"8080".equals(System.getenv("PORT")));
        if (isRender && (dbUrlEnv == null || dbUrlEnv.isEmpty() || !dbUrlEnv.contains("hospital_db_ktyo"))) {
            System.out.println("[DatabaseConfig] Detected Render environment. Connecting directly to active Render DB.");
            dbUrlEnv = defaultRenderUrl;
        }

        String username = System.getenv("DB_USERNAME");
        if (username == null || username.isEmpty()) {
            username = System.getenv("DATABASE_USERNAME");
        }

        String password = System.getenv("DB_PASSWORD");
        if (password == null || password.isEmpty()) {
            password = System.getenv("DATABASE_PASSWORD");
        }

        String jdbcUrl = "jdbc:postgresql://localhost:5432/hospital_db";

        if (dbUrlEnv != null && !dbUrlEnv.trim().isEmpty()) {
            String rawUrl = dbUrlEnv.trim();
            if (rawUrl.startsWith("postgres://") || rawUrl.startsWith("postgresql://")) {
                try {
                    URI uri = new URI(rawUrl);
                    if (uri.getUserInfo() != null) {
                        String[] userInfo = uri.getUserInfo().split(":");
                        if (username == null || username.isEmpty() || "postgres".equals(username)) {
                            username = userInfo[0];
                        }
                        if (password == null || password.isEmpty() || "postgres".equals(password)) {
                            password = userInfo.length > 1 ? userInfo[1] : "";
                        }
                    }
                    int port = uri.getPort() > 0 ? uri.getPort() : 5432;
                    String host = uri.getHost();
                    if (host != null && host.startsWith("dpg-") && !host.contains(".")) {
                        host = host + ".oregon-postgres.render.com";
                    }
                    String path = uri.getPath();
                    String query = uri.getQuery() != null ? uri.getQuery() : "";
                    if (host != null && host.contains("render.com") && !query.contains("sslmode")) {
                        query = query.isEmpty() ? "sslmode=require" : query + "&sslmode=require";
                    }
                    String queryParam = query.isEmpty() ? "" : "?" + query;
                    jdbcUrl = "jdbc:postgresql://" + host + ":" + port + path + queryParam;
                } catch (Exception e) {
                    System.err.println("Error parsing database URI: " + e.getMessage());
                    jdbcUrl = rawUrl.replace("postgres://", "jdbc:postgresql://")
                                    .replace("postgresql://", "jdbc:postgresql://");
                }
            } else if (rawUrl.startsWith("jdbc:")) {
                jdbcUrl = rawUrl;
            } else {
                jdbcUrl = "jdbc:postgresql://" + rawUrl;
            }
        }

        if (username == null || username.isEmpty()) {
            username = "postgres";
        }
        if (password == null || password.isEmpty()) {
            password = "postgres";
        }

        System.out.println("[DatabaseConfig] Initializing primary HikariDataSource with JDBC URL: " + jdbcUrl + " | Username: " + username);

        HikariConfig hikariConfig = new HikariConfig();
        hikariConfig.setJdbcUrl(jdbcUrl);
        hikariConfig.setUsername(username);
        hikariConfig.setPassword(password);
        int maxPoolSize = 30;
        String envMaxPool = System.getenv("DB_MAX_POOL_SIZE");
        if (envMaxPool == null || envMaxPool.isEmpty()) {
            envMaxPool = System.getenv("HIKARI_MAX_POOL_SIZE");
        }
        if (envMaxPool != null && !envMaxPool.trim().isEmpty()) {
            try {
                maxPoolSize = Integer.parseInt(envMaxPool.trim());
            } catch (Exception ignored) {}
        }

        hikariConfig.setMaximumPoolSize(maxPoolSize);
        hikariConfig.setMinimumIdle(Math.max(5, maxPoolSize / 3));
        hikariConfig.setIdleTimeout(30000);
        hikariConfig.setConnectionTimeout(30000);
        hikariConfig.setMaxLifetime(1800000);
        hikariConfig.setLeakDetectionThreshold(5000);

        return new HikariDataSource(hikariConfig);
    }
}

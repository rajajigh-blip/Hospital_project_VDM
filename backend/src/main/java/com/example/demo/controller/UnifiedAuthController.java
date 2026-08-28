package com.example.demo.controller;

import com.example.demo.security.JwtUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class UnifiedAuthController {

    @Autowired
    private JwtUtils jwtUtils;

    @PostMapping("/unified-login")
    public ResponseEntity<?> unifiedLogin(@RequestBody LoginRequest request) {
        String username = request.getUsername();
        String password = request.getPassword();

        // 1. Password Check
        String lowerUser = (username != null) ? username.trim().toLowerCase() : "";
        boolean isBillSectionUser = lowerUser.contains("billsection") || lowerUser.startsWith("bso");
        if (!isBillSectionUser && !"123456".equals(password) && !"Rajaji@132134".equals(password) && !"asd123".equals(password)) {
            return ResponseEntity.badRequest().body(new ErrorResponse("Invalid User ID or Password!"));
        }
        if (password == null || password.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(new ErrorResponse("Invalid User ID or Password!"));
        }

        // 2. User ID to Role Mapping
        String role = null;
        String dashboardUrl = null;
        String assistantRole = null;
        String displayName = username;

        if (username != null) {
            username = username.trim().toLowerCase();
        } else {
            username = "";
        }

        switch (username) {
            case "rajaji.gh@gmail.com":
            case "rajaji05022001@gmail.com":
            case "admin@gmail.com":
            case "admin":
                role = "SUPER_ADMIN";
                dashboardUrl = "/official-dashboard";
                displayName = "Super Admin";
                break;
            case "bill123@gmail.com":
            case "moshithadeveshva@gmail.com":
                role = "BILLING";
                dashboardUrl = "/unified-bill-dashboard";
                break;
            case "stock1@gmail.com":
                role = "STOCK_OFFICER";
                dashboardUrl = "/stock-dashboard";
                displayName = "Stock Officer-1";
                break;
            case "stock2@gmail.com":
                role = "STOCK_OFFICER";
                dashboardUrl = "/stock-dashboard";
                displayName = "Stock Officer-2";
                break;
            case "stock3@gmail.com":
                role = "STOCK_OFFICER";
                dashboardUrl = "/stock-dashboard";
                displayName = "Stock Officer-3";
                break;
            case "stock4@gmail.com":
                role = "STOCK_OFFICER";
                dashboardUrl = "/stock-dashboard";
                displayName = "Stock Officer-4";
                break;
            case "stock5@gmail.com":
                role = "STOCK_OFFICER";
                dashboardUrl = "/stock-dashboard";
                displayName = "Stock Officer-5";
                break;
            case "miscellaneous@gmail.com":
                role = "STOCK_RECEIVED";
                dashboardUrl = "/stock-received-dashboard";
                displayName = "Stock Received";
                break;
            case "assistant1@gmail.com":
                role = "ASSISTANT";
                dashboardUrl = "/assistant-dashboard";
                assistantRole = "A1";
                displayName = "Assistant - A1";
                break;
            case "assistant2@gmail.com":
                role = "ASSISTANT";
                dashboardUrl = "/assistant-dashboard";
                assistantRole = "A2";
                displayName = "Assistant - A2";
                break;
            case "assistant3@gmail.com":
                role = "ASSISTANT";
                dashboardUrl = "/assistant-dashboard";
                assistantRole = "A3";
                displayName = "Assistant - A3";
                break;
            case "rcbilling@gmail.com":
                role = "ASSISTANT";
                dashboardUrl = "/assistant-dashboard";
                assistantRole = "RC";
                displayName = "Assistant - RC";
                break;
            case "superintendent@gmail.com":
                role = "ASSISTANT";
                dashboardUrl = "/assistant-dashboard";
                assistantRole = "OS";
                displayName = "Assistant - OS";
                break;
            case "jao":
            case "jao@gmail.com":
            case "jao123":
            case "jao123@gmail.com":
            case "jao.gh@gmail.com":
            case "jao_approver":
            case "jaoapprover@gmail.com":
            case "junioraccountsofficer@gmail.com":
            case "junioradministrativeofficer@gmail.com":
                role = "ASSISTANT";
                dashboardUrl = "/assistant-dashboard";
                assistantRole = "JAO";
                displayName = "Junior Accounts Officer (JAO)";
                break;
            case "billsectionofficer":
            case "billsectionofficer@gmail.com":
            case "bso":
                role = "BILL_SECTION_OFFICER";
                dashboardUrl = "/bill-section-dashboard";
                displayName = "Bill Section Officer (BSO)";
                break;
            default:
                if (username.contains("billsection") || username.startsWith("bso")) {
                    role = "BILL_SECTION_OFFICER";
                    dashboardUrl = "/bill-section-dashboard";
                    displayName = "Bill Section Officer (BSO)";
                    break;
                }
                return ResponseEntity.badRequest().body(new ErrorResponse("Invalid User ID or Password!"));
        }

        // 3. Generate Token
        String token = jwtUtils.generateToken(username, role);

        // 4. Return Response
        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("token", token);
        response.put("role", role);
        response.put("dashboardUrl", dashboardUrl);
        response.put("username", username);
        response.put("displayName", displayName);
        if (assistantRole != null) {
            response.put("assistantRole", assistantRole);
        }

        return ResponseEntity.ok(response);
    }

    public static class LoginRequest {
        private String username;
        private String password;

        public String getUsername() { return username; }
        public void setUsername(String username) { this.username = username; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
    }

    public static class ErrorResponse {
        private boolean success = false;
        private String message;

        public ErrorResponse(String message) {
            this.message = message;
        }

        public boolean isSuccess() { return success; }
        public String getMessage() { return message; }
    }
}

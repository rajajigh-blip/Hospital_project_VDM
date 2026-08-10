import java.sql.*;

public class TestDb {
    public static void main(String[] args) throws Exception {
        try {
            Connection c = DriverManager.getConnection("jdbc:postgresql://localhost:5432/hospital_db", "postgres", "postgres");
            Statement s = c.createStatement();
            ResultSet rs = s.executeQuery("SELECT id, company_name_address, invoice_no, invoice_date, amount, bill_register_no FROM new_bill_details ORDER BY id DESC LIMIT 10");
            
            System.out.println("=== Latest 10 Bills in Database ===");
            while (rs.next()) {
                System.out.println(String.format(
                    "ID: %d | Company: %s | Invoice No: %s | Date: %s | Amount: %.2f | Register No: %s",
                    rs.getLong("id"),
                    rs.getString("company_name_address"),
                    rs.getString("invoice_no"),
                    rs.getDate("invoice_date"),
                    rs.getDouble("amount"),
                    rs.getString("bill_register_no")
                ));
            }
            System.out.println("===================================");
            c.close();
        } catch (Exception e) {
            System.err.println("Database connection failed: " + e.getMessage());
            e.printStackTrace();
        }
    }
}

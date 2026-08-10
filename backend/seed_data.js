const fs = require('fs');

async function seedData() {
  const API_BASE_URL = 'http://localhost:8080';
  
  console.log("Creating Bills in Bill Register...");
  // Create Bills
  const bills = [
    { billRegisterNo: '2026-BR-010', receivedDate: '2026-05-01', companyNameAndAddress: 'MedCorp Inc, Delhi', invoiceNo: 'INV-1001', invoiceDate: '2026-04-28', amount: '15000.50', supplyOrderNo: 'SO-901', supplyOrderDate: '2026-04-15', supplyTo: 'Pharmacy', billForwardTo: 'Stock officer-1' },
    { billRegisterNo: '2026-BR-011', receivedDate: '2026-05-02', companyNameAndAddress: 'Surgicals Ltd, Chennai', invoiceNo: 'INV-1002', invoiceDate: '2026-04-29', amount: '25000.00', supplyOrderNo: 'SO-902', supplyOrderDate: '2026-04-16', supplyTo: 'OT', billForwardTo: 'Stock officer-2' },
    { billRegisterNo: '2026-BR-012', receivedDate: '2026-05-03', companyNameAndAddress: 'Global Health, Mumbai', invoiceNo: 'INV-1003', invoiceDate: '2026-04-30', amount: '5000.00', supplyOrderNo: 'SO-903', supplyOrderDate: '2026-04-17', supplyTo: 'Lab', billForwardTo: 'Stock officer-3' },
    { billRegisterNo: '2026-BR-013', receivedDate: '2026-05-04', companyNameAndAddress: 'BioTech Solutions, Bangalore', invoiceNo: 'INV-1004', invoiceDate: '2026-05-01', amount: '12000.75', supplyOrderNo: 'SO-904', supplyOrderDate: '2026-04-18', supplyTo: 'Radiology', billForwardTo: 'Stock officer-1' },
    { billRegisterNo: '2026-BR-014', receivedDate: '2026-05-05', companyNameAndAddress: 'CarePlus Suppliers, Hyderabad', invoiceNo: 'INV-1005', invoiceDate: '2026-05-02', amount: '8500.00', supplyOrderNo: 'SO-905', supplyOrderDate: '2026-04-19', supplyTo: 'Emergency', billForwardTo: 'Stock officer-2' },
    { billRegisterNo: '2026-BR-015', receivedDate: '2026-05-06', companyNameAndAddress: 'MediEquip, Pune', invoiceNo: 'INV-1006', invoiceDate: '2026-05-03', amount: '45000.00', supplyOrderNo: 'SO-906', supplyOrderDate: '2026-04-20', supplyTo: 'ICU', billForwardTo: 'Stock officer-3' }
  ];

  for (const bill of bills) {
    const formData = new FormData();
    for (const key in bill) {
      formData.append(key, bill[key]);
    }
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/bills/create`, {
        method: 'POST',
        body: formData
      });
      console.log(`Created bill ${bill.billRegisterNo}: ${response.status}`);
    } catch (e) {
      console.error(`Error creating bill ${bill.billRegisterNo}:`, e.message);
    }
  }

  // Stock Officers process some bills
  console.log("Stock Officers forwarding to Distribute Officer...");
  for (const officerNum of ['1', '2', '3']) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/stock-officer-bills/officer/Stock officer-${officerNum}`);
      const stockBills = await res.json();
      
      for (let i = 0; i < stockBills.length; i++) {
        const sb = stockBills[i];
        const processPayload = {
          action: "DISTRIBUTE",
          stockBookName: `StockBook-${officerNum}A`,
          pageNo: `${Math.floor(Math.random() * 100) + 1}`
        };
        
        const fwdRes = await fetch(`${API_BASE_URL}/api/stock-officer-bills/${sb.id}/process`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(processPayload)
        });
        console.log(`Stock-${officerNum} distributed ${sb.billRegisterNo}: ${fwdRes.status}`);
      }
    } catch(e) { console.error(e); }
  }

  // Now Distribute Officer assigns to Assistants
  console.log("Distribute Officer forwarding to Assistants...");
  try {
    const distRes = await fetch(`${API_BASE_URL}/api/distribute-officer-bills`);
    const distBills = await distRes.json();
    
    let aNum = 1;
    // We only distribute the first 3 bills so we leave some for the Distribute Officer
    for (let i = 0; i < Math.min(distBills.length, 3); i++) {
      const db = distBills[i];
      const targetAssistant = `A${aNum}`;
      const payload = { targetAssistant: targetAssistant };
      
      const asstRes = await fetch(`${API_BASE_URL}/api/distribute-officer-bills/${db.id}/forward`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      console.log(`Distribute assigned ${db.billRegisterNo} to ${targetAssistant}: ${asstRes.status}`);
      
      aNum++;
      if (aNum > 3) aNum = 1;
    }
  } catch (e) { console.error(e); }
  
  console.log("Done seeding data!");
}

seedData();

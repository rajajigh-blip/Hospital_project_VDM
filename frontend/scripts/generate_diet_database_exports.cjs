const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

// 35 Diet Items Master
const DIET_ITEM_MASTER = [
  { itemId: 1, itemName: 'பச்சரிசி', itemNameEn: 'Raw Rice', contractorId: 3, perPersonQty: '0.400', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 2, itemName: 'புழுங்கல் அரிசி', itemNameEn: 'Boiled Rice', contractorId: 3, perPersonQty: '0.400', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 3, itemName: 'துவரம் பருப்பு', itemNameEn: 'Toor Dhal', contractorId: 3, perPersonQty: '0.075', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 4, itemName: 'பாசிப்பருப்பு', itemNameEn: 'Moong Dhal', contractorId: 3, perPersonQty: '0.025', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 5, itemName: 'காய்ந்த மிளகாய்', itemNameEn: 'Dry Red Chilli', contractorId: 3, perPersonQty: '0.001', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 6, itemName: 'கடுகு', itemNameEn: 'Mustard Seeds', contractorId: 3, perPersonQty: '0.001', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 7, itemName: 'புளி – விதை நீக்கியது', itemNameEn: 'Tamarind (Seedless)', contractorId: 3, perPersonQty: '0.015', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 8, itemName: 'வெந்தயம்', itemNameEn: 'Fenugreek Seeds', contractorId: 3, perPersonQty: '0.001', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 9, itemName: 'கடலை எண்ணெய்', itemNameEn: 'Groundnut Oil', contractorId: 3, perPersonQty: '0.020', unit: 'Litre', wastageRate: 0.0, isEgg: false },
  { itemId: 10, itemName: 'கொத்தமல்லி விதை', itemNameEn: 'Coriander Seeds', contractorId: 3, perPersonQty: '0.002', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 11, itemName: 'ரவை', itemNameEn: 'Rava / Semolina', contractorId: 3, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 12, itemName: 'சீரகம்', itemNameEn: 'Cumin Seeds', contractorId: 3, perPersonQty: '0.001', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 13, itemName: 'மிளகு', itemNameEn: 'Black Pepper', contractorId: 3, perPersonQty: '0.001', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 14, itemName: 'உப்பு', itemNameEn: 'Salt', contractorId: 3, perPersonQty: '0.025', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 15, itemName: 'பூண்டு', itemNameEn: 'Garlic', contractorId: 3, perPersonQty: '0.002', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 16, itemName: 'கீரை – அரைக்கீரை மட்டும்', itemNameEn: 'Greens (Araikeerai only)', contractorId: 2, perPersonQty: '0.100', unit: 'Kg', wastageRate: 0.125, isEgg: false },
  { itemId: 17, itemName: 'வெங்காயம்  பெல்லாரி', itemNameEn: 'Bellary Onion', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.125, isEgg: false },
  { itemId: 18, itemName: 'கருவேப்பிலை', itemNameEn: 'Curry Leaves', contractorId: 2, perPersonQty: '0.001', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 19, itemName: 'கொத்தமல்லித்தழை', itemNameEn: 'Coriander Leaves', contractorId: 2, perPersonQty: '0.001', unit: 'Kg', wastageRate: 0.0, isEgg: false },
  { itemId: 20, itemName: 'உருளைக்கிழங்கு', itemNameEn: 'Potato', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.125, isEgg: false },
  { itemId: 21, itemName: 'தக்காளி', itemNameEn: 'Tomato', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.125, isEgg: false },
  { itemId: 22, itemName: 'பீன்ஸ்', itemNameEn: 'Beans', contractorId: 2, perPersonQty: '0.025', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 23, itemName: 'கேரட்', itemNameEn: 'Carrot', contractorId: 2, perPersonQty: '0.025', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 24, itemName: 'சின்ன வெங்காயம்', itemNameEn: 'Small Onion (Shallots)', contractorId: 2, perPersonQty: '0.020', unit: 'Kg', wastageRate: 0.125, isEgg: false },
  { itemId: 25, itemName: 'கொத்தவரங்காய்', itemNameEn: 'Cluster Beans', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 26, itemName: 'அவரைக்காய்', itemNameEn: 'Broad Beans', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 27, itemName: 'சௌசௌ', itemNameEn: 'Chow Chow', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 28, itemName: 'பீட்ரூட்', itemNameEn: 'Beetroot', contractorId: 2, perPersonQty: '0.025', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 29, itemName: 'முள்ளங்கி', itemNameEn: 'Radish', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 30, itemName: 'முருங்கைக்காய்', itemNameEn: 'Drumstick', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 31, itemName: 'வெண்டைக்காய்', itemNameEn: 'Ladies Finger', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 32, itemName: 'கத்திரிக்காய்', itemNameEn: 'Brinjal', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 33, itemName: 'புடலங்காய்', itemNameEn: 'Snake Gourd', contractorId: 2, perPersonQty: '0.050', unit: 'Kg', wastageRate: 0.25, isEgg: false },
  { itemId: 34, itemName: 'வாழைப்பழம் – பூவன்', itemNameEn: 'Banana (Poovan)', contractorId: 1, perPersonQty: '1', unit: 'No', wastageRate: 0.0, isEgg: false },
  { itemId: 35, itemName: 'முட்டை', itemNameEn: 'Egg', contractorId: 1, perPersonQty: '1', unit: 'No', wastageRate: 0.0, isEgg: true }
];

const CONTRACTORS = [
  { code: 1, name: 'Srinivasan B', shortName: 'Contractor 1', category: 'Eggs & Bananas' },
  { code: 2, name: 'Jamunali JM', shortName: 'Contractor 2', category: 'Vegetables & Greens' },
  { code: 3, name: 'Provisions Supplier', shortName: 'Contractor 3', category: 'Provisions & Groceries' },
  { code: 4, name: 'Contractor 4', shortName: 'Contractor 4', category: 'Special / Unassigned' },
  { code: 5, name: 'Contractor 5', shortName: 'Contractor 5', category: 'Special / Unassigned' }
];

const DEFAULT_WARDS = [
  { id: '1', wardName: 'Male Ward - 1', dietCount: 120, selfFoodCount: 10, eggCount: 0, remarks: '' },
  { id: '2', wardName: 'Male Ward - 2', dietCount: 95, selfFoodCount: 12, eggCount: 0, remarks: '' },
  { id: '3', wardName: 'Female Ward - 1', dietCount: 110, selfFoodCount: 15, eggCount: 0, remarks: '' },
  { id: '4', wardName: 'Female Ward - 2', dietCount: 100, selfFoodCount: 20, eggCount: 0, remarks: '' },
  { id: '5', wardName: 'Labour Ward', dietCount: 80, selfFoodCount: 5, eggCount: 80, remarks: 'Eggs for all labour patients' },
  { id: '6', wardName: 'PS Ward', dietCount: 65, selfFoodCount: 8, eggCount: 65, remarks: 'Post-surgery eggs' },
  { id: '7', wardName: 'Children Ward', dietCount: 50, selfFoodCount: 10, eggCount: 50, remarks: 'Pediatric diet' },
  { id: '8', wardName: 'Eye Ward', dietCount: 40, selfFoodCount: 4, eggCount: 0, remarks: '' },
  { id: '9', wardName: 'CMCHIS Ward - Male', dietCount: 70, selfFoodCount: 8, eggCount: 0, remarks: 'Insurance diet' },
  { id: '10', wardName: 'CMCHIS Ward - Female', dietCount: 50, selfFoodCount: 6, eggCount: 0, remarks: 'Insurance diet' },
  { id: '11', wardName: 'AE Ward', dietCount: 20, selfFoodCount: 4, eggCount: 0, remarks: 'Accident & Emergency' },
  { id: '12', wardName: 'HD Unit (Male / Female)', dietCount: 0, selfFoodCount: 0, eggCount: 0, remarks: 'No food / No egg' }
];

// Generate SQL Dump
function generateSqlDump() {
  let sql = `-- =================================================================\n`;
  sql += `-- GOVERNMENT HOSPITAL, VIRUDHACHALAM, CUDDALORE DISTRICT\n`;
  sql += `-- HOSPITAL DIET DATABASE BACKUP (PostgreSQL Schema & Inserts)\n`;
  sql += `-- Export Timestamp: ${new Date().toISOString()}\n`;
  sql += `-- =================================================================\n\n`;

  // 1. Table: diet_item_supplier_assignments
  sql += `-- -----------------------------------------------------------------\n`;
  sql += `-- 1. Table: diet_item_supplier_assignments\n`;
  sql += `-- -----------------------------------------------------------------\n`;
  sql += `CREATE TABLE IF NOT EXISTS diet_item_supplier_assignments (\n`;
  sql += `    item_id INT PRIMARY KEY,\n`;
  sql += `    item_name VARCHAR(150),\n`;
  sql += `    item_name_en VARCHAR(150),\n`;
  sql += `    contractor_id INT,\n`;
  sql += `    contractor_name VARCHAR(150),\n`;
  sql += `    per_person_qty VARCHAR(50),\n`;
  sql += `    unit VARCHAR(20),\n`;
  sql += `    wastage_rate DOUBLE PRECISION,\n`;
  sql += `    is_egg BOOLEAN DEFAULT FALSE,\n`;
  sql += `    is_custom BOOLEAN DEFAULT FALSE,\n`;
  sql += `    is_locked BOOLEAN DEFAULT FALSE,\n`;
  sql += `    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP\n`;
  sql += `);\n\n`;

  DIET_ITEM_MASTER.forEach(item => {
    const c = CONTRACTORS.find(con => con.code === item.contractorId);
    const cName = c ? c.name : `Contractor ${item.contractorId}`;
    sql += `INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (${item.itemId}, '${item.itemName.replace(/'/g, "''")}', '${item.itemNameEn.replace(/'/g, "''")}', ${item.contractorId}, '${cName.replace(/'/g, "''")}', '${item.perPersonQty}', '${item.unit}', ${item.wastageRate}, ${item.isEgg}, false, true) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n`;
  });

  // 2. Table: contractors
  sql += `\n-- -----------------------------------------------------------------\n`;
  sql += `-- 2. Table: contractors\n`;
  sql += `-- -----------------------------------------------------------------\n`;
  sql += `CREATE TABLE IF NOT EXISTS contractors (\n`;
  sql += `    code INT PRIMARY KEY,\n`;
  sql += `    name VARCHAR(150),\n`;
  sql += `    short_name VARCHAR(50),\n`;
  sql += `    category VARCHAR(100),\n`;
  sql += `    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP\n`;
  sql += `);\n\n`;

  CONTRACTORS.forEach(c => {
    sql += `INSERT INTO contractors (code, name, short_name, category) VALUES (${c.code}, '${c.name.replace(/'/g, "''")}', '${c.shortName}', '${c.category}') ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, short_name = EXCLUDED.short_name, category = EXCLUDED.category, updated_at = CURRENT_TIMESTAMP;\n`;
  });

  // 3. Table: manual_diet_records
  sql += `\n-- -----------------------------------------------------------------\n`;
  sql += `-- 3. Table: manual_diet_records\n`;
  sql += `-- -----------------------------------------------------------------\n`;
  sql += `CREATE TABLE IF NOT EXISTS manual_diet_records (\n`;
  sql += `    diet_date VARCHAR(30) PRIMARY KEY,\n`;
  sql += `    data_json TEXT,\n`;
  sql += `    total_diet INTEGER,\n`;
  sql += `    total_self_food INTEGER,\n`;
  sql += `    total_egg INTEGER,\n`;
  sql += `    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP\n`;
  sql += `);\n\n`;

  const todayStr = '2026-10-02';
  const totalDiet = DEFAULT_WARDS.reduce((s, r) => s + r.dietCount, 0);
  const totalSelfFood = DEFAULT_WARDS.reduce((s, r) => s + r.selfFoodCount, 0);
  const totalEgg = DEFAULT_WARDS.reduce((s, r) => s + r.eggCount, 0);
  const jsonEscaped = JSON.stringify({ rows: DEFAULT_WARDS, excludedItemIds: [] }).replace(/'/g, "''");

  sql += `INSERT INTO manual_diet_records (diet_date, data_json, total_diet, total_self_food, total_egg, updated_at) VALUES ('${todayStr}', '${jsonEscaped}', ${totalDiet}, ${totalSelfFood}, ${totalEgg}, CURRENT_TIMESTAMP) ON CONFLICT (diet_date) DO UPDATE SET data_json = EXCLUDED.data_json, total_diet = EXCLUDED.total_diet, total_self_food = EXCLUDED.total_self_food, total_egg = EXCLUDED.total_egg, updated_at = CURRENT_TIMESTAMP;\n`;

  // 4. Table: diet_config_records
  sql += `\n-- -----------------------------------------------------------------\n`;
  sql += `-- 4. Table: diet_config_records\n`;
  sql += `-- -----------------------------------------------------------------\n`;
  sql += `CREATE TABLE IF NOT EXISTS diet_config_records (\n`;
  sql += `    config_key VARCHAR(50) PRIMARY KEY,\n`;
  sql += `    config_value TEXT,\n`;
  sql += `    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP\n`;
  sql += `);\n\n`;

  sql += `INSERT INTO diet_config_records (config_key, config_value, updated_at) VALUES ('contractors', '${JSON.stringify(CONTRACTORS).replace(/'/g, "''")}', CURRENT_TIMESTAMP) ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = CURRENT_TIMESTAMP;\n`;
  sql += `INSERT INTO diet_config_records (config_key, config_value, updated_at) VALUES ('food_items', '${JSON.stringify(DIET_ITEM_MASTER).replace(/'/g, "''")}', CURRENT_TIMESTAMP) ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = CURRENT_TIMESTAMP;\n`;

  return sql;
}

// Generate Excel Workbook
function generateExcel() {
  const wb = XLSX.utils.book_new();

  // Sheet 1: diet_item_supplier_assignments
  const itemRows = DIET_ITEM_MASTER.map((item, idx) => {
    const c = CONTRACTORS.find(con => con.code === item.contractorId);
    return {
      'Item ID': item.itemId,
      'Food Item Name (Tamil)': item.itemName,
      'Food Item Name (English)': item.itemNameEn,
      'Contractor Code': item.contractorId,
      'Contractor Name': c ? c.name : `Contractor ${item.contractorId}`,
      'Per Person Qty': item.perPersonQty,
      'Unit': item.unit,
      'Wastage Rate': item.wastageRate,
      'Is Egg Required': item.isEgg ? 'YES' : 'NO',
      'Status': 'ACTIVE & LOCKED'
    };
  });
  const wsItems = XLSX.utils.json_to_sheet(itemRows);
  XLSX.utils.book_append_sheet(wb, wsItems, 'Diet Item Assignments (SQL)');

  // Sheet 2: contractors
  const contractorRows = CONTRACTORS.map(c => ({
    'Contractor Code': c.code,
    'Contractor Name': c.name,
    'Short Name': c.shortName,
    'Category / Supplies': c.category,
    'Assigned Items Count': DIET_ITEM_MASTER.filter(it => it.contractorId === c.code).length
  }));
  const wsContractors = XLSX.utils.json_to_sheet(contractorRows);
  XLSX.utils.book_append_sheet(wb, wsContractors, 'Contractors');

  // Sheet 3: Ward Wise Diet Records
  const wardRows = DEFAULT_WARDS.map((w, idx) => ({
    'Sl.No': idx + 1,
    'Diet Date': '2026-10-02',
    'Ward Name': w.wardName,
    'Diet Count': w.dietCount,
    'Self Food Count': w.selfFoodCount,
    'Egg Required Count': w.eggCount,
    'Remarks': w.remarks || '-'
  }));
  const wsWards = XLSX.utils.json_to_sheet(wardRows);
  XLSX.utils.book_append_sheet(wb, wsWards, 'Ward Wise Diet Records');

  // Sheet 4: Calculated Diet Supplies
  const totalDiet = DEFAULT_WARDS.reduce((s, r) => s + r.dietCount, 0);
  const totalEgg = DEFAULT_WARDS.reduce((s, r) => s + r.eggCount, 0);

  const supplyRows = DIET_ITEM_MASTER.map((item, idx) => {
    const c = CONTRACTORS.find(con => con.code === item.contractorId);
    let net = 0;
    let gross = 0;
    if (item.isEgg) {
      net = totalEgg * (parseFloat(item.perPersonQty) || 1);
      gross = net;
    } else {
      net = totalDiet * (parseFloat(item.perPersonQty) || 0);
      const wastageRate = parseFloat(item.wastageRate) || 0;
      gross = wastageRate > 0 ? net / (1 - wastageRate) : net;
    }

    return {
      'Sl.No': idx + 1,
      'Food Item Name (Tamil)': item.itemName,
      'English Name': item.itemNameEn,
      'Contractor': c ? `${c.name} (${c.shortName})` : `Contractor ${item.contractorId}`,
      'Per Person Qty': item.perPersonQty,
      'Unit': item.unit,
      'Net Qty': Number(net.toFixed(3)),
      'Gross Required Qty': Number(gross.toFixed(3)),
      'Rounded Requirement': item.unit === 'No' ? Math.ceil(gross) : Number(gross.toFixed(3))
    };
  });
  const wsSupplies = XLSX.utils.json_to_sheet(supplyRows);
  XLSX.utils.book_append_sheet(wb, wsSupplies, 'Diet Supplies Calculation');

  return wb;
}

// Write files
const outputDir = path.resolve(__dirname, '..');
const sqlContent = generateSqlDump();
const sqlPath = path.join(outputDir, 'hospitalDiet_database_backup.sql');
fs.writeFileSync(sqlPath, sqlContent, 'utf8');
console.log('Saved SQL dump:', sqlPath);

const wb = generateExcel();
const excelPath = path.join(outputDir, 'hospitalDiet_database_backup.xlsx');
XLSX.writeFile(wb, excelPath);
console.log('Saved Excel backup:', excelPath);

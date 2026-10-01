-- ====================================================================
-- HOSPITAL DIET DATABASE BACKUP (PostgreSQL)
-- File: hospitalDiet_db_backup_20261001.sql
-- Hospital: Government Hospital, Virudhachalam, Cuddalore District
-- Generated: 2026-10-01 17:20:00
-- ====================================================================

-- 1. Table structure for manual_diet_records
CREATE TABLE IF NOT EXISTS manual_diet_records (
    diet_date VARCHAR(30) PRIMARY KEY,
    data_json TEXT,
    total_diet INTEGER,
    total_self_food INTEGER,
    total_egg INTEGER,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Table structure for diet_config_records
CREATE TABLE IF NOT EXISTS diet_config_records (
    config_key VARCHAR(50) PRIMARY KEY,
    config_value TEXT,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Insert or update persistent contractor codes (Code 1 = Srinivasan B, Code 2 = Jamunali JM)
INSERT INTO diet_config_records (config_key, config_value, updated_at)
VALUES (
    'contractors',
    '[{"code":1,"name":"Srinivasan B","shortName":"Contractor 1","category":""},{"code":2,"name":"Jamunali JM","shortName":"Contractor 2","category":""},{"code":3,"name":"","shortName":"Contractor 3","category":""},{"code":4,"name":"","shortName":"Contractor 4","category":""},{"code":5,"name":"","shortName":"Contractor 5","category":""}]',
    CURRENT_TIMESTAMP
)
ON CONFLICT (config_key) DO UPDATE
SET config_value = EXCLUDED.config_value, updated_at = EXCLUDED.updated_at;

-- 4. Insert or update default ward manual diet template
INSERT INTO manual_diet_records (diet_date, data_json, total_diet, total_self_food, total_egg, updated_at)
VALUES (
    '2026-10-01',
    '[{"wardName":"Male Ward - 1","dietCount":120,"selfFoodCount":10,"eggCount":0,"remarks":""},{"wardName":"Male Ward - 2","dietCount":95,"selfFoodCount":12,"eggCount":0,"remarks":""},{"wardName":"Female Ward - 1","dietCount":110,"selfFoodCount":15,"eggCount":0,"remarks":""},{"wardName":"Female Ward - 2","dietCount":100,"selfFoodCount":20,"eggCount":0,"remarks":""},{"wardName":"Labour Ward","dietCount":80,"selfFoodCount":5,"eggCount":80,"remarks":""},{"wardName":"PS Ward","dietCount":40,"selfFoodCount":5,"eggCount":40,"remarks":""},{"wardName":"Children Ward","dietCount":75,"selfFoodCount":10,"eggCount":75,"remarks":""},{"wardName":"Eye Ward","dietCount":30,"selfFoodCount":5,"eggCount":0,"remarks":""},{"wardName":"CMCHIS Ward - Male","dietCount":60,"selfFoodCount":8,"eggCount":0,"remarks":""},{"wardName":"CMCHIS Ward - Female","dietCount":55,"selfFoodCount":7,"eggCount":0,"remarks":""},{"wardName":"AE Ward","dietCount":35,"selfFoodCount":5,"eggCount":0,"remarks":""},{"wardName":"HD Unit (Male / Female)","dietCount":0,"selfFoodCount":0,"eggCount":0,"remarks":"No food / No egg"}]',
    700,
    97,
    195,
    CURRENT_TIMESTAMP
)
ON CONFLICT (diet_date) DO UPDATE
SET data_json = EXCLUDED.data_json,
    total_diet = EXCLUDED.total_diet,
    total_self_food = EXCLUDED.total_self_food,
    total_egg = EXCLUDED.total_egg,
    updated_at = EXCLUDED.updated_at;

-- ====================================================================
-- END OF HOSPITAL DIET BACKUP
-- ====================================================================

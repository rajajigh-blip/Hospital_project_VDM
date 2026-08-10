const fs = require('fs');
const content = fs.readFileSync('f:\\Hospital-Admission-System-main\\backend\\start.log', 'utf16le');
fs.writeFileSync('f:\\Hospital-Admission-System-main\\backend\\start_utf8.log', content, 'utf8');

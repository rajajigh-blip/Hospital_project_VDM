import puppeteer from 'puppeteer';

async function run() {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  
  try {
    await page.goto('https://www.ghvdm.org', { waitUntil: 'domcontentloaded', timeout: 15000 });
    console.log("PAGE LOADED.");
    // Wait an extra 2 seconds for any JS errors to fire
    await new Promise(r => setTimeout(r, 2000));
    console.log("Errors found:", errors.length);
    errors.forEach(e => console.log("ERROR:", e));
  } catch (e) {
    console.log("PUPPETEER ERROR:", e);
    console.log("Errors before timeout:", errors.length);
    errors.forEach(e => console.log("ERROR:", e));
  }
  
  await browser.close();
  process.exit(0);
}

run();

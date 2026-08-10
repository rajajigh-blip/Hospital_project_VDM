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
    await page.goto('https://www.ghvdm.org', { waitUntil: 'networkidle0' });
    console.log("PAGE LOADED. Errors found:", errors.length);
    errors.forEach(e => console.log("ERROR:", e));
  } catch (e) {
    console.log("PUPPETEER ERROR:", e);
  }
  
  await browser.close();
  process.exit(0);
}

run();

import puppeteer from 'puppeteer';
import { spawn } from 'child_process';

async function run() {
  const server = spawn('npm', ['run', 'preview'], { shell: true });
  await new Promise(r => setTimeout(r, 4000));

  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  
  try {
    await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 10000 });
    await new Promise(r => setTimeout(r, 2000));
    console.log("Errors found:", errors.length);
    errors.forEach(e => console.log("ERROR:", e));
  } catch (e) {
    console.log("PUPPETEER ERROR:", e);
    errors.forEach(e => console.log("ERROR:", e));
  }
  
  await browser.close();
  server.kill();
  process.exit(0);
}

run();

import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';

async function run() {
  const indexHtml = fs.readFileSync(path.resolve('dist', 'index.html'), 'utf8');
  const dom = new JSDOM(indexHtml, { runScripts: "dangerously", resources: "usable", url: "http://localhost/" });
  
  dom.window.addEventListener("error", event => {
    console.error("DOM ERROR:", event.error.message, event.error.stack);
  });
  
  dom.window.addEventListener("unhandledrejection", event => {
    console.error("DOM UNHANDLED REJECTION:", event.reason);
  });
  
  setTimeout(() => {
    console.log("Done waiting.");
    process.exit(0);
  }, 5000);
}

run();

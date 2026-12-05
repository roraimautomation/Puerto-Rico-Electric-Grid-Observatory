import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const sizes=[[360,800],[384,832],[832,384],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080],[3840,2160]];
await mkdir('fat-results',{recursive:true});
const browser=await chromium.launch({headless:true});
const results=[];
const page=await browser.newPage();
const check=async(name,fn)=>{try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:String(e)});}};
const fit=async()=>{const v=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));if(v.scroll>v.width+1)throw Error(JSON.stringify(v));};
try{
 await page.goto('http://127.0.0.1:8787/',{waitUntil:'domcontentloaded'});
 await page.locator('.treemap').waitFor();
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(250);
  await check(width+'x'+height,async()=>{
   await fit();
   const map=await page.locator('.treemap').boundingBox();
   if(!map||map.width<=0||map.height<=0||map.width>width)throw Error('Invalid treemap bounds');
  });
  await page.screenshot({path:'fat-results/'+width+'x'+height+'.png',fullPage:true});
 }
 await page.setViewportSize({width:384,height:832});
 const filter=page.getByLabel('Filtrar tecnología');
 const option=await filter.locator('option').nth(1).getAttribute('value');
 await filter.selectOption(option);
 const before=await page.locator('.kpis').innerText();
 for(const [width,height] of [[832,384],[384,832]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(300);
  await check('rotation '+width+'x'+height,async()=>{
   await fit();
   if(await filter.inputValue()!==option)throw Error('Filter lost');
   if(await page.locator('.kpis').innerText()!==before)throw Error('KPI changed');
  });
 }
 await filter.selectOption('all');
 for(const width of [384,832]){
  await page.setViewportSize({width,height:width===384?832:384});
  for(let i=0;i<5;i++){
   await page.locator('nav[aria-label="Vista"] button').nth(i).click();
   await page.waitForTimeout(250);
   await check('tab '+i+' width '+width,fit);
  }
 }
}finally{
 await browser.close();
 await writeFile('fat-results/results.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results,null,2));
}
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;

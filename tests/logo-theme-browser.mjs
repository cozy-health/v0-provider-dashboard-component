import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const playwrightPath=process.env.ADMIN_PLAYWRIGHT_PATH || process.env.PROVIDER_PLAYWRIGHT_PATH
if(!playwrightPath)throw new Error('Set ADMIN_PLAYWRIGHT_PATH for the logo browser checks.')
const {chromium}=await import(pathToFileURL(playwrightPath).href)
const origin=process.env.COZY_REVIEW_ORIGIN || 'http://127.0.0.1:3100'
const browser=await chromium.launch({headless:true,...(process.env.COZY_BROWSER_CHANNEL ? {channel:process.env.COZY_BROWSER_CHANNEL} : {}),...(process.env.PROVIDER_CHROMIUM_PATH ? {executablePath:process.env.PROVIDER_CHROMIUM_PATH} : {})})
const page=await browser.newPage({viewport:{width:1440,height:1000}})
page.setDefaultNavigationTimeout(120000)
const before=process.argv.includes('--before')
try {
 for(const role of ['admin','provider']) {
  await page.goto(origin+'/__preview/'+role)
  const mark=page.locator('.workspace-sidebar .workspace-brand-mark')
  await mark.waitFor()
  for(const theme of ['light','dark']) {
   await page.evaluate(theme=>{document.documentElement.classList.toggle('dark',theme==='dark');document.documentElement.style.colorScheme=theme},theme)
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
   const facts=await mark.evaluate(async element=>{
    const img=element.querySelector('img');await img.decode()
    const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
    const context=canvas.getContext('2d');context.drawImage(img,0,0)
    return {background:getComputedStyle(element).backgroundColor,source:img.getAttribute('src'),cornerAlpha:context.getImageData(0,0,1,1).data[3]}
   })
   await mark.screenshot({path:`scratch/logo-${role}-${theme}-${before?'before':'after'}.png`})
   console.log(JSON.stringify({role,theme,...facts}))
   if(!before) {assert.equal(facts.background,'rgba(0, 0, 0, 0)');assert.ok(facts.source.includes('cozy-logo.svg'));assert.equal(facts.cornerAlpha,0)}
  }
 }
 console.log(before?'Recorded original logo backgrounds.':'PASS: both workspace logos have transparent assets and surfaces in both themes.')
}finally{await browser.close()}

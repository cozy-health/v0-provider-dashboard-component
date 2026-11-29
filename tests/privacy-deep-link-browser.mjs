import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const playwrightPath=process.env.ADMIN_PLAYWRIGHT_PATH || process.env.PROVIDER_PLAYWRIGHT_PATH
if(!playwrightPath)throw new Error('Set ADMIN_PLAYWRIGHT_PATH for the privacy browser checks.')
const {chromium}=await import(pathToFileURL(playwrightPath).href)
const origin=process.env.COZY_REVIEW_ORIGIN || 'http://127.0.0.1:3100'
const browser=await chromium.launch({headless:true,...(process.env.COZY_BROWSER_CHANNEL ? {channel:process.env.COZY_BROWSER_CHANNEL} : {}),...(process.env.PROVIDER_CHROMIUM_PATH ? {executablePath:process.env.PROVIDER_CHROMIUM_PATH} : {})})
const page=await browser.newPage({viewport:{width:1440,height:1000}})
page.setDefaultTimeout(6000)
page.setDefaultNavigationTimeout(120000)
const id='12345678-1234-4234-8234-123456789abc',calls=[],writes=[],errors=[]
page.on('pageerror',error=>errors.push(error.message))
await page.route('**/api/admin/privacy-requests**',async route=>{
 const request=route.request(),url=new URL(request.url());calls.push(url.pathname)
 if(request.method()!=='GET')writes.push(request.method())
 const row={id,user_id:3,kind:'export',status:'pending',version:1,outcome:null,created_at:'2026-11-25T06:48:08Z'}
 if(url.pathname.endsWith('/'+id))return route.fulfill({json:{data:row}})
 return route.fulfill({json:{data:{data:[row],last_page:1}}})
})
try{
 await page.goto(origin+'/__preview/admin')
 await page.goto(origin+'/admin/manage/privacy-requests?record='+id)
 await page.getByRole('dialog').waitFor()
 await page.getByRole('dialog').getByText('Request reference: '+id,{exact:true}).waitFor()
 assert.ok(calls.includes('/api/admin/privacy-requests/'+id))
 assert.deepEqual(writes,[])
 await page.keyboard.press('Escape')
 await page.getByRole('dialog').waitFor({state:'hidden'})
 await page.getByRole('button',{name:'Refresh requests'}).click()
 assert.equal(await page.getByRole('dialog').count(),0)
 const detailCalls=calls.filter(path=>path.endsWith('/'+id)).length
 await page.goto(origin+'/admin/manage/privacy-requests?record=invalid')
 await page.getByRole('heading',{name:'Privacy requests',exact:true}).waitFor()
 await page.getByRole('button',{name:'Review export request'}).waitFor()
 assert.equal(calls.filter(path=>path.endsWith('/'+id)).length,detailCalls)
 assert.deepEqual(writes,[]);assert.deepEqual(errors,[])
 console.log('PASS: exact privacy request opens from URL, reference is visible, opening never mutates, dismissal remains closed and invalid IDs never fetch details.')
}finally{await browser.close()}

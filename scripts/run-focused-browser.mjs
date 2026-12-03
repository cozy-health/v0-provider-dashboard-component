import {spawn} from 'node:child_process'
import {createConnection,createServer} from 'node:net'
import {mkdirSync,createWriteStream} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
mkdirSync('scratch',{recursive:true})
const log=createWriteStream('scratch/focused-preview.log')
const port=await new Promise((resolve,reject)=>{const probe=createServer();probe.once('error',reject);probe.listen(0,'127.0.0.1',()=>{const number=probe.address().port;probe.close(()=>resolve(number))})})
const env={...process.env,COZY_DESIGN_PORT:String(port),COZY_REVIEW_ORIGIN:'http://127.0.0.1:'+port}
const fixture=spawn(process.execPath,['--experimental-strip-types','scripts/design-preview.mjs'],{env,stdio:['ignore','pipe','pipe']})
fixture.stdout.pipe(log);fixture.stderr.pipe(log)
let exited=false;const closed=new Promise(resolve=>fixture.once('exit',()=>{exited=true;resolve()}))
const listening=()=>new Promise(resolve=>{const socket=createConnection({host:'127.0.0.1',port});socket.once('connect',()=>{socket.destroy();resolve(true)});socket.once('error',()=>{socket.destroy();resolve(false)})})
try {
 let ready=false
 for(let i=0;i<180;i++){if(exited)throw new Error('Local fixture stopped before readiness; inspect scratch/focused-preview.log.');if(await listening()){ready=true;break}await delay(1000)}
 if(!ready)throw new Error('Local fixture readiness timeout.')
 const files=['tests/logo-theme-browser.mjs']
 if(process.env.FOCUSED_BROWSER_SCOPE!=='branding')files.push('tests/privacy-deep-link-browser.mjs')
 for(const file of files)await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[file],{env,stdio:'inherit'});child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(new Error(file+' failed ('+code+')')))})
}finally{
 fixture.kill('SIGTERM');await Promise.race([closed,delay(5000)]);if(!exited)fixture.kill('SIGKILL');log.end()
}

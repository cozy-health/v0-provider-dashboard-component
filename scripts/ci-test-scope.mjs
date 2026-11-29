import {execFileSync} from 'node:child_process'
import {readFileSync,appendFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const branding=new Set(['public/images/cozy-logo.svg','public/images/cozy-logo.png','tests/logo-theme-browser.mjs'])
const isDoc=p=>(!p.includes('/') && p.endsWith('.md')) || (p.startsWith('docs/') && /\.(?:md|txt|png|jpe?g|webp|gif|pdf)$/.test(p))
export function selectScope(paths) {
 if(!paths?.length)return {mode:'full',suites:['admin','admin-management','provider','focused'],reason:'No trustworthy change range.'}
 const code=paths.filter(p=>!isDoc(p))
 if(!code.length)return {mode:'docs',suites:['none'],reason:'Documentation only.'}
 if(code.every(p=>branding.has(p)))return {mode:'branding',suites:['focused'],reason:'Only mapped logo assets/browser evidence changed.'}
 return {mode:'full',suites:['admin','admin-management','provider','focused'],reason:'Shared behavior, test infrastructure or unmapped scope requires full coverage.'}
}
export function changedFiles(event,name) {
 try {
  let base,head,args
  if(name==='pull_request') {base=event.pull_request.base.sha;head=event.pull_request.head.sha;args=[base+'...'+head]}
  else if(name==='push') {base=event.before;head=event.after;if(!base.replaceAll('0',''))return null;args=[base,head]}
  else return null
  if(![base,head].every(s=>/^[a-f0-9]{40}$/.test(s)))return null
  const raw=execFileSync('git',['diff','--name-only','-z','--no-renames',...args],{encoding:'utf8'})
  return raw.split('\0').filter(Boolean)
 }catch{return null}
}
export function currentScope() {
 try{return selectScope(changedFiles(JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')),process.env.GITHUB_EVENT_NAME))}
 catch{return selectScope(null)}
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) {
 const scope=currentScope();console.log(JSON.stringify(scope))
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,`mode=${scope.mode}\nsuites=${JSON.stringify(scope.suites)}\n`)
}

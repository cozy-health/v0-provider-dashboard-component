import {readdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {currentScope} from './ci-test-scope.mjs'
const scope=currentScope()
if(scope.mode!=='full'){console.log('No unrelated business-unit suite for '+scope.mode+' changes.');process.exit(0)}
const files=readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f)
if(!files.length)throw new Error('Expected unit tests are missing.')
const result=spawnSync(process.execPath,['--test',...files],{stdio:'inherit'})
if(result.error)throw result.error
process.exit(result.status??1)

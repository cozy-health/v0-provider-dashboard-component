import test from 'node:test'
import assert from 'node:assert/strict'
import {selectScope,changedFiles} from '../scripts/ci-test-scope.mjs'
test('logo-only scope covers both themes and roles without unrelated business suites',()=>{assert.deepEqual(selectScope(['tests/logo-theme-browser.mjs','public/images/cozy-logo.svg']).suites,['focused'])})
test('unknown/shared/session/dependency/workflow/payment inputs always require full coverage',()=>{for(const path of ['components/workspace/workspace-shell.tsx','components/workspace/workspace.css','docs/example.sh','public/legal/terms.md','lib/provider-session.ts','components/admin/customer-operations.tsx','package-lock.json','.github/workflows/release.yml','scripts/ci-test-scope.mjs','components/billing.tsx','tests/new.test.mjs'])assert.equal(selectScope(['public/images/cozy-logo.svg',path]).mode,'full',path)})
test('documentation-only scope has no application browser matrix',()=>assert.equal(selectScope(['README.md','docs/review.png']).mode,'docs'))
test('executable examples under docs are not silently ignored',()=>assert.equal(selectScope(['docs/example.ts']).mode,'full'))
test('unknown or empty change range uses full coverage',()=>{assert.equal(selectScope(null).mode,'full');assert.equal(selectScope([]).mode,'full')})
test('manual events, new branches and malformed metadata cannot narrow coverage',()=>{assert.equal(changedFiles({},'workflow_dispatch'),null);assert.equal(changedFiles({before:'0'.repeat(40),after:'a'.repeat(40)},'push'),null);assert.equal(changedFiles({pull_request:{}},'pull_request'),null)})

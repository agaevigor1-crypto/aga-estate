import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

test('service answers start and selects a district using Telegram API mock',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'aga-publisher-test-'));
  const root=fileURLToPath(new URL('../',import.meta.url));
  const child=spawn(process.execPath,['--import',pathToFileURL(resolve(root,'test/mock-telegram.mjs')).href,resolve(root,'src/service.mjs')],{
    cwd:root,env:{...process.env,BOT_TOKEN:'test',ADMIN_CHAT_ID:'123',CHANNEL_ID:'@testchannel',PUBLISHER_DB:join(dir,'test.sqlite')},
    stdio:['ignore','pipe','pipe']
  });
  let out='',errors='';
  child.stdout.on('data',b=>out+=b);
  child.stderr.on('data',b=>errors+=b);
  const closed=new Promise(r=>child.on('close',r));
  try {
    const end=Date.now()+10000;
    while(!out.includes('MOCK_NEXT_STEP') && Date.now()<end && child.exitCode===null)
      await new Promise(r=>setTimeout(r,30));
    assert.match(out,/MOCK_DISTRICTS:12/,errors);
    assert.match(out,/MOCK_NEXT_STEP/,errors);
    assert.equal((out.match(/MOCK_ACK/g)||[]).length,4);
  } finally {
    child.kill();
    await closed;
    if(resolve(dir).startsWith(resolve(tmpdir(),'aga-publisher-test-'))) rmSync(dir,{recursive:true,force:true});
  }
});

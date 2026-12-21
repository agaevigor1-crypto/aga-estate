import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

for(const mode of ['direct','moderated']) test('full '+mode+' flow with photos and editing',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'aga-publisher-test-'));
  const root=fileURLToPath(new URL('../',import.meta.url));
  const child=spawn(process.execPath,['--import',pathToFileURL(resolve(root,'test/mock-flow.mjs')).href,
    resolve(root,'src/service.mjs')],{cwd:root,env:{...process.env,BOT_TOKEN:'test',ADMIN_CHAT_ID:'123',
      CHANNEL_ID:'@testchannel',PUBLISHER_DB:join(dir,'test.sqlite'),MOCK_MODE:mode},stdio:['ignore','pipe','pipe']});
  let out='',errors='';
  child.stdout.on('data',b=>out+=b);
  child.stderr.on('data',b=>errors+=b);
  const closed=new Promise(r=>child.on('close',r));
  try {
    const end=Date.now()+10000;
    const done=mode==='moderated'?'MOCK_MODERATION_OFF':'MOCK_MATCHED_PREVIEW';
    while(!out.includes(done)&&Date.now()<end&&child.exitCode===null)
      await new Promise(r=>setTimeout(r,25));
    for(const marker of ['MOCK_CONTACT_REQUEST','MOCK_DEFAULT_PHONE','MOCK_PREVIEW_PHOTOS','MOCK_PUBLISHED','MOCK_MATCHED_PREVIEW',done])
      assert.ok(out.includes(marker),marker+'\n'+out+'\n'+errors);
    if(mode==='moderated') {
      assert.ok(out.includes('MOCK_MODERATION_ON'),out);
      assert.ok(out.includes('MOCK_REVIEW'),out);
    } else assert.ok(!out.includes('MOCK_REVIEW'),out);
  } finally {
    child.kill();
    await closed;
    if(resolve(dir).startsWith(resolve(tmpdir(),'aga-publisher-test-'))) rmSync(dir,{recursive:true,force:true});
  }
});

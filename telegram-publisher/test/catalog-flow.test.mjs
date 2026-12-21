import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
test('channel deep link opens district catalog through to listing links',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'aga-publisher-test-')),root=fileURLToPath(new URL('../',import.meta.url));
  const child=spawn(process.execPath,['--import',pathToFileURL(resolve(root,'test/mock-catalog.mjs')).href,
    resolve(root,'src/service.mjs')],{cwd:root,env:{...process.env,BOT_TOKEN:'test',ADMIN_CHAT_ID:'123',
    CHANNEL_ID:'@testchannel',PUBLISHER_CATALOG_SCAN:'0',PUBLISHER_DB:join(dir,'test.sqlite')},stdio:['ignore','pipe','pipe']});
  let out='',err='';
  child.stdout.on('data',b=>out+=b);child.stderr.on('data',b=>err+=b);
  const closed=new Promise(r=>child.on('close',r));
  try {
    const end=Date.now()+10000;
    while(!out.includes('CAT_LINKS')&&Date.now()<end&&child.exitCode===null)
      await new Promise(r=>setTimeout(r,30));
    for(const m of ['CAT_DISTRICTS','CAT_RENT','CAT_ROOMS','CAT_AREA','CAT_PRICE','CAT_LINKS']) assert.ok(out.includes(m),m+'\n'+out+'\n'+err);
  } finally {
    child.kill();await closed;
    if(resolve(dir).startsWith(resolve(tmpdir(),'aga-publisher-test-'))) rmSync(dir,{recursive:true,force:true});
  }
});

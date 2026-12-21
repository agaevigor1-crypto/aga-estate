import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createSitePublisher, siteConfig } from '../src/site-publish.mjs';

const env = {
  PUBLISHER_SUPABASE_URL:'https://test.supabase.co',
  PUBLISHER_SUPABASE_KEY:'sb_publishable_example',
  PUBLISHER_SITE_EMAIL:'test@example.org', PUBLISHER_SITE_PASSWORD:'test-only',
};
const config = siteConfig(env);
const listing = {price:'70000', seller_phone:'+998887519999', category:'apartment', deal_type:'sale',
  title:'Квартира',district:'Юнусабадский'};
const sample = {id:randomUUID(), photos:['one','two'], listing};

test('site settings refuse missing configuration, secret keys and foreign endpoints',()=>{
  assert.equal(siteConfig({}),null);
  assert.equal(siteConfig({...env,PUBLISHER_SUPABASE_KEY:'sb_secret_example'}),null);
  assert.equal(siteConfig({...env,PUBLISHER_SUPABASE_URL:'https://test.supabase.co.example.org'}),null);
  assert.equal(createSitePublisher({config:null}),null);
  assert.equal(config.project,env.PUBLISHER_SUPABASE_URL);
});

function backend(t) {
  const calls = [];
  const state = {moderator:true, rows:[], calls};
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const path = new URL(url).pathname;
    const {method='GET',headers,body} = options;
    calls.push({method,path,body});
    if (url.startsWith('https://api.telegram.org/file/')) {
      assert.equal(headers,undefined);
      if (state.failPhoto && path.endsWith('two.jpg')) return new Response(null,{status:404});
      return new Response(new Uint8Array([255,216,255,17,255,217]));
    }
    assert.ok(url.startsWith(config.project+'/'));
    assert.equal(headers.apikey,config.key);
    if (path === '/auth/v1/token') return Response.json({access_token:'session',expires_in:3600});
    assert.equal(headers.Authorization,'Bearer session');
    if (path === '/auth/v1/user') {
      return Response.json({id:'user',app_metadata:{aga_moderator:state.moderator},user_metadata:{aga_moderator:true}});
    }
    if (path === '/rest/v1/properties') return Response.json(state.rows);
    if (path.startsWith('/storage/v1/object/')) return Response.json({});
    if (path === '/rest/v1/rpc/publish_bulk_listing_with_phone') {
      const data = JSON.parse(body);
      state.rows = [{id:data.listing_id,is_published:true,property_images:data.photo_paths.map((storage_path,sort_order)=>({storage_path,sort_order}))}];
      if (state.loseReply) throw new Error('private network detail');
      return new Response(null,{status:204});
    }
    throw new Error('Unexpected path');
  });
  const api = async (method,{file_id})=>{
    assert.equal(method,'getFile');
    return {file_path:'photos/' + file_id + '.jpg'};
  };
  state.publish = createSitePublisher({config,api,token:'test-only'});
  return state;
}

test('server-side moderator role is necessary even with an active session', async t=>{
  const server = backend(t);
  await server.publish(sample);
  const start = server.calls.length;
  server.moderator=false;
  await assert.rejects(server.publish({...sample,id:randomUUID()}),/роль модератора/);
  assert.deepEqual(server.calls.slice(start).map(x=>x.path),['/auth/v1/user']);
});

test('two ordered JPEGs and moderator RPC, lost response is safe to retry',async t=>{
  const server = backend(t);
  server.loseReply=true;
  await assert.rejects(server.publish(sample),/Нет ответа/);
  await server.publish(sample);
  const rpc = server.calls.filter(c=>c.path.includes('/rpc/'));
  assert.equal(rpc.length,1);
  const data = JSON.parse(rpc[0].body);
  assert.equal(data.listing_id,sample.id);
  assert.deepEqual(data.listing,listing);
  assert.equal(data.photo_paths.length,2);
  for (const [index,path] of data.photo_paths.entries()) {
    assert.ok(path.startsWith(sample.id+'/bulk-'+index+'-'));
    assert.match(path,/-[a-f0-9]{64}\.jpg$/);
    assert.ok(server.calls.some(c=>c.path==='/storage/v1/object/property-photos/'+path));
  }
  assert.equal(server.calls.filter(c=>c.method==='DELETE').length,0);
});

test('failed album upload cleans only its own staged photo, no card is published',async t=>{
  const server = backend(t);
  server.failPhoto=true;
  await assert.rejects(server.publish(sample),/получение фото/);
  assert.equal(server.calls.filter(c=>c.path.includes('/rpc/')).length,0);
  const cleanup = server.calls.find(c=>c.method==='DELETE');
  const {prefixes} = JSON.parse(cleanup.body);
  assert.equal(prefixes.length,1);
  assert.ok(prefixes[0].startsWith(sample.id+'/bulk-0-'));
});

import {parsePage,pageIds} from './catalog.mjs';
const base='https://t.me/s/orient_luxury_uz';
const pause=ms=>new Promise(r=>setTimeout(r,ms));

// Public channel previews provide historical message IDs and captions.
// Scan one page at a time, with a saved cursor and a delay between requests.
export async function scanCatalog(store,getCursor,setCursor,isStopping) {
  let recentAt=0;
  async function page(suffix) {
    const r=await fetch(base+suffix,{signal:AbortSignal.timeout(20000)});
    if(!r.ok) throw Error('Catalog preview HTTP '+r.status);
    return r.text();
  }
  while(!isStopping()) {
    try {
      if(Date.now()>recentAt) {
        for(const row of parsePage(await page(''))) store.add(row);
        recentAt=Date.now()+300000;
        await pause(2000);
      }
      const cursor=getCursor()||2212;
      if(cursor>1) {
        const html=await page('?before='+cursor);
        const ids=pageIds(html).filter(id=>id<cursor);
        if(ids.length) {
          for(const row of parsePage(html)) store.add(row);
          setCursor(Math.min(...ids));
        } else if(recentAt) setCursor(1);
      }
      await pause(cursor>1?2000:300000);
    } catch {
      await pause(60000);
    }
  }
}

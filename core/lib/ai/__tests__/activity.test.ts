import test from 'node:test';
import assert from 'node:assert/strict';
import { activityTime, activityDays, recentItems, selectRecentOrLatestPosts, friendlyActivityDate, verifiedXPost, firecrawlPosts } from '../activityPolicy.ts';
import { searchRecentX } from '../activitySearch.ts';
const jsonResponse = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
const now = Date.parse('2026-12-14T12:00:00Z');
const postId = (time: number) => ((BigInt(time) - 1288834974657n) << 22n).toString();
const url = `https://x.com/samy/status/${postId(now - 1000)}`;
test('digest excludes stale, unknown, invalid and future dates; sorts and deduplicates', () => {
  const data = [{id:'old',date:'2020-01-01'}, {id:'x',date:now-1000}, {id:'fc',date:(now-2000)/1000}, {id:'x',date:now-1000}, {id:'future',date:now+1}, {id:'unknown'}, {id:'bad',date:'broken'}, {id:'edge',date:now-30*86400000}];
  assert.deepEqual(recentItems(data, v=>v.date,now,30,v=>v.id).map(v=>v.id),['x','fc','edge']);
});
test('selectRecentOrLatestPosts keeps recent window when populated and falls back to last 10 older posts when past 30 days are empty', () => {
  const mixed = [
    { id: 'recent', date: now - 2 * 86400000 },
    { id: 'older', date: now - 45 * 86400000 },
  ];
  const recentResult = selectRecentOrLatestPosts(mixed, (v) => v.date, now, 30, 10, (v) => v.id);
  assert.equal(recentResult.usedLatestFallback, false);
  assert.deepEqual(recentResult.items.map((v) => v.id), ['recent']);

  const allOlder = Array.from({ length: 12 }, (_, idx) => ({
    id: `old-${idx + 1}`,
    date: now - (40 + idx) * 86400000,
  }));
  allOlder.push({ id: 'future', date: now + 60_000 });
  const fallbackResult = selectRecentOrLatestPosts(allOlder, (v) => v.date, now, 30, 10, (v) => v.id);
  assert.equal(fallbackResult.usedLatestFallback, true);
  assert.equal(fallbackResult.items.length, 10);
  assert.equal(fallbackResult.items[0].id, 'old-1');
  assert.equal(fallbackResult.items[9].id, 'old-10');
});
test('dates normalize provider seconds, milliseconds and ISO values; friendly format is deterministic', () => {
  assert.equal(activityTime(now/1000),now); assert.equal(activityTime(String(now)),now);
  assert.equal(activityTime(new Date(now).toISOString()),now);
  for (const bad of [undefined,null,0,'',NaN]) assert.ok(Number.isNaN(activityTime(bad)));
  assert.equal(friendlyActivityDate(now),'14 Dec 26'); assert.equal(friendlyActivityDate('invalid'),'Date unavailable');
  assert.equal(activityDays(undefined),30); assert.equal(activityDays('7'),30); assert.equal(activityDays(0),1); assert.equal(activityDays(1000),90);
});
test('X discovery verifies exact author/host and creation date from ID, ignoring index timestamps', () => {
  assert.equal(verifiedXPost(url,'SaMy')?.date,new Date(now-1000).toISOString());
  for (const bad of [url.replace('x.com','x.com.evil.test'),url.replace('/samy/','/someone/'),url.replace('https:', 'http:'),url+'/photo/1', 'https://x.com/samy',url.replace('x.com','user:password@x.com')]) assert.equal(verifiedXPost(bad,'samy'),null);
  const results = firecrawlPosts({data:{web:[{url,description:'Latest',publishedDate:'1999-01-01'},{url:'http://127.0.0.1/x',description:'bad'},{url:url.replace('/samy/','/someone/'),description:'wrong author'}]}},'samy');
  assert.equal(results.length,1); assert.equal(results[0].date,new Date(now-1000).toISOString());
});
test('Firecrawl uses bounded authenticated server request and excludes stale indexed posts', async () => {
  let requests=0;
  const request: typeof fetch = async (input,init) => {
    requests++; assert.equal(String(input),'https://api.firecrawl.dev/v2/search');
    assert.equal(new Headers(init?.headers).get('Authorization'),'Bearer test-key');
    const body=JSON.parse(String(init?.body)); assert.equal(body.limit,5); assert.deepEqual(body.sources,['web']); assert.match(body.query,/site:x.com\/samy\/status after:2026-11-14/); assert.ok(init?.signal);
    return jsonResponse({success:true,data:{web:[{url,description:'Fresh'},{url:`https://x.com/samy/status/${postId(now-100*86400000)}`,description:'Old'}]}});
  };
  assert.equal((await searchRecentX('samy',30,now,'test-key',request)).length,1); assert.equal(requests,1);
  await assert.rejects(searchRecentX('samy/../admin',30,now,'test-key',request)); assert.equal(requests,1);
});
test('Firecrawl fails closed on authorization, upstream and malformed payloads', async () => {
  for (const response of [new Response('',{status:401}),new Response('',{status:429}),jsonResponse({success:false}),jsonResponse({data:{}})]) {
    await assert.rejects(searchRecentX('samy',30,now,'secret-test',async()=>response),/Social search is unavailable/);
  }
  assert.deepEqual(await searchRecentX('samy',30,now,'test',async()=>jsonResponse({success:true,data:{web:[]}})),[]);
});

test('explorer provider distinguishes empty accounts from auth/rate limits/errors', async () => {
  const {explorerRows}=await import('../activityProviderPolicy.ts');
  assert.deepEqual(explorerRows(true,{status:'1',result:[]}),[]);
  assert.deepEqual(explorerRows(true,{status:'0',message:'No transactions found',result:''}),[]);
  for(const payload of [{status:'0',message:'NOTOK',result:'Invalid API Key'},{status:'0',message:'NOTOK',result:'Rate limit exceeded'},{}])assert.throws(()=>explorerRows(true,payload),/Explorer unavailable/);
  assert.throws(()=>explorerRows(false,{result:[]}),/Explorer unavailable/);
});
test('Farcaster verifies feed author and normalizes ISO/seconds/milliseconds without inventing unknown dates', async () => {
  const {farcasterPosts}=await import('../activityProviderPolicy.ts');
  const cast={author:{fid:42},hash:`0x${'a'.repeat(40)}`,text:'New update',timestamp:'2026-12-14T11:00:00Z'};
  const data=farcasterPosts([cast,{...cast,timestamp:now},{...cast,timestamp:now/1000},{...cast,author:{fid:999}},{...cast,hash:'invalid'},{...cast,timestamp:undefined}],42,'samy');
  assert.equal(data.length,4);assert.equal(data[0].date,'2026-12-14T11:00:00.000Z');assert.equal(data[1].date,data[2].date);assert.equal(data[3].date,undefined);
  assert.equal(recentItems(data,item=>item.date,now).length,3); assert.throws(()=>farcasterPosts({},42,'samy'));
});

test('Alchemy fallback requests both directions, validates dated transfers and deduplicates feed results', async()=>{
  const {alchemyTransfers}=await import('../activityAlchemy.ts');
  const address=`0x${'1'.repeat(40)}`,other=`0x${'2'.repeat(40)}`,hash=`0x${'a'.repeat(64)}`;
  const chain={key:'base',name:'Base',nativeSymbol:'ETH',accentColor:'#0052ff',explorerTxUrl:'https://basescan.org/tx/'};
  let requests=0;
  const request:typeof fetch=async(input,init)=>{
    requests++;assert.match(String(input),/^https:\/\/base-mainnet.g.alchemy.com/);assert.equal(init?.redirect,'error');
    const body=JSON.parse(String(init?.body));assert.equal(body.method,'alchemy_getAssetTransfers');assert.equal(body.params[0].order,'desc');assert.equal(body.params[0].maxCount,'0x14');assert.ok(body.params[0].fromAddress||body.params[0].toAddress);
    const tx={hash,uniqueId:'id',from:address,to:other,value:2,asset:'USDC',category:'erc20',metadata:{blockTimestamp:new Date(now-1000).toISOString()}};
    return jsonResponse({result:{transfers:[tx,{...tx,uniqueId:'bad',metadata:{}},{...tx,uniqueId:'nan',value:null},{...tx,uniqueId:'unrelated',from:other}]}});
  };
  const rows=await alchemyTransfers(address,chain,'test-key',5,request);assert.equal(requests,2);assert.equal(rows.length,1);assert.equal(rows[0].direction,'out');assert.equal(rows[0].timestamp,(now-1000)/1000);
  for(const response of [new Response('',{status:403}),jsonResponse({error:{message:'unavailable'}}),jsonResponse({result:{}})])await assert.rejects(alchemyTransfers(address,chain,'test-key',5,async()=>response.clone()),/Transfer feed unavailable/);
});

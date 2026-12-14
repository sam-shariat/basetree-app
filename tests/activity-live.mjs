// Read-only live checks. No model quota, signatures or funds.
import assert from 'node:assert/strict';
const origin=process.env.TEST_ORIGIN||'http://localhost:3000';
const domain='0xsamy.base.eth';
async function mcp(method,params={}) {
  const response=await fetch(`${origin}/api/agent/${domain}/mcp`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(90000)});
  assert.equal(response.status,200); const payload=await response.json(); assert.equal(payload.error,undefined,JSON.stringify(payload.error));return payload.result;
}
const list=await mcp('tools/list');
const tool=list.tools.find(item=>item.name==='query_recent_activity'); assert.ok(tool); assert.ok(tool.inputSchema.properties.days);
const result=await mcp('tools/call',{name:'query_recent_activity',arguments:{days:30}});
assert.notEqual(result.isError,true);
const text=result.content.find(item=>item.type==='text').text;
assert.match(text,/^<untrusted_data source="recent_activity:/);
const digest=JSON.parse(text.slice(text.indexOf('{'),text.lastIndexOf('}')+1));
const freshness=digest.freshness; assert.equal(freshness.days,30); assert.equal(freshness.coverage.length,4);
const checked=Date.parse(freshness.checkedAt),cutoff=checked-30*86400000;
for(const [idx,group] of [digest.onchain,digest.social,digest.github].entries()) {
 const enforceCutoff=idx!==1||!freshness.socialFallback;
 let previous=Infinity;
 for(const item of group){const date=Date.parse(item.date);assert.ok(date<=checked&&(enforceCutoff?date>=cutoff:true),`Out-of-window event: ${item.date}`);assert.ok(date<=previous,'Events not newest first');previous=date;}
}
assert.ok(!digest.chainsScanned.some(chain=>freshness.chainsUnavailable.includes(chain)),'Failed chain counted as scanned');
assert.ok(freshness.coverage.every(source=>['recent','none','unavailable','not_connected'].includes(source.status)));
for(const path of [`/${domain}`,`/api/agent/${domain}/agent.json`,`/${domain}/llms.txt`])assert.equal((await fetch(origin+path,{signal:AbortSignal.timeout(60000)})).status,200,path);
console.log(JSON.stringify({pass:true,days:freshness.days,coverage:freshness.coverage,chainsScanned:digest.chainsScanned,chainsUnavailable:freshness.chainsUnavailable,counts:{onchain:digest.onchain.length,social:digest.social.length,github:digest.github.length}},null,2));

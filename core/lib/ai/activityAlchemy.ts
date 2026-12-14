import { activityTime } from './activityPolicy.ts';
import type { TxCardItem } from './tools/types.ts';
interface Chain { key: string; name: string; nativeSymbol: string; accentColor: string; explorerTxUrl: string }
const hosts: Record<string,string> = {base:'base-mainnet',ethereum:'eth-mainnet',arbitrum:'arb-mainnet',optimism:'opt-mainnet',polygon:'polygon-mainnet'};
/** Two bounded read-only requests. This feed covers value transfers, not every contract call. */
export async function alchemyTransfers(address: string, chain: Chain, key: string, limit: number, request: typeof fetch): Promise<TxCardItem[]> {
  const host=hosts[chain.key];
  if (!host || !key || !/^0x[0-9a-f]{40}$/i.test(address)) throw new Error('Transfer feed unavailable.');
  const read=async(direction:'fromAddress'|'toAddress')=>{
    const response=await request(`https://${host}.g.alchemy.com/v2/${encodeURIComponent(key)}`,{
      method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(6000),
      body:JSON.stringify({jsonrpc:'2.0',id:1,method:'alchemy_getAssetTransfers',params:[{[direction]:address,fromBlock:'0x0',toBlock:'latest',category:['external','erc20'],excludeZeroValue:true,withMetadata:true,order:'desc',maxCount:'0x14'}]}),
    });
    if(!response.ok)throw new Error('Transfer feed unavailable.');
    const data=await response.json();
    if(data.error || !Array.isArray(data.result?.transfers))throw new Error('Transfer feed unavailable.');
    return data.result.transfers;
  };
  const [outgoing,incoming]=await Promise.all([read('fromAddress'),read('toAddress')]);
  const lower=address.toLowerCase(),seen=new Set<string>();
  const items: TxCardItem[]=[];
  for(const tx of [...outgoing,...incoming]) {
    const timestamp=activityTime(tx.metadata?.blockTimestamp)/1000;
    if(!/^0x[0-9a-f]{64}$/i.test(tx.hash) || !Number.isFinite(timestamp) || typeof tx.value!=='number' || !Number.isFinite(tx.value) || tx.value<=0 || !['external','erc20'].includes(tx.category))continue;
    const from=String(tx.from||'').toLowerCase(),to=String(tx.to||'').toLowerCase();
    if(from!==lower&&to!==lower)continue;
    const id=tx.uniqueId||`${tx.hash}:${tx.rawContract?.address}:${tx.value}`; if(seen.has(id))continue;seen.add(id);
    const direction=from===lower ? to===lower ? 'self' : 'out' : 'in';
    items.push({hash:tx.hash,timestamp,direction,value:tx.value>=1?tx.value.toFixed(2):tx.value.toPrecision(3),asset:String(tx.asset||chain.nativeSymbol).slice(0,20),counterparty:direction==='out'?tx.to:tx.from,method:tx.category==='erc20'?'Token transfer':'Transfer',chainName:chain.name,chainColor:chain.accentColor,explorerUrl:`${chain.explorerTxUrl}${tx.hash}`});
  }
  return items.sort((a,b)=>b.timestamp-a.timestamp).slice(0,limit);
}

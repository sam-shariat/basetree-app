// Development only. Real chat/card components with deterministic SSE; no model or wallet writes.
import { useEffect, useState } from 'react';
import { Box, Text } from '@chakra-ui/react';
import AiAssistant from 'components/Profile/AiAssistant';
import { DEFAULT_AI_CONFIG } from 'core/lib/ai/config';
import type { ToolCardPayload } from 'core/lib/ai/tools/types';
const card: ToolCardPayload = {
  kind: 'activity', domain: '0xsamy.base.eth', xHandle: 'samy', githubHandle: 'samy', chainsScanned: ['Base'], onchain: [],
  social: [{platform:'x',author:'@samy',text:'Working on a simpler BaseTree Studio. Drag, edit and publish your page from one place.',date:'2026-12-14T09:00:00Z',url:'https://x.com/samy/status/2000000000000000000'}],
  github: [{type:'Push',repo:'samy/basetree',summary:'Improved the Studio builder and agent tools',date:'2026-12-14T10:00:00Z',url:'https://github.com/samy/basetree'}],
  freshness: { days:30,checkedAt:'2026-12-14T12:00:00Z',address:'0x1111111111111111111111111111111111111111',chainsUnavailable:['Ethereum','Optimism'],coverage:[{source:'On-chain',status:'none'},{source:'X',status:'recent'},{source:'Farcaster',status:'unavailable'},{source:'GitHub',status:'recent'}] },
};
export default function ActivityChatHarness() {
  const [result,setResult]=useState('Checking conversation…');
  useEffect(()=>{
    const originalFetch=window.fetch, originalError=console.error;
    let cancelled=false, errorCount=0;
    console.error=(...args)=>{errorCount++;originalError(...args);};
    window.fetch=async (input,init)=>String(input)==='/api/ai/chat' ? new Response([{type:'card',card},{type:'token',text:'Here are the verified public updates from the past 30 days.'},{type:'done'}].map(event=>`data: ${JSON.stringify(event)}\n\n`).join(''),{headers:{'Content-Type':'text/event-stream'}}) : originalFetch(input,init);
    const wait=(ms=350)=>new Promise(resolve=>setTimeout(resolve,ms));
    const assert=(condition: unknown,message:string)=>{if(!condition)throw new Error(message);};
    const click=(text:string)=>{const target=[...document.querySelectorAll('button')].find(el=>el.textContent?.trim()===text);assert(target,`Missing ${text}`);target!.click();};
    const run=async()=>{
      await wait(1000); if(cancelled)return; click('What has Samy been doing?'); await wait(1500);
      const dialog=document.querySelector<HTMLElement>('[role="dialog"]'); assert(dialog,'Conversation did not open');
      const bounds=dialog!.getBoundingClientRect();
      assert(bounds.width<=window.innerWidth,'Conversation overflows');
      if(window.innerWidth>=1024)assert(bounds.width>=900,'Desktop conversation remains narrow');
      assert(bounds.bottom<=window.innerHeight+1,'Conversation extends below viewport');
      assert(dialog!.textContent?.includes('14 Dec 26'),'Friendly date missing');
      click('On-Chain (0)');await wait();assert(dialog!.textContent?.includes('No verified recent transactions'),'Empty tab cannot be selected');
      click('GitHub (1)');await wait();assert(dialog!.textContent?.includes('samy/basetree'),'GitHub tab failed');
      click('Social (1)');await wait();assert(dialog!.textContent?.includes('Farcaster: unavailable'),'Provider state missing');
      const menu=document.querySelector<HTMLButtonElement>('[aria-label="Agent details"]');assert(menu,'Missing details menu');menu!.click();await wait();
      assert(!!document.querySelector('a[href$="/agent.json"]'),'Missing agent.json');assert(!!document.querySelector('a[href$="/llms.txt"]'),'Missing llms.txt');
      menu!.click(); await wait();
      assert(!!document.querySelector('[role="dialog"]'),'Details menu closed the conversation');
      const overflow=document.documentElement.scrollWidth>document.documentElement.clientWidth;
      assert(!overflow,'Horizontal overflow');assert(window.scrollY===0,'Chat scrolled the page');assert(errorCount===0,`${errorCount} console errors`);
      const result='PASS: wider conversation, mobile fit, tabs/empty states, friendly dates, provider coverage, accessible agent links, no overflow/errors/scroll jumps (mock SSE)';
      if(!cancelled)setResult(result);
      await originalFetch('/api/__studio_qa_report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({view:'activity',width:document.documentElement.clientWidth,pass:true,result,errorCount,overflow})});
    };
    void run().catch(async error=>{if(!cancelled)setResult(`FAIL: ${error.message}`);await originalFetch('/api/__studio_qa_report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({view:'activity',width:document.documentElement.clientWidth,pass:false,result:error.message,errorCount,overflow:false})});});
    return()=>{cancelled=true;window.fetch=originalFetch;console.error=originalError;};
  },[]);
  return <Box p={6} bg="var(--bt-bg)"><Text mb={4}>{result}</Text><Box maxW="600px" mx="auto"><AiAssistant isStatic json={{name:'0xsamy.base.eth',title:'Samy',styles:{}}} overrideAiConfig={{...DEFAULT_AI_CONFIG,enabled:true}} starterPromptsOverride={['What has Samy been doing?']} /></Box></Box>;
}

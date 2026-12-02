(()=>{
'use strict';
const $=id=>document.getElementById(id);
const section=$('marketView'),nav=$('marketNav'),tabs=[$('marketOverview'),$('marketMacro'),$('marketStocks')],panels=[$('marketPanelOverview'),$('marketPanelMacro'),$('marketPanelStocks')];
const hashes=['#market-overview','#market-macro','#market-stocks'];
const briefs={
 '261130170108017ih':['코스피의 매수 사이드카와 추세 전환 신호, CDS 프리미엄 하락을 함께 다룬 저녁 시황입니다.',['국내 증시: 코스피 매수 사이드카와 Follow-Through Day','신용시장: CDS 프리미엄 하락','정책: EU의 양자내성암호 의무화 추진']],
 '261128130301094jk':['금 가격까지 밀렸던 유동성 환경에 개선 조짐이 나타났다는 관점으로 짚은 모닝효입니다.',['시장 유동성의 변화와 금 가격 흐름','새 시황 대시보드를 활용해 효친클럽에 주요 사실을 공유할 계획']],
 '261127170513931lq':['증안펀드 증액 기대가 나온 날 코스닥에서 매수 사이드카가 발동했고, 기업 이슈로 에이피알의 지분 인수를 짚었습니다.',['코스닥: 증안펀드 증액 기대와 매수 사이드카','기업: 에이피알의 브랜드501 지분 87.3% 취득']],
 '261126081039977tl':['PCE 발표 이후 1월 금리 동결 가능성과 증시 반등을 함께 점검했습니다.',['미국 물가: PCE 발표 이후 1월 금리 동결 가능성','증시: 반등을 이어가기 위한 조건']],
 '261125170549084ln':['엔비디아의 신용위험 지표와 한국 관련 ETF 수급, 강세 업종을 함께 살폈습니다.',['신용시장: 엔비디아 CDS 프리미엄','ETF 수급: EWY·DARM','업종: 화장품·보안 섹터 강세']],
 '261114104950622ab':['연준이 살피는 AI 관련 위험과 당시 시장에서 나온 ‘젠슨 풋’ 논의를 짚었습니다.',['연준의 AI 리스크 관련 시각','AI 주가 하방을 둘러싼 ‘젠슨 풋’ 논의']],
 '261127080937206ya':['미국 추수감사절 휴장 가운데 중국 규제, GPU 중고 매물, AI 관련주 약세를 살폈습니다.',['미국 시장: 추수감사절 휴장','공급망: 중국 규제와 GPU 중고 매물','AI 주식: 급락의 배경과 해결 가능성에 대한 관점']],
 '261126170045615eo':['화웨이의 HBM 연구 발표 예고와 앤트로픽의 서버 변경을 다뤘습니다.',['화웨이: 이듬해 2월 HBM 논문 발표 예고','앤트로픽: 서버 변경 후 요청당 CPU 사용량 70% 감소를 소개']],
 '261124171022683my':['코스피의 5,000포인트 회복을 중심으로 장을 정리했습니다.',['국내 증시: 코스피 5,000포인트 회복','AI 시장: 글에서 짚은 엔비디아 관련 이슈']],
};
function getBrief(d){
 if(briefs[d.id])return {summary:briefs[d.id][0],points:briefs[d.id][1],basis:d.id==='261128130301094jk'?'공개 제목·소개 기준':'공개 제목 기준'};
 if(d.summaryMethod==='public-summary'&&d.summary)return {summary:d.summary,points:d.keyPoints??[],basis:d.summaryBasis||'네프콘 공개 소개 기준'};
 if(d.summaryMethod==='extractive'&&d.summary)return {summary:d.summary,points:d.keyPoints??[],basis:'본문 발췌'};
 if(d.summaryMethod!=='source-required')return null;
 const parts=String(d.title).replace(/^\[[^\]]*\]\s*/u,'').split(/\s*[｜|]\s*/u).map(s=>s.trim()).filter(s=>s.length>8);
 if(parts.length<2)return null;
 return {summary:parts[0],points:parts.slice(1,4),basis:'공개 제목 기준'};
}
const topics=[
 {'261130170108017ih':'신용·위험 선호','261128130301094jk':'유동성·금','261126081039977tl':'물가·연준','261127170513931lq':'정책·수급','261125170549084ln':'신용·수급','261114104950622ab':'연준·AI'},
 {'261130170108017ih':'국내 증시','261127170513931lq':'코스닥·기업','261127080937206ya':'AI 주식','261126170045615eo':'AI·반도체','261125170549084ln':'ETF·업종','261124171022683my':'국내 증시'}
];
const relevant=[
 /금리|연준|FOMC|물가|유동성|채권|환율|달러|엔화|유가|고용|CDS|PCE|CPI|증안펀드|골드|금 가격/i,
 /코스피|코스닥|나스닥|반도체|엔비디아|삼성전자|실적|주가|수급|섹터|종목|지분|HBM|GPU|ETF|상장/i
];
if(!location.hash)history.replaceState(history.state,'',hashes[0]);
const state=()=>hashes.indexOf(location.hash);
function renderView(moveFocus=false,scroll=false){
 const active=state();section.hidden=active<0;$('archiveView').hidden=active>=0;
 if(active===0)window.dispatchEvent(new Event('morningoverviewopen'));
 if(active>=0)nav.setAttribute('aria-current','page');else nav.removeAttribute('aria-current');
 tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===(active<0?0:active)));tab.tabIndex=i===(active<0?0:active)?0:-1;panels[i].hidden=i!==(active<0?0:active)});
 if(active>=0&&scroll&&section.getBoundingClientRect().top<0)section.scrollIntoView({block:'start',behavior:'instant'});
 if(active>=0&&moveFocus)$('marketHeading').focus({preventScroll:true});
}
function go(i,focus=false,scroll=false){if(location.hash!==hashes[i])history.pushState(null,'',hashes[i]);renderView(focus,scroll)}
nav.addEventListener('click',e=>{if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();go(0,true,true)});
tabs.forEach((tab,i)=>tab.addEventListener('click',()=>go(i)));
$('marketTabs').addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();const active=Math.max(state(),0),i=e.key==='Home'?0:e.key==='End'?tabs.length-1:(active+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
 go(i);tabs[i].focus();
});
$('themes').addEventListener('click',e=>{if(state()<0||!e.target.closest('[data-theme]'))return;history.pushState(null,'','#archive');renderView();$('heading').scrollIntoView({block:'start',behavior:'instant'})});
window.addEventListener('hashchange',()=>renderView());
window.addEventListener('popstate',()=>renderView());
renderView();
function text(tag,content){const el=document.createElement(tag);el.textContent=content;return el}
function row(d,label){
 const box=text('article','');box.className='market-story';
 const top=text('header',''),time=text('time',d.date.replaceAll('-','.'));time.dateTime=d.date;top.append(text('span',label),time);
 const title=d.title.replace(/^\[[^\]]*\]\s*/u,'');
 box.append(top,text('h3',title));
 const tags=text('div','');tags.className='market-tags';for(const theme of d.themes.filter(t=>t!=='기타').slice(0,6))tags.append(text('span',theme));if(tags.childElementCount)box.append(tags);
 const brief=getBrief(d);
 if(brief){
  const head=text('h4','짧은 요약');const basis=text('span',brief.basis);basis.className='market-basis';head.append(basis);
  box.append(head,text('p',brief.summary));
  if(brief.points.length){const list=text('ul','');brief.points.forEach(point=>list.append(text('li',point)));box.append(text('h4','핵심 내용'),list);}
 }else{box.append(text('p','공개된 별도 요약은 없습니다. 자세한 내용은 원문에서 확인하세요.'));}
 const link=text('a','네프콘에서 전문 보기');link.href=d.url;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label',title+' 네프콘에서 전문 보기');
 box.append(link);return box;
}
function renderMorningOverview(d){
 const article=$('morningBriefDynamic');
 if(!article)return;
 const mb=d.morningBrief;
 if(!mb)return;
 const frag=document.createDocumentFragment();
 const h3=text('h3','오늘의 핵심 메시지');h3.id='morningDailyTitle';frag.append(h3);
 const hl=document.createElement('p');hl.className='morning-brief-headline';
 const strong=document.createElement('strong');strong.textContent=mb.headline;hl.append(strong);frag.append(hl);
 if(mb.lead){const lead=text('p',mb.lead);lead.className='morning-brief-lead';frag.append(lead);}
 if(mb.points&&mb.points.length){
  const ul=document.createElement('ul');ul.className='morning-brief-points';
  mb.points.forEach(p=>{
   const li=document.createElement('li');
   li.append(text('h4',p.title),text('p',p.body));
   ul.append(li);
  });
  frag.append(ul);
 }
 const src=document.createElement('p');src.className='morning-brief-source';
 const kindLabel=d.kind.includes('나잇효')?'나잇효':'모닝효';
 src.innerHTML=`네프콘 ${d.date.replaceAll('-','.')} ${kindLabel} 공개 소개를 바탕으로 라운지에서 정리했습니다. 전문은 원문에서 확인하세요. <a href="${d.url}" target="_blank" rel="noopener noreferrer">네프콘에서 ${kindLabel} 보기</a>`;
 frag.append(src);
 article.setAttribute('aria-labelledby','morningDailyTitle');
 article.replaceChildren(frag);
 // 헤더 날짜·종류도 업데이트
 const heading=document.querySelector('.morning-overview-heading h2');
 const timeEl=document.querySelector('.morning-overview-heading time');
 if(heading)heading.textContent=kindLabel+' 시황';
 if(timeEl){timeEl.textContent=d.date.replaceAll('-','.')+' 발행';timeEl.dateTime=d.date;}
}
window.loungeMarket={getBrief,setArticles(input){
 const rows=input.filter(d=>/^https:\/\/contents\.premium\.naver\.com\/hsacademy\/hsacademy1\/contents\/[a-z0-9]+$/i.test(d.url)&&/^(모닝효|나잇효)/.test(d.kind));
 // Overview 패널: 최신 morningBrief 렌더링
 const latestWithBrief=rows.find(d=>d.morningBrief&&d.morningBrief.headline);
 if(latestWithBrief)renderMorningOverview(latestWithBrief);
 for(const [i,name] of ['Macro','Stocks'].entries()){
  const target=$('marketRows'+name);
  const chosen=rows.filter(d=>Object.hasOwn(topics[i],d.id)||relevant[i].test(d.title)).slice(0,6);
  $('marketDate'+name).textContent=chosen[0]?'최신 브리핑 '+chosen[0].date.replaceAll('-','.'):'';
  target.replaceChildren(...chosen.map(d=>row(d,topics[i][d.id]??d.kind.split(' ')[0])));
  if(!chosen.length)target.append(text('p','아직 표시할 브리핑이 없습니다.'));
 }
}};
})();

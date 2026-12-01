
(async()=>{
"use strict";
const toolkit=window.LoungeMarket;
let sharedInventory;
const readInventory=()=>sharedInventory||(sharedInventory=fetch("data/morning-inventory.json?v=20261201h").then(r=>{if(!r.ok)throw Error();return r.json();}));
async function renderInventory(root,isOverview=false){
if(!root||root.dataset.rendered)return;root.dataset.rendered="true";
const uid=id=>isOverview?"overview-"+id:id;
const h=(tag,value="",className="")=>{const e=document.createElement(tag);e.textContent=value;if(className)e.className=className;return e;};
const label=(value,url)=>{const a=h("a",value,"terminal-src-link");a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;};
const heading=(title,desc,id)=>{const s=h("section","","morning-block");s.id=uid(id);const t=h("h3",title);t.id=s.id+"Heading";s.setAttribute("aria-labelledby",t.id);s.append(t,h("p",desc,"morning-explain"));return s;};
const nf=(n,d=2)=>n.toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});
const signed=(n,d,s)=>(n>0?"+":n<0?"−":"")+nf(Math.abs(n),d)+s;
const calendars={"1M":1,"3M":3,"6M":6,"1Y":12,"3Y":36,"5Y":60,"10Y":120};
const ms=d=>Date.parse(d+"T00:00:00Z");
function fromDate(end,months){
 const x=new Date(ms(end)),day=x.getUTCDate();
 x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()-months);
 x.setUTCDate(Math.min(day,new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate()));
 return x.toISOString().slice(0,10);
}
function visual(container,points,begin,end,name,unit,detail,{gap=8,sparse=false,average=[],windowSize=0,allowBars=true}={}){
 container.replaceChildren();const W=180,H=52;
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
 svg.setAttribute("class","terminal-spark morning-clean-spark");svg.setAttribute("viewBox","0 0 "+W+" "+H);svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("role","img");
 const dateEnd=ms(end),dateBegin=ms(begin);
 const data=(points||[]).filter(([d,v])=>d>=begin&&d<=end&&Number.isFinite(v));
 function mark(tag,attrs,parent=svg){const mark=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))mark.setAttribute(k,v);parent.append(mark);return mark;}
 const x=d=>8+164*(ms(d)-dateBegin)/(dateEnd-dateBegin||1);
 if(data.length){
  const bars=allowBars&&windowSize>0&&!sparse,values=[...data,...average].map(r=>r[1]),max=Math.max(...values,...(bars?[0]:[])),min=Math.min(...values,...(bars?[0]:[])),y=n=>max===min?26:44-36*(n-min)/(max-min);
  const direction=data.at(-1)[1]-data[0][1],color=direction>0?"#a42b3a":direction<0?"#195fc2":"#4e6781";
  const segments=[];for(const [d,v] of data){const p=segments.at(-1);if(!p||sparse||ms(d)-ms(p.at(-1)[0])>gap*86400000)segments.push([[d,v]]);else p.push([d,v]);}
  mark("line",{x1:8,x2:172,y1:26,y2:26,stroke:"#dce4e9","stroke-dasharray":"3 4"});
  if(bars)toolkit.observationBars(data,x,y,mark,164);
  else for(const segment of segments){if(segment.length<2&&sparse){const [d,v]=segment[0];mark("line",{x1:x(d),x2:x(d)+.001,y1:y(v),y2:y(v),stroke:color,"stroke-width":3,"stroke-linecap":"round","vector-effect":"non-scaling-stroke"});}
   if(segment.length>1)mark("polyline",{points:segment.map(([d,v])=>x(d)+","+y(v)).join(" "),fill:"none",stroke:color,"stroke-width":"1.6","stroke-linecap":"round","stroke-linejoin":"round","vector-effect":"non-scaling-stroke"});
  }
  if(average.length>1)mark("polyline",{"class":"chart-ma-curve",points:average.map(([ad,av])=>x(ad)+","+y(av)).join(" "),fill:"none",stroke:"#b05a24","stroke-width":1.65,"stroke-linecap":"round","stroke-linejoin":"round","vector-effect":"non-scaling-stroke"});
  const [d,v]=data.at(-1);mark("ellipse",{cx:x(d),cy:y(v),rx:2.1,ry:1.5,fill:"none",stroke:color,"stroke-width":1.15,"vector-effect":"non-scaling-stroke",class:"terminal-flow-pulse","aria-hidden":"true"});mark("line",{x1:x(d),x2:x(d)+.001,y1:y(v),y2:y(v),stroke:color,"stroke-width":4,"stroke-linecap":"round","vector-effect":"non-scaling-stroke"});
 }
 svg.setAttribute("aria-label",name+" · "+begin+"부터 "+end+" · "+data.length+"개 관측치"+(data.length?" · 마지막 "+data.at(-1)[1]+" "+unit:""));
 const axis=h("div","","terminal-chart-range");axis.append(h("span",begin),h("span",end));
 container.append(svg,axis,h("p",detail,"morning-chart-status"));
 if(windowSize)container.append(h("p",average.length>1?(allowBars?"관측값 막대":"관측값 꺾은선")+" · 주황색 선: "+windowSize+"개 이동평균":"선택한 기간에 이동평균선을 그릴 자료가 부족합니다.","chart-ma-legend"));
 if(!data.length)container.classList.add("morning-history-empty");else container.classList.remove("morning-history-empty");
}
function visualChanges(container,rows,begin,end,card,interval){
 const data=[];
 for(let i=1;i<rows.length;i++){
  const [d,v]=rows[i],p=rows[i-1];
  if(d<begin||d>end||ms(d)-ms(p[0])>({1:9,7:15,30:50}[interval]??9)*86400000)continue;
  const value=card.id==="vix"?v-p[1]:card.yield?(v-p[1])*100:p[1]>0?(v/p[1]-1)*100:NaN;
  if(Number.isFinite(value))data.push([d,value]);
 }
 if(!data.length){container.replaceChildren(h("p","이 기간에는 등락을 계산할 연속 관측치가 부족합니다.","morning-chart-status"));return;}
 const unit=card.id==="vix"?"pt":card.yield?"bp":"%",digits=card.yield?1:2,W=180,H=72,mid=36;
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 "+W+" "+H);svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("class","terminal-spark morning-history-bars");svg.setAttribute("role","img");
 const last=data.at(-1),fmt=v=>signed(v,digits,unit),x=d=>6+168*(ms(d)-ms(begin))/(ms(end)-ms(begin)||1);
 const scale=Math.max(.001,...data.map(([,v])=>Math.abs(v))),width=Math.min(12,Math.max(.16,168/data.length*.7));
 const mark=(tag,attrs,parent=svg)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;};
 svg.setAttribute("aria-label",card.name+" 날짜별 등락 막대 · "+data.length+"개 · "+last[0]+" "+fmt(last[1]));
 mark("line",{x1:4,x2:176,y1:mid,y2:mid,stroke:"#a8baca","vector-effect":"non-scaling-stroke"});
 for(const [d,v] of data){
  const height=Math.max(.45,Math.abs(v/scale)*29);
  const bar=mark("rect",{x:x(d)-width/2,y:v>=0?mid-height:mid,width,height,fill:v>0?"#a42b3a":v<0?"#195fc2":"#698298",class:"morning-history-bar"});
  mark("title",{},bar).textContent=d+" · "+fmt(v);
 }
 const axis=h("div","","terminal-chart-range");axis.append(h("span",data[0][0]),h("span",last[0]));
 const detail=({1:"전 관측일",7:"전 주간 관측치",30:"전 월간 관측치"}[interval]??"전 관측치")+" 대비 · 마지막 "+fmt(last[1])+" · "+data.length+"개";
 container.replaceChildren(svg,axis,h("p",detail,"morning-chart-status"));
}
function titleWithChart(tag,name,id){
 const title=h(tag,"","morning-inline-title"),copy=h("span",name);
 title.append(copy,toolkit.actions(id,name,"Macro"));return title;
}
function cardHeading(card,kicker,name,id,value,period,maUI){
 const head=h("div","","morning-chart-card-head"),identity=h("div","","morning-chart-card-identity");
 const number=h("strong",value,"morning-number");
 identity.append(h("span",kicker,"morning-meta"),titleWithChart("h4",name,id),number);
 if(period)identity.append(h("p",period,"morning-meta"));
 head.append(identity,maUI.node);card.append(head,maUI.status);return number;
}
function table(headers){
 const box=h("div","","morning-scroll"),t=h("table","","terminal-table morning-table"),th=h("thead"),tr=h("tr"),tbody=h("tbody");
 for(const item of headers){const cell=h("th",item);cell.scope="col";tr.append(cell);}
 th.append(tr);t.append(th,tbody);box.append(t);return [box,tbody];
}
function dates(d){return new Date("2026-"+d.replace("/","-")+"T00:00:00Z");}
function periodDiff(row,prior,next){
 if(!prior||!next||!Number.isFinite(prior[1])||!Number.isFinite(next[1]))return "—";
 if(row[2]==="금리")return signed((next[1]-prior[1])*100,1,"bp");
 if(row[0]==="vix")return signed(next[1]-prior[1],2,"pt");
 return prior[1]===0?"—":signed((next[1]/prior[1]-1)*100,2,"%");
}
function oneWeek(row){
 const series=row[6],curr=series?.at(-1);
 if(!curr)return "—";
 const target=dates(curr[0]).getTime()-7*86400000;
 if(dates(series[0][0]).getTime()>target)return "—";
 const base=series.filter(([d])=>dates(d).getTime()<=target).at(-1);
 return periodDiff(row,base,curr);
}
function assetValue(row,snapshot){
 const amount=snapshot?.val??row[6]?.at(-1)?.[1];
 if(amount===undefined)return "—";
 const d=row[0].startsWith("kr")||row[0]==="copper"?3:row[0]==="eurusd"||row[0]==="usdcny"?4:2;
 return nf(amount,d)+" "+row[4];
}
function rowDate(row,snapshot){return snapshot?.date??row[6]?.at(-1)?.[0]??null;}
function filterBar(groups,callback){
 const control=h("div","","terminal-picker morning-picker");
 for(const item of ["전체",...groups]){
  const b=h("button",item);b.type="button";b.setAttribute("aria-pressed",String(item==="전체"));
  b.onclick=()=>{for(const a of control.children)a.setAttribute("aria-pressed",String(a===b));callback(item);};
  control.append(b);
 }
 return control;
}
try{
 const data=await readInventory();
 const assets=heading("주요 자산, 기간별 움직임","환율·금리·원자재·가상자산·VIX의 기준일을 구분합니다. MTD는 직전 월말, YTD는 전년 말 대비입니다. 모닝효 저장값과 차트의 최근 시세는 관측 시각이 다를 수 있습니다.","morningPerformance");
 const charts=heading("자산별 차트","같은 방식으로 비교할 수 있도록 가격 이력과 기간별 등락을 분리했습니다. 기간을 선택하면 카드 차트에 바로 반영됩니다. 이평선은 한 카드씩 설정하며, 일간·주간·월간 관측 간격을 따릅니다.","morningCharts");
 const [assetTable,assetRows]=table(["자산 / 기준일","현재 값","1D","1W","MTD","3M","YTD","기간별 등락"]);
 const chartGrid=h("div","","morning-grid");
 const groupList=[...new Set(data.assets.map(r=>r[2]))];
 let activeGroup="전체",display="candles",assetSettings=toolkit.getChartOptions("asset"),historyData=null,altData=null,vixData=null,ohlcData=null,pending=4;
 const chartCards=[],assetMA=new Map(),econMA=new Map();
 let expanded=!isOverview;const toggleCharts=h("button","","market-tool overview-expand"),download=h("button","↓ CSV 저장","market-tool");toggleCharts.type=download.type="button";
 function syncChartLimit(){const count=chartGrid.children.length;chartGrid.classList.toggle("overview-chart-grid-compact",!expanded||count<=4);for(const [i,c] of [...chartGrid.children].entries())c.hidden=!expanded&&i>=4;toggleCharts.hidden=count<=4;toggleCharts.setAttribute("aria-expanded",String(expanded));toggleCharts.textContent=expanded?"차트 접기":"전체 "+count+"개 차트 펼치기";}
 toggleCharts.onclick=()=>{expanded=!expanded;syncChartLimit();};
 download.onclick=()=>{const csvCell=s=>String.fromCharCode(34)+String(s).replaceAll(String.fromCharCode(34),String.fromCharCode(34).repeat(2))+String.fromCharCode(34);
 const csv=[["자산","기준일","현재 값","1D","1W","MTD","3M","YTD"],...data.assets.map(r=>{
 const id=r[0],snap=data.snapshots?.[id],study=data.supplement?.[id],last=r[6]?.at(-1),base=study?.base??data.periodBases?.[id];
 const move=snap?.move??[periodDiff(r,r[6]?.at(-2),last),study?periodDiff(r,study.week,last):oneWeek(r),...[0,1,2].map(k=>periodDiff(r,[null,base?.[k]],last))];
 return [r[1],rowDate(r,snap)||"",assetValue(r,snap),...move];})].map(row=>row.map(csvCell).join(",")).join("\r\n");
 const url=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));const a=h("a");a.href=url;a.download="morning-hyo-assets-20261130.csv";root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 function drawAssets(group){
  activeGroup=group;assetRows.replaceChildren();chartGrid.replaceChildren();chartCards.length=0;
  for(const item of data.assets){
   const [id,name,sector,ticker,unit,url,series,site,sourceUrl]=item;
   const snapshot=data.snapshots?.[id],compare=data.supplement?.[id];
   if(group!=="전체"&&group!==sector)continue;
   const tr=h("tr"),th=h("th"),jumper=h("a",name,"morning-anchor");th.scope="row";
   jumper.href="#"+uid("morningAsset-"+id);
   jumper.onclick=e=>{e.preventDefault();const card=document.getElementById(uid("morningAsset-"+id));if(card?.hidden){expanded=true;syncChartLimit();}card?.focus({preventScroll:true});card?.scrollIntoView({block:"start"});};
   const line=h("div","","morning-inline-title");line.append(jumper,toolkit.actions(id,name,"Macro"));th.append(line,h("small",ticker+(rowDate(item,snapshot)?" · "+rowDate(item,snapshot):""),"morning-meta"));
   if(snapshot)th.append(h("small","모닝효 저장값","morning-meta"));
   const tail=series?.at(-1),bases=compare?.base??data.periodBases?.[id];
   const move=snapshot?.move??[periodDiff(item,series?.at(-2),tail),compare?periodDiff(item,compare.week,tail):oneWeek(item),...[0,1,2].map(k=>periodDiff(item,[null,bases?.[k]],tail))];
   tr.append(th,h("td",assetValue(item,snapshot),"terminal-value"),...move.map(x=>{const n=Number.parseFloat(x.replace("−","-").replaceAll(",",""));return h("td",x,"morning-move "+(n>0?"morning-move-positive":n<0?"morning-move-negative":"morning-move-neutral"));}));
   const mini=h("td");mini.append(toolkit.periodBars(move,name));tr.append(mini);assetRows.append(tr);
   const card=h("article","","morning-asset-card");card.id=uid("morningAsset-"+id);card.tabIndex=-1;
   const canvas=h("div","","morning-card-plot"),footer=h("div","","morning-card-links");
   const maUI=toolkit.maButtons(name,{selected:assetMA.get(id)||0,externalStatus:true,onChange:k=>{assetMA.set(id,k);refreshAssetCards();}});
   const headline=assetValue(item,snapshot),number=cardHeading(card,sector+" · "+ticker,name,id,headline,null,maUI);
   card.append(canvas);chartCards.push({canvas,id,name,unit,series,snapshot,compare,move,maUI,headline,number,yield:sector==="금리"});
   if(["gold","silver","copper"].includes(id))footer.append(label("세계은행 월평균 · 현물 참고","https://www.worldbank.org/en/research/commodity-markets"));
   if(id==="dxy")footer.append(label("ECB 기준환율 · 참고값","https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"));
   if(id==="kr3y"||id==="kr10y")footer.append(label("한국은행 스냅샷 · 금융투자협회/ECOS","https://snapshot.bok.or.kr/dashboard/A2"));else if(snapshot)footer.append(label("11.30 저장값",snapshot.reference));else if(site)footer.append(label(site,sourceUrl||url));
   footer.append(label("원본 보기",url));card.append(footer);chartGrid.append(card);
  }
  refreshAssetCards();if(isOverview)syncChartLimit();
 }
 const modeButtons=h("div","","terminal-picker morning-mode"),modeCandles=h("button","캔들차트 보기"),modeChange=h("button","기간별 등락 비교"),modeHistory=h("button","실제 가격·금리 이력"),modeBars=h("button","막대그래프로 보기"),status=h("p","","morning-meta");
 const periodControls=toolkit.settings("asset",next=>{assetSettings=next;refreshAssetCards();});
 for(const b of [modeCandles,modeHistory,modeBars,modeChange]){b.type="button";modeButtons.append(b);}
 modeButtons.append(status);
 const stamp=d=>"2026-"+d.replace("/","-");
 const closeBucket=(series,grain)=>{
  if(grain==="1D")return series;const b=new Map();
  for(const item of series){
   if(!Number.isFinite(item[1]))continue;const d=new Date(ms(item[0]));d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
   b.set(grain==="1M"?item[0].slice(0,7):d.toISOString().slice(0,10),item);
  }
  return [...b.values()];
 };
 function refreshAssetCards(){
  modeCandles.setAttribute("aria-pressed",String(display==="candles"));modeChange.setAttribute("aria-pressed",String(display==="change"));modeHistory.setAttribute("aria-pressed",String(display==="history"));modeBars.setAttribute("aria-pressed",String(display==="bars"));periodControls.hidden=display==="change";periodControls.classList.toggle("morning-candles-mode",display==="candles");
  status.textContent=display==="candles"?"확인된 시가·고가·저가·종가만 카드에서 직접 그립니다. 일봉을 확보하지 못한 자산은 꺾은선 또는 원본 링크를 표시합니다.":display==="change"?"1D·1W·MTD·3M·YTD 등락을 같은 기간 기준으로 비교합니다.":display==="bars"?"날짜별 등락입니다. 기간별 누적 등락과 달리 바로 앞 관측치와 비교합니다.":"일별 종가·관측치가 기본입니다. 실제 이력과 기간별 비교값은 섞지 않습니다.";
  for(const c of chartCards){
   const refId=c.id==="wti"?"wti_spot":c.id==="brent"?"brent_spot":null;
   const ref=refId&&altData?.[refId];
   const set=c.id==="vix"?vixData:historyData?.[c.id]??altData?.[c.id]??ref;
   let base=[],sparse=!!c.compare&&!set,unit=c.unit;
   if(sparse){
    base=[["2026-08-31",c.compare.base[1]],["2026-10-30",c.compare.base[0]],[stamp(c.compare.week[0]),c.compare.week[1]],...(c.series??[]).map(([d,v])=>[stamp(d),v])];
   }else if(set){
    unit=set.unit;
    const dataByDate=new Map(set.data);
    if(c.id!=="usdkrw")for(const [d,v] of c.series??[])dataByDate.set(stamp(d),v);
    base=[...dataByDate].sort((a,b)=>a[0].localeCompare(b[0]));
   }else base=(c.series??[]).map(([d,v])=>[stamp(d),v]);
   c.number.textContent=c.id==="dxy"&&display!=="change"&&set?.data?.length?nf(set.data.at(-1)[1],2)+" pt (참고)":c.id==="vix"&&display!=="change"&&vixData?.data?.length?nf(vixData.data.at(-1)[1],2)+" pt":c.headline;
   const monthly=set?.frequency==="monthly",interval=monthly?"1M":assetSettings.interval;
   const buckets=closeBucket(base.filter(([,v])=>Number.isFinite(v)),interval);
   const count=sparse?0:buckets.length,selected=assetMA.get(c.id)||0;
   if(display==="candles"&&assetSettings.interval==="1D"&&ohlcData?.[c.id]?.rows?.length){
    c.maUI.update(0,"종가 이동평균은 실제 가격·금리 이력에서 볼 수 있어요.");
    const meta=ohlcData[c.id];
    c.canvas.replaceChildren(toolkit.nativeCandles(meta,c.name),h("p","확보된 일봉 "+meta.rows.length+"개 · 종가 추이는 ‘실제 가격·금리 이력’에서 확인","morning-chart-status"));continue;
   }
   c.maUI.update(display==="bars"||display==="change"?0:count,display==="bars"||display==="change"?"이평선은 가격·금리 이력에서 볼 수 있어요.":pending&&count<2?"이력을 불러오는 중입니다.":count<=20?"선택한 간격의 이력이 짧아 이평선을 계산할 수 없습니다.":"");
   if(display==="change"){
    c.canvas.classList.remove("morning-history-empty");
    const axis=h("div","","morning-period-axis");axis.setAttribute("aria-hidden","true");for(const [i,k] of ["1D","1W","MTD","3M","YTD"].entries()){const tick=h("span",k);tick.style.left=((21+32*i)/170*100)+"%";axis.append(tick);}
    c.canvas.replaceChildren(toolkit.periodBars(c.move,c.name),axis,h("p",(c.snapshot?"기간별 등락 · 모닝효 저장값 · ":"기간별 등락 · ")+(c.snapshot?.date??c.series?.at(-1)?.[0]??""),"morning-chart-status"));
    continue;
   }
   if(display==="bars"){
    if(sparse||buckets.length<2){c.canvas.replaceChildren(h("p",pending?"가격 이력을 불러오는 중입니다.":"날짜별 막대를 그릴 이력이 아직 연결되지 않았습니다.","morning-chart-status"));continue;}
    const end=buckets.at(-1)[0],requested=fromDate(end,calendars[assetSettings.period]),begin=c.id==="vix"&&buckets[0][0]>requested?buckets[0][0]:requested;
    visualChanges(c.canvas,buckets,begin,end,c,interval==="1D"?1:interval==="1W"?7:30);
    if(c.id==="vix"&&requested<set.data[0][0])c.canvas.append(h("p","확보 범위 "+set.data[0][0]+" ~ "+set.data.at(-1)[0],"morning-chart-status"));
    if(monthly)c.canvas.append(h("p","세계은행 월평균 현물 참고 · 선물 등락과 다릅니다.","morning-chart-status"));
    if(c.id==="dxy")c.canvas.append(h("p","ECB 기준환율로 계산한 참고 등락 · ICE 공식 종가 아님.","morning-chart-status"));
    if(ref)c.canvas.append(h("p","EIA 현물 참고 · 선물 등락과 다를 수 있습니다.","morning-chart-status"));
    if(c.id==="usdkrw")c.canvas.append(h("p","연준 H.10 뉴욕 정오 기준 · 서울 마감과 다릅니다.","morning-chart-status"));
    continue;
   }
   if(!base.length){
    c.canvas.replaceChildren(h("p",pending?"가격 이력을 불러오는 중입니다.":"일별 이력 미연결 · 기간별 등락 비교 또는 원본 차트에서 확인하세요.","morning-chart-status"));
    continue;
   }
   const reference=base.filter(x=>Number.isFinite(x[1])).at(-1)?.[0]??(c.snapshot?stamp(c.snapshot.date):"2026-11-30"),
      requested=fromDate(reference,calendars[assetSettings.period]),from=c.id==="vix"&&buckets[0]?.[0]>requested?buckets[0][0]:requested;
   const observed=buckets.filter(([d])=>d>=from),windowSize=count>selected?selected:0;
   const average=toolkit.sma(buckets,windowSize).filter(([d])=>d>=from);
   const detail=observed.length?(monthly?"세계은행 월평균 현물 참고 · "+reference.slice(0,7)+" 기준 · 선물 종가 아님":c.id==="dxy"&&set?"ICE 방식·ECB 기준환율로 계산한 참고선 · ICE 공식 종가 아님 · "+observed.length+"개":ref?"EIA 현물 참고 · 위 선물 현재값과 다른 시세 · "+observed.length+"개":c.id==="usdkrw"&&set?"연준 H.10 뉴욕 정오 · 서울 마감과 기준 시각 다름 · "+observed.length+"개":c.id==="vix"&&set?"Cboe 공식 종가 · "+observed.length+"개"+(requested<set.data[0][0]?" · 확보 범위 "+set.data[0][0]+" ~ "+set.data.at(-1)[0]:""):sparse?"확인된 마감 관측일 "+observed.length+"개":"실제 관측치 "+observed.length+"개"):c.id==="btc"||c.id==="eth"?"가격 이력은 상세 차트에서 확인":"일별 이력 미연결 · 원본에서 확인";
   visual(c.canvas,observed,from,reference,c.name,unit,(display==="candles"?"봉 데이터 미제공 · ":"")+detail,{sparse,average,windowSize,allowBars:false,gap:interval==="1M"?42:interval==="1W"?12:8});
   if(display==="candles"&&c.id==="dxy")c.canvas.append(label("DXY 원본 캔들 보기","https://www.tradingview.com/symbols/TVC-DXY/"));
  }
 }
 modeCandles.onclick=()=>{display="candles";refreshAssetCards();};
 modeBars.onclick=()=>{display="bars";refreshAssetCards();};
 modeChange.onclick=()=>{display="change";refreshAssetCards();};
 modeHistory.onclick=()=>{display="history";refreshAssetCards();};
 for(const [job,save] of [[toolkit.history(),v=>{historyData=v;}],[toolkit.alternatives(),v=>{altData=v;}],[toolkit.vixHistory(),v=>{vixData=v;}],[toolkit.candleHistory(),v=>{ohlcData=v;}]])job.then(save).catch(()=>{}).finally(()=>{pending--;refreshAssetCards();});
 assets.append(filterBar(groupList,drawAssets),assetTable);
 charts.append(modeButtons,periodControls,chartGrid);if(isOverview)charts.append(toggleCharts);drawAssets("전체");
 const release=heading("최근 발표 · 경제 일정","이전은 동일 지표의 직전 발표 구간입니다. 시장 예상은 출처를 별도로 표시하고, 확인할 수 없는 경우 예상 대비를 계산하지 않습니다.","morningReleases");
 const [releaseTable,releaseRows]=table(["발표일 · 시각","지표 / 대상 기간","실제","예상","이전","예상 대비","출처"]);
 for(const [when,name,period,value,source,provider,estimate,prior,surprise,id,refs] of data.releases){
  const tr=h("tr"),th=h("th"),td=h("td"),title=h("div","","morning-inline-title");th.scope="row";
  title.append(h("span",name));if(id)title.append(toolkit.actions(id,name,"Macro"));th.append(title,h("small",period,"morning-meta"));
  td.className="morning-release-sources";td.append(label(provider,source));for(const [text,url] of refs??[])td.append(label(text,url));
  tr.append(h("td",when+(when.includes(":")?" KST":"")),th,h("td",value,"terminal-value"),h("td",estimate||"시장 예상 미확인",estimate?.startsWith("시장 예상")?"morning-forecast-unavailable":""),h("td",prior||"미확인"),h("td",surprise||"비교 불가",surprise==="비교 불가"?"morning-forecast-unavailable":""),td);releaseRows.append(tr);
 }
 release.append(releaseTable);
 const overview=heading("경제지표 상시판","물가·고용·유동성의 공식 발표치입니다. 차트에서 1년·3년·5년·10년을 선택할 수 있습니다.","morningFundamentals");
 const grid=h("div","","morning-grid morning-fundamentals"),economic=[];let econPeriod=toolkit.getChartOptions("econ").period;
 for(const [id,name,group,value,period,x,y,src,series,note] of data.fundamentals){
  const card=h("article","","morning-asset-card");card.id=uid("morningFund-"+id);card.dataset.econGroup=group;
  const maUI=toolkit.maButtons(name,{externalStatus:true,onChange:k=>{econMA.set(id,k);refreshEcon();}});
  maUI.update(0,"관측치를 확인하는 중입니다.");
  cardHeading(card,group,name,id,value,period,maUI);
  const canvas=h("div","","morning-card-plot");card.append(canvas);economic.push({id,name,canvas,maUI});
  if(note)card.append(h("p",note,"morning-meta"));const links=h("div","","morning-links");links.append(label("공식 발표",src),label("FRED 추이",series));card.append(links);grid.append(card);
 }
 let curve=null,econError=false;
 function refreshEcon(){
  for(const c of economic){
   const meta=curve?.[c.id];
   if(!meta){c.canvas.replaceChildren(h("p",econError?"공식 자료를 불러오지 못했습니다.":"공식 관측치를 불러오는 중입니다.","morning-chart-status"));continue;}
   const observations=meta.data.filter(([d,v])=>Number.isFinite(v)),reference=observations.at(-1)[0],begin=fromDate(reference,calendars[econPeriod]);
   const n=observations.filter(([d])=>d>=begin).length,selected=econMA.get(c.id)||0,windowSize=observations.length>selected?selected:0;
   c.maUI.update(observations.length);
   const average=toolkit.sma(observations,windowSize).filter(([d])=>d>=begin);
   visual(c.canvas,observations,begin,reference,c.name,meta.unit,econPeriod+" · "+n+"개 관측치",{gap:meta.data.length<190?40:12,average,windowSize});
  }
 }
 toolkit.history().then(v=>{curve=v;refreshEcon();}).catch(()=>{econError=true;refreshEcon();});
 if(isOverview){const byGroup=filterBar([...new Set(data.fundamentals.map(r=>r[2]))],group=>{for(const card of grid.children)card.hidden=group!=="전체"&&card.dataset.econGroup!==group;});overview.append(byGroup);}
 overview.append(toolkit.settings("econ",({period})=>{econPeriod=period;refreshEcon();}),grid);refreshEcon();
 const navigation=h("nav","","morning-navigation");navigation.setAttribute("aria-label","매크로 지표 바로가기");
 for(const [name,dest] of [["주요 자산",assets],["자산별 차트",charts],["최근 발표",release],["경제지표 상시판",overview]]){
  const a=h("a",name);a.href="#"+dest.id;a.onclick=e=>{e.preventDefault();dest.scrollIntoView({block:"start"});};navigation.append(a);
 }
 if(isOverview){
  const names=["PERFORMANCE","MARKET CHARTS","RELEASE WATCH","THE BIG PICTURE"];
  for(const [i,block] of [assets,charts,release,overview].entries()){
   const h3=block.firstElementChild,kicker=h("div",String(i+1).padStart(2,"0")+"  "+names[i],"eyebrow overview-section-number");block.insertBefore(kicker,h3);
  }
  const wrap=h("div","","overview-section-action");wrap.append(download);assets.insertBefore(wrap,assets.children[3]);
 }
 root.append(navigation,assets,charts,release,overview);
}catch {
 root.append(h("p","모닝효 지표 목록을 불러오지 못했습니다. 새로고침해 주세요.","terminal-note"));
}
}
renderInventory(document.getElementById("morningInventory"));
const renderOverview=()=>renderInventory(document.getElementById("morningOverviewInventory"),true);
window.addEventListener("morningoverviewopen",renderOverview);
if(location.hash==="#market-overview")renderOverview();
})();

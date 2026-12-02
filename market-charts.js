(()=>{
"use strict";
const el=(tag,str="",className="")=>{const n=document.createElement(tag);n.textContent=str;if(className)n.className=className;return n;};
const makeBtn=(str)=>{const n=el("button",str,"market-tool");n.type="button";return n;};
const link=(str,url)=>{const a=el("a",str);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;};
const tv={
 dxy:"TVC:DXY",usdkrw:"FX_IDC:USDKRW",eurusd:"FX_IDC:EURUSD",usdjpy:"FX_IDC:USDJPY",usdcny:"FX_IDC:USDCNY",jpykrw:"FX_IDC:JPYKRW",
 kr3y:"TVC:KR03Y",kr10y:"TVC:KR10Y",wti:"NYMEX:CL1!",brent:"NYMEX:BZ1!",gold:"COMEX:GC1!",silver:"COMEX:SI1!",copper:"COMEX:HG1!",btc:"COINBASE:BTCUSD",eth:"COINBASE:ETHUSD",vix:"CBOE:VIX",btc_krw:"UPBIT:BTCKRW",
 kospi:"KRX:KOSPI",kosdaq:"KRX:KOSDAQ",spx:"SP:SPX",dji:"TVC:DJI",ixic:"NASDAQ:IXIC",sox:"NASDAQ:SOX",
 wti_etf:"AMEX:USO",brent_etf:"AMEX:BNO",gold_etf:"AMEX:GLD",ewy:"AMEX:EWY",smh:"NASDAQ:SMH",soxx:"NASDAQ:SOXX",koru:"AMEX:KORU",ram_etf:"CBOE:RAM",skhy:"NASDAQ:SKHY",
 hyg:"AMEX:HYG",lqd:"AMEX:LQD",ief:"NASDAQ:IEF",
 orcl:"NYSE:ORCL",meta:"NASDAQ:META",googl:"NASDAQ:GOOGL",msft:"NASDAQ:MSFT",amzn:"NASDAQ:AMZN"
};
for(const sym of "XLK XLF XLE XLV XLY XLP XLI XLB XLU XLRE XLC".split(" "))tv["spdr_"+sym.toLowerCase()]="AMEX:"+sym;
const aliases={curve2s10s:"uscurve",btc_usd:"btc"};
const econ={cpiy:"CPIAUCNS",corecpiy:"CPILFENS",corepce:"PCEPILFE",pceyo:"PCEPI",corepceyo:"PCEPILFE",cpimo:"CPIAUCSL",corecpimo:"CPILFESL",nfp:"PAYEMS",unemp:"UNRATE",claims:"ICSA",us2y:"DGS2",us10y:"DGS10",us30y:"DGS30",uscurve:"T10Y2Y",us_10_30:"DGS30",fed_assets:"WALCL",fed_reserves:"WRBWFRBL",trimmed_pce:"PCETRIM12M159SFRBDAL"};
const key="hs-lounge-market-watch-v1",items=new Map();
let saved=new Set,refs=[];
try{const data=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(data))saved=new Set(data.filter(s=>typeof s==="string"));}catch{}
const norm=id=>aliases[id]||id;
const state=id=>saved.has(id);
const capable=raw=>{const id=norm(raw);return !!(tv[id]||econ[id]);};
function add(raw,name,tab){
 const id=norm(raw),prior=items.get(id);
 if(!prior)items.set(id,{id,name,tab});
 return id;
}
function refreshLists(){
 refs=refs.filter(n=>n.isConnected||!n._wasConnected);
 for(const node of refs){
  if(node.isConnected)node._wasConnected=true;
  if(node.dataset.marketWatch)node.checked=state(node.dataset.marketWatch);
  if(node.classList.contains("market-watch-list"))drawWatch(node);
 }
}
function toggle(id,set){
 if(set)saved.add(id);else saved.delete(id);
 try{localStorage.setItem(key,JSON.stringify([...saved]));}catch{}
 refreshLists();
}
function watch(raw,name,tab){
 const id=add(raw,name,tab),label=el("label","","market-watch-check"),input=el("input");
 input.type="checkbox";input.dataset.marketWatch=id;input.checked=state(id);input.setAttribute("aria-label",name+" 관심 지표");
 input.addEventListener("change",()=>toggle(id,input.checked));refs.push(input);
 const caption=el("span","관심","market-check-label");label.append(input,caption);return label;
}
function drawWatch(n){
 const tab=n.dataset.tab,selected=Array.from(items.values()).filter(d=>state(d.id)&&d.tab===tab);
 const focused=document.activeElement?.closest(".market-watch-item")?.dataset.id;
 n.replaceChildren();
 if(!selected.length){n.append(el("p","지표 옆 ‘관심’을 체크하면 여기에 모입니다.","morning-meta"));return;}
 for(const {id,name} of selected){
   const row=el("div","","market-watch-item");row.dataset.id=id;
   if(capable(id)){const b=makeBtn(name);b.onclick=()=>show(id,name);row.append(b);}else row.append(el("span",name));
   const x=makeBtn("해제");x.setAttribute("aria-label",name+" 관심 해제");x.onclick=()=>{toggle(id,false);if(!n.contains(document.activeElement))n.closest("details")?.querySelector("summary")?.focus();};row.append(x);n.append(row);
 }
 if(focused)Array.from(n.children).find(n=>n.dataset.id===focused)?.querySelector("button")?.focus();
}
function panel(tab){
 const d=el("details","","terminal-group market-watch-panel"),s=el("summary","관심 지표 모아보기"),list=el("div","","market-watch-list");
 list.dataset.tab=tab;refs.push(list);d.append(s,list);d.ontoggle=()=>{if(d.open)drawWatch(list);};drawWatch(list);return d;
}
function actions(raw,name,tab){
 const bar=el("span","","market-actions"),id=norm(raw);

 if(capable(id)){const b=makeBtn("차트");b.setAttribute("aria-label",name+" 차트 열기");b.onclick=()=>show(id,name);bar.append(b);}
 return bar;
}
const assetPeriods={"1M":1,"3M":3,"6M":6,"1Y":12,"3Y":36};
const economicPeriods={"1Y":12,"3Y":36,"5Y":60,"10Y":120};
function left(date,months){
 const d=new Date(date+"T00:00:00Z"),day=d.getUTCDate();
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);
}
let payload,dialog,launch=null,seq=0,ohlcPayload=null;
const prefs={asset:"3M",econ:"1Y",interval:"1D",ma:0};
function settings(kind,changed=null){
 const wrap=el("div","","market-chart-controls market-embedded-controls"),isEcon=kind==="econ";
 const set=isEcon?economicPeriods:assetPeriods;wrap.setAttribute("aria-label",isEcon?"경제지표 기본 차트 기간":"자산 차트 기본 설정");
 wrap.append(options(changed?"차트 기간":"상세 차트 기간",Object.keys(set).map(k=>[k,k]),prefs[kind],k=>{prefs[kind]=k;changed?.({period:prefs[kind],interval:prefs.interval});}));
 if(!isEcon){wrap.append(options(changed?"관측 간격":"봉 간격",[["1D",changed?"일간":"일봉"],["1W",changed?"주간":"주봉"],["1M",changed?"월간":"월봉"]],prefs.interval,k=>{prefs.interval=k;changed?.({period:prefs[kind],interval:prefs.interval});}));if(!changed)wrap.append(maButtons("상세 차트 기본값",{selected:prefs.ma,onChange:k=>{prefs.ma=k;}}).node);}
 return wrap;
}
function history(){return payload||(payload=fetch("data/econ-history.json?v=20261201").then(r=>{if(!r.ok)throw Error();return r.json();}).catch(e=>{payload=null;throw e;}));}
function init(){
 dialog=el("dialog","","market-chart-dialog");dialog.setAttribute("aria-labelledby","marketChartTitle");
 dialog.addEventListener("close",()=>{seq++;dialog.replaceChildren();launch?.focus({preventScroll:true});});
 dialog.addEventListener("click",e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 document.body.append(dialog);
}
function options(label,choices,current,select){
 const group=el("div","","market-option-group"),name=el("span",label,"market-option-name"),wrap=el("div","","market-option-list");
 wrap.setAttribute("role","group");wrap.setAttribute("aria-label",label);
 for(const [value,title] of choices){
  const b=makeBtn(title);b.setAttribute("aria-pressed",String(value===current));
  b.onclick=()=>{for(const child of wrap.children)child.setAttribute("aria-pressed",String(child===b));select(value);};wrap.append(b);
 }
 group.append(name,wrap);return group;
}
const maWindows=[20,60,200];
function sma(series,n){
 if(!maWindows.includes(n))return [];
 const clean=series.filter(([,v])=>Number.isFinite(v)),out=[];let sum=0;
 for(let i=0;i<clean.length;i++){
  sum+=clean[i][1];if(i>=n)sum-=clean[i-n][1];
  if(i>=n-1)out.push([clean[i][0],sum/n]);
 }
 return out;
}
function maButtons(name,{selected=0,onChange,externalStatus=false}={}){
 const wrap=el("div","","chart-ma-choice"),buttons=el("div","","chart-ma-buttons"),status=el("small","","chart-ma-status");
 let current=selected,total=Infinity,note="";
 const reset=makeBtn("원래 차트");reset.classList.add("chart-ma-reset");
 reset.onclick=()=>{current=0;update(total,note);onChange?.(0);};
 buttons.setAttribute("role","group");buttons.setAttribute("aria-label",name+" 이동평균선");
 const pairs=maWindows.map(n=>{
  const b=makeBtn(String(n));b.title=n+"개 관측치의 단순 이동평균";
  b.setAttribute("aria-label",name+" 이동평균 "+n);
  b.onclick=()=>{if(b.disabled)return;current=current===n?0:n;update(total,note);onChange?.(current);};buttons.append(b);return [n,b];
 });
 function update(count=Infinity,message=""){
  total=count;note=message;
  for(const [n,b] of pairs){b.disabled=total<=n;b.setAttribute("aria-pressed",String(current===n&&!b.disabled));}
  reset.hidden=!current;
  status.textContent=note||((Number.isFinite(count)&&count<=20)?"이평선을 그릴 만큼 이력이 없습니다.":"");
  status.hidden=!status.textContent;
 }
 wrap.append(el("span","이평선","chart-ma-label"),buttons,reset);if(!externalStatus)wrap.append(status);update();
 return {node:wrap,status,update};
}
function observationBars(rows,x,y,mark,width){
 const coords=rows.map(([d])=>x(d)),spacing=Math.min(...coords.slice(1).map((v,i)=>v-coords[i]),width*.08);
 const w=Math.max(.45,spacing*.69);
 mark("line",{x1:coords[0]-w/2,x2:coords.at(-1)+w/2,y1:y(0),y2:y(0),stroke:"#a3b1c0"});
 for(const [i,[d,v]] of rows.entries()){
  const delta=i?v-rows[i-1][1]:0;
  mark("rect",{"class":"chart-observation-bar",x:x(d)-w/2,y:Math.min(y(0),y(v)),width:w,height:Math.abs(y(v)-y(0)),fill:delta>0?"#a42b3a":delta<0?"#195fc2":"#60839e",opacity:".75"});
 }
}
function makeSeriesFigure(host,meta,range,mode=null,windowSize=0){
 const clean=meta.data.filter(x=>Number.isFinite(x[1])),last=clean.at(-1);
 if(!last){host.textContent="표시할 관측치가 없습니다.";return;}
 const requested=left(last[0],range),minDate=meta.coverage&&clean[0][0]>requested?clean[0][0]:requested,show=clean.filter(([d])=>d>=minDate);
 if(show.length<2){host.textContent="이 기간에는 관측치가 충분하지 않습니다.";return;}
 const average=sma(clean,windowSize).filter(([d])=>d>=minDate), W=850,H=250,L=77,R=22,T=18,B=47,ys=[...show,...average].map(x=>x[1]);
 let min=Math.min(...ys),max=Math.max(...ys);
 if(min===max){min-=Math.max(0.01,Math.abs(min)*.02);max+=Math.max(.01,Math.abs(max)*.02);}
 const pad=(max-min)*.08;min-=pad;max+=pad;
 const epoch=d=>Date.parse(d+"T00:00:00Z"),start=epoch(minDate),finish=epoch(last[0]);
 const x=d=>L+(W-L-R)*(epoch(d)-start)/(finish-start),y=v=>T+(H-T-B)*(max-v)/(max-min);
 const n=(v)=>v.toLocaleString("ko-KR",{maximumFractionDigits:2});
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
 svg.setAttribute("viewBox","0 0 "+W+" "+H);svg.setAttribute("role","img");svg.setAttribute("aria-label",minDate+"부터 "+last[0]+"까지, 최근 "+n(last[1])+" "+meta.unit);
 function mark(tag,attrs,content,parent=svg){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(content)e.textContent=content;parent.append(e);return e;}
 for(let i=0;i<=4;i++){
  const t=min+(max-min)*i/4,Y=y(t);mark("line",{x1:L,x2:W-R,y1:Y,y2:Y,stroke:"#dce5ee"});
  mark("text",{x:L-9,y:Y+4,fill:"#546e87","font-size":12,"text-anchor":"end"},n(t));
 }
 for(let i=0;i<=4;i++){
  const d=new Date(start+(finish-start)*i/4).toISOString().slice(0,10);
  mark("text",{x:x(d),y:H-18,fill:"#546e87","font-size":12,"text-anchor":i===0?"start":i===4?"end":"middle"},d.slice(0,7));
 }
 const strong=mark("g",{});
 const monthly=meta.data.length<190,weekly=meta.data.length>=450&&meta.data.length<=600;
 const gap=mode==="1D"?9:mode==="1W"?12:mode==="1M"?42:monthly?42:weekly?12:9;
 if(mode==="points")for(const [d,v] of show)mark("circle",{cx:x(d),cy:y(v),r:3.2,fill:"#195fc2"});
 let path="",prev=null;
 for(const [d,v] of show){path+=(mode!=="points"&&prev!==null&&epoch(d)-epoch(prev)<=gap*86400000?"L":"M")+x(d).toFixed(2)+" "+y(v).toFixed(2)+" ";prev=d;}
 mark("path",{d:path,fill:"none",stroke:"#195fc2","stroke-width":2.3,"stroke-linejoin":"round"},null,strong);
 if(average.length>1)mark("polyline",{"class":"chart-ma-curve",points:average.map(([d,v])=>x(d)+","+y(v)).join(" "),fill:"none",stroke:"#b05a24","stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round"});
 mark("circle",{cx:x(last[0]),cy:y(last[1]),r:4,fill:"#195fc2"});
 const caption=el("p","최근 "+n(last[1])+" "+meta.unit+" · "+last[0]+" · "+show.length.toLocaleString("ko-KR")+"개 관측치"+(meta.coverage&&requested<meta.coverage[0]?" · 확보 범위 "+meta.coverage.join(" ~ "):""),"morning-meta");
 const inspect=el("input");inspect.type="range";inspect.min=0;inspect.max=show.length-1;inspect.value=show.length-1;inspect.setAttribute("aria-label","날짜별 관측치 확인");
 const dot=mark("circle",{cx:x(last[0]),cy:y(last[1]),r:5,stroke:"#fff","stroke-width":2,fill:"#123a77"});
 const label=el("output",last[0]+" · "+n(last[1])+" "+meta.unit,"market-econ-observation");
 function locate(i){const [d,v]=show[i];label.value=d+" · "+n(v)+" "+meta.unit;inspect.setAttribute("aria-valuetext",label.value);dot.setAttribute("cx",x(d));dot.setAttribute("cy",y(v));}
 inspect.oninput=()=>locate(Number(inspect.value));locate(show.length-1);
 svg.addEventListener("pointermove",e=>{if(e.pointerType==="touch")return;const r=svg.getBoundingClientRect();const px=(e.clientX-r.left)*W/r.width;const time=start+(finish-start)*(px-L)/(W-L-R);let lo=0,hi=show.length-1;while(lo<hi){const m=(lo+hi)>>1;if(epoch(show[m][0])<time)lo=m+1;else hi=m;}if(lo&&Math.abs(epoch(show[lo-1][0])-time)<Math.abs(epoch(show[lo][0])-time))lo--;inspect.value=lo;locate(lo);});
 host.replaceChildren(caption,svg,label,inspect);
 if(windowSize)host.prepend(el("p",average.length>1?"관측값 꺾은선 · 주황색 선: "+windowSize+"개 관측치 평균":"선택한 기간에서 "+windowSize+"개 이동평균선을 그릴 자료가 부족합니다.","chart-ma-legend"));
}
const issuer={
 dxy:["ICE 달러인덱스","https://developer.ice.com/fixed-income-data-services/catalog/ice-data-indices-currency-indices"],
 vix:["Cboe VIX","https://www.cboe.com/data/quotes/VIX/charts/"],
 wti:["CME WTI 선물","https://www.cmegroup.com/markets/energy/crude-oil/light-sweet-crude.html"],
 brent:["CME 브렌트 선물","https://www.cmegroup.com/markets/energy/crude-oil/brent-crude-oil.html"],
 gold:["CME 금 선물","https://www.cmegroup.com/markets/metals/precious/gold.html"],
 silver:["CME 은 선물","https://www.cmegroup.com/markets/metals/precious/silver.html"],
 copper:["CME 구리 선물","https://www.cmegroup.com/markets/metals/base/copper.html"]
};
const native={gold:["gold",null,"세계은행 금 현물 월평균"],silver:["silver",null,"세계은행 은 현물 월평균"],copper:["copper",null,"세계은행 구리 현물 월평균"],dxy:["dxy",null,"달러인덱스 참고선 · ECB 기준환율"],vix:["vix","VIXCLS","Cboe VIX 일별 종가"],kr3y:["kr3y",null,"한국은행 스냅샷 · 국고채 3년"],kr10y:["kr10y",null,"한국은행 스냅샷 · 국고채 10년"],usdkrw:["usdkrw","DEXKOUS","연준 H.10 환율"],eurusd:["eurusd","DEXUSEU","연준 H.10 환율"],usdjpy:["usdjpy","DEXJPUS","연준 H.10 환율"],usdcny:["usdcny","DEXCHUS","연준 H.10 환율"],wti:["wti_spot","DCOILWTICO","WTI 현물 · EIA"],brent:["brent_spot","DCOILBRENTEU","브렌트 현물 · EIA"],kospi:["kospi",null,"코스피 일별 종가"],kosdaq:["kosdaq",null,"코스닥 일별 종가"],dji:["dji",null,"다우존스 일별 종가"],spx:["spx",null,"S&P 500 일별 종가"],ixic:["ixic",null,"나스닥 종합 일별 종가"]};
const coins={btc:"bitcoin",eth:"ethereum"};
let altPromise=null,vixPromise=null,cg=null;
function alternatives(){
 return altPromise??=(fetch("data/chart-alternatives.json?v=20261202a").then(r=>{if(!r.ok)throw Error();return r.json();}).catch(err=>{altPromise=null;throw err;}));
}
function vixHistory(){
 return vixPromise??=(fetch("data/vix-history.json?v=20261201vix45").then(r=>{if(!r.ok)throw Error();return r.json();}).catch(err=>{vixPromise=null;throw err;}));
}
function showAlternative(id,controls,out,foot){
 const metal=["gold","silver","copper"].includes(id),coin=coins[id],official=issuer[id],alt=native[id],kr=id==="kr3y"||id==="kr10y";
 if(!coin&&!official&&!alt&&!kr)return false;
 foot.replaceChildren();
 if(official)foot.append(link(official[0]+" 원본 보기",official[1]));
 if(coin){
  foot.append(link("Coinbase USD · 원본 차트","https://www.tradingview.com/chart/?symbol="+encodeURIComponent(tv[id])));
  return false;
 }
 if(official){
  const periodBlock=el("section","","market-period-block");out.before(periodBlock);
  fetch("data/morning-inventory.json?v=20261202a").then(r=>{if(!r.ok)throw Error();return r.json();}).then(payload=>{
   if(!periodBlock.isConnected)return;const snap=payload.snapshots?.[id];if(!snap)throw Error();
   periodBlock.append(el("p","모닝효 기준 11.30 기간별 등락 · 가격 시계열 아님","morning-meta"),periodBars(snap.move,official[0],true));
   const list=el("ul","","market-period-values");for(const [i,t] of ["1D","1W","MTD","3M","YTD"].entries())list.append(el("li",t+" "+snap.move[i]));periodBlock.append(list);
  }).catch(()=>{if(periodBlock.isConnected)periodBlock.textContent="저장된 등락 자료를 불러오지 못했습니다.";});
 }
 if(!alt){
  out.append(el("p","일별 원본 가격 이력은 아래 제공처에서 확인할 수 있어요. 위 그래프는 기간별 등락을 비교한 것입니다.","morning-meta"));
  return true;
 }
 let period=prefs.asset,grain=prefs.interval,ma=0;
 const chooser=maButtons(alt[2],{onChange:k=>{ma=k;paint();}});chooser.update(0,"관측치를 확인하는 중입니다.");
 const note=metal?alt[2]+" 참고선입니다. 위 선물 시세와는 다른 값입니다.":id==="dxy"?"ECB 기준환율 6종에 ICE의 공개 산식을 적용한 참고값입니다. ICE 공식 종가와 시각·수치가 다를 수 있습니다.":id==="vix"?"Cboe VIX 종가 · 8/31~11/30(11/27까지 FRED, 11/30 Cboe)입니다.":kr?"한국은행 금융·경제 스냅샷 · 금융투자협회 최종호가수익률(ECOS).":official?alt[2]+" 참고 차트입니다. 선물 가격이나 선물 봉차트가 아닙니다.":alt[2]+" (뉴욕 정오)입니다. 표의 서울 종가 등과 기준 시각이 다를 수 있습니다.";
 if(metal)foot.append(link("세계은행 Pink Sheet · 월평균 원자료","https://www.worldbank.org/en/research/commodity-markets"));
 else if(id==="dxy")foot.append(link("ECB 기준환율","https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"),link("ICE 공개 산식","https://www.ice.com/publicdocs/futures_us/ICE_Dollar_Index_FAQ.pdf"));
 else foot.append(kr?link("한국은행 스냅샷 · 원자료","https://snapshot.bok.or.kr/dashboard/A2"):link(alt[2]+" · FRED","https://fred.stlouisfed.org/series/"+alt[1]));
 controls.append(options("기간",Object.keys(assetPeriods).map(k=>[k,k]),period,k=>{period=k;paint();}));
 if(!metal)controls.append(options("관측 간격",[["1D","일간"],["1W","주간"],["1M","월간"]],grain,k=>{grain=k;paint();}));controls.append(chooser.node);
 async function paint(){
  const token=++seq;
  out.replaceChildren(el("p","공식 자료를 불러오는 중입니다.","morning-meta"));
  try{const meta=id==="vix"?await vixHistory():(await alternatives())[alt[0]];
   if(token!==seq)return;
   if(!meta)throw Error();
   if(metal)grain="1M";
   const rows=new Map();
   if(grain!=="1D")for(const item of meta.data){const d=new Date(item[0]+"T00:00:00Z");d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);rows.set(grain==="1W"?d.toISOString().slice(0,10):item[0].slice(0,7),item);}
   const picked=grain==="1D"?meta:{...meta,data:[...rows.values()]};
   const count=picked.data.filter(([,v])=>Number.isFinite(v)).length;
   chooser.update(count);
   makeSeriesFigure(out,picked,assetPeriods[period],grain,count>ma?ma:0);out.prepend(el("p",note+" "+(metal?"월평균 관측치입니다.":grain==="1D"?"일간 관측치입니다.":"각 기간의 마지막 관측치를 표시합니다."),"morning-meta"));
  }catch{if(token===seq)out.replaceChildren(el("p","공식 자료를 불러오지 못했습니다. 원본을 확인해 주세요.","morning-meta"));}
 }
 paint();return true;
}
function candleHistory(){
 return ohlcPayload??=(fetch("data/market-ohlc.json?v=20261202a").then(r=>{if(!r.ok)throw Error();return r.json();}).catch(e=>{ohlcPayload=null;throw e;}));
}
function nativeCandles(meta,name){
 const box=el("div","","native-candle-chart"),rows=meta.rows.filter(([d,o,h,l,c])=>/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d)&&[o,h,l,c].every(Number.isFinite)&&h>=Math.max(o,l,c)&&l<=Math.min(o,c)).slice(-120);
 if(!rows.length)return el("p","확인된 일봉 데이터가 없습니다.","morning-meta");
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),W=420,H=180;
 const node=(tag,attrs,parent=svg)=>{const e=document.createElementNS(ns,tag);for(const[k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;};
 const high=Math.max(...rows.map(r=>r[2])),low=Math.min(...rows.map(r=>r[3])),pad=Math.max(.01,(high-low)*.13);
 const y=v=>12+139*(high+pad-v)/(high-low+2*pad),step=340/rows.length,width=Math.min(24,step*.64);
 const tip=el("p","","native-candle-tip");tip.setAttribute("aria-live","polite");
 const stage=el("div","","native-candle-stage"),overlay=el("div","","native-candle-overlay");overlay.hidden=true;overlay.setAttribute("aria-hidden","true");
 const format=v=>v.toLocaleString("ko-KR",{maximumFractionDigits:4});
 const label=([d,o,h,l,c])=>d+" · 시가 "+format(o)+" · 고가 "+format(h)+" · 저가 "+format(l)+" · 종가 "+format(c)+" "+meta.unit;
 svg.setAttribute("viewBox","0 0 "+W+" "+H);svg.setAttribute("aria-label",name+" 일봉 · "+rows.length+"개");
 tip.textContent=label(rows.at(-1));
 for(const v of [low,(low+high)/2,high]){
  node("line",{x1:12,y1:y(v),x2:366,y2:y(v),stroke:"#dce5ee"});
  const t=node("text",{x:412,y:y(v)+3,"text-anchor":"end","font-size":10,fill:"#516c89"});t.textContent=format(v);
 }
 for(const [i,row] of rows.entries()){
  const [d,o,h,l,c]=row,x=20+step*(i+.5),color=c>o?"#a42b3a":c<o?"#195fc2":"#698298";
  const g=node("g",{class:"native-candle-mark",tabindex:0,"aria-label":label(row)});
  node("rect",{x:x-step/2,y:4,width:step,height:151,fill:"transparent"},g);
  node("line",{x1:x,x2:x,y1:y(h),y2:y(l),stroke:color,"stroke-width":1.6,class:"native-candle-wick"},g);
  node("rect",{x:x-width/2,y:Math.min(y(o),y(c)),width,height:Math.max(2,Math.abs(y(o)-y(c))),fill:color,class:"native-candle-body"},g);
  const reveal=()=>{
   const vals=el("div","","native-candle-ohlc");
   for(const [title,value] of [["시가",o],["고가",h],["저가",l],["종가",c]])vals.append(el("span",title+" "+format(value)));
   const mini=document.createElementNS(ns,"svg");mini.setAttribute("viewBox","0 0 38 76");mini.setAttribute("aria-hidden","true");
   const sy=n=>h===l?38:8+60*(h-n)/(h-l);
   node("line",{x1:19,x2:19,y1:sy(h),y2:sy(l),stroke:color,"stroke-width":2},mini);
   node("rect",{x:13,y:Math.min(sy(o),sy(c)),width:12,height:Math.max(2,Math.abs(sy(o)-sy(c))),fill:color},mini);
   tip.textContent=label(row);overlay.replaceChildren(mini,el("strong",d+" · 일봉"),vals);overlay.hidden=false;
  };
  g.addEventListener("pointerenter",reveal);g.addEventListener("focus",reveal);g.addEventListener("click",reveal);
  g.addEventListener("blur",()=>{overlay.hidden=true;});g.addEventListener("keydown",e=>{if(e.key==="Escape")overlay.hidden=true;});
  if(i===0||i===rows.length-1){const t=node("text",{x,y:171,"text-anchor":"middle",fill:"#516c89","font-size":10});t.textContent=d.slice(5);}
 }
 const source=link(meta.label,meta.source);source.className="terminal-src-link";
 stage.addEventListener("pointerleave",()=>{overlay.hidden=true;});stage.append(svg,overlay);box.append(stage,tip,source);return box;
}
function show(raw,name){
 const id=norm(raw),isEcon=!!econ[id],symbol=tv[id];
 if(!isEcon&&!symbol)return;
 if(!dialog)init();dialog.classList.remove("market-chart-expanded");
 launch=document.activeElement;dialog.replaceChildren();
 const header=el("header","","market-chart-head"),titles=el("div"),title=el("h3",name),close=makeBtn("닫기");
 title.id="marketChartTitle";titles.append(title,el("p","라운지 차트 · 외부 삽입 없음","morning-meta"));
 close.onclick=()=>dialog.close();header.append(titles,close);
 const controls=el("div","","market-chart-controls"),out=el("div","","market-chart-output"),foot=el("footer","","market-chart-foot");
 const zoom=makeBtn("확대 보기");
 zoom.onclick=()=>{const wide=!dialog.classList.contains("market-chart-expanded");dialog.classList.toggle("market-chart-expanded",wide);zoom.textContent=wide?"원래 크기":"확대 보기";zoom.setAttribute("aria-pressed",String(wide));};
 header.insertBefore(zoom,close);zoom.setAttribute("aria-pressed","false");
 foot.append(isEcon?link("공식 관측치 출처","https://fred.stlouisfed.org/series/"+econ[id]):link("원본 시세 · 새 탭","https://www.tradingview.com/chart/?symbol="+encodeURIComponent(symbol)));
 dialog.append(header,controls,out,foot);if(!dialog.open)dialog.showModal();close.focus();
 if(!isEcon){
  if(!showAlternative(id,controls,out,foot)||!native[id]){out.append(el("p","자체 차트용 일봉 이력이 아직 연결되지 않았습니다. 원본 시세는 링크에서 확인할 수 있어요.","morning-meta"));}
  if(!foot.children.length||id==="dxy"||coins[id])foot.append(link(id==="dxy"?"DXY 원본 캔들 보기":"원본 캔들 · 새 탭","https://www.tradingview.com/chart/?symbol="+encodeURIComponent(symbol)));
  const panel=el("div","","native-candle-modal");out.before(panel);candleHistory().then(v=>{if(panel.isConnected&&v[id]?.rows?.length)panel.append(el("p","확보된 일봉 · 아래 꺾은선은 별도 종가 이력","morning-meta"),nativeCandles(v[id],name));}).catch(()=>{});
  return;
 }
 let period=prefs.econ,ma=prefs.ma;
 const chooser=maButtons(name,{selected:ma,onChange:k=>{ma=k;paint();}});chooser.update(0,"관측치를 확인하는 중입니다.");
 controls.append(options("기간",Object.keys(economicPeriods).map(k=>[k,k]),period,k=>{period=k;paint();}),chooser.node);
 async function paint(){
  const run=++seq;out.replaceChildren(el("p","공식 자료를 불러오는 중입니다.","morning-meta"));
  try{const meta=(await history())[id];if(run!==seq)return;if(!meta)throw Error();const count=meta.data.filter(([,v])=>Number.isFinite(v)).length;chooser.update(count);makeSeriesFigure(out,meta,economicPeriods[period],null,count>ma?ma:0);}
  catch{if(run===seq)out.replaceChildren(el("p","공식 과거 자료를 불러오지 못했습니다. 아래 원본을 확인해 주세요.","morning-meta"));}
 }
 paint();
}
function periodLine(move,name,full=false,wide=false){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),labels=["1D","1W","MTD","3M","YTD"];
 const parsed=move.map(t=>Number.parseFloat(t.replace("−","-").replace(",",""))).filter(Number.isFinite);
 const max=Math.max(.001,...parsed.map(Math.abs)),x=i=>9+i*34,y=n=>25-n/max*17;
 svg.setAttribute("viewBox",wide?"0 0 154 50":"0 0 154 58");if(wide)svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("class",full?"terminal-spark market-period-full":"terminal-spark");svg.setAttribute("role","img");
 svg.setAttribute("aria-label",name+" 기준일 대비 기간별 등락 (가격 시계열 아님) · "+labels.map((k,i)=>k+" "+move[i]).join(" · "));
 function mark(tag,attrs,parent=svg){const node=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,String(v)));parent.append(node);return node;}
 mark("line",{x1:5,x2:149,y1:y(0),y2:y(0),stroke:"#dce4e9","stroke-dasharray":"3 4"});
 const path=move.map((v,i)=>[i,Number.parseFloat(v.replace("−","-").replace(",",""))]).filter(([,v])=>Number.isFinite(v));
 const last=path.at(-1)?.[1]??0,color=last<0?"#195fc2":last>0?"#a42b3a":"#4e6781";
 if(path.length>1)mark("polyline",{points:path.map(([i,v])=>x(i)+","+y(v)).join(" "),fill:"none",stroke:color,"stroke-width":"1.6","stroke-linejoin":"round","stroke-linecap":"round","vector-effect":"non-scaling-stroke"});
 const end=path.at(-1);if(end){const [i,v]=end;if(wide)mark("ellipse",{cx:x(i),cy:y(v),rx:2.1,ry:1.5,fill:"none",stroke:color,"stroke-width":1.15,"vector-effect":"non-scaling-stroke",class:"terminal-flow-pulse","aria-hidden":"true"});const dot=wide?mark("line",{x1:x(i),x2:x(i)+.001,y1:y(v),y2:y(v),stroke:color,"stroke-width":4,"stroke-linecap":"round","vector-effect":"non-scaling-stroke"}):mark("circle",{cx:x(i),cy:y(v),r:2.5,fill:color});mark("title",{},dot).textContent=labels[i]+" "+move[i];}
 if(!wide)labels.forEach((v,i)=>{mark("text",{x:x(i),y:54,fill:"#526d86","text-anchor":i===0?"start":i===4?"end":"middle","font-size":"8.5"}).textContent=v;});
 return svg;
}
function periodBars(move,name,full=false){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),labels=["1D","1W","MTD","3M","YTD"];
 const points=move.map(t=>Number.parseFloat(t.replace("−","-").replaceAll(",","")));
 const scale=Math.max(.001,...points.filter(Number.isFinite).map(Math.abs));
 const mark=(tag,attrs,value,parent=svg)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(value)e.textContent=value;parent.append(e);return e;};
 svg.setAttribute("class","terminal-spark market-period-bars"+(full?" market-period-full":""));svg.setAttribute("viewBox","0 0 170 72");svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("role","img");
 svg.setAttribute("aria-label",name+" 기간별 등락 비교 · "+labels.map((k,i)=>k+" "+(move[i]||"미확인")).join(" · "));
 mark("line",{x1:6,x2:164,y1:35,y2:35,stroke:"#a8baca","vector-effect":"non-scaling-stroke"});
 for(const [i,v] of points.entries()){
  const x=21+i*32;
  if(Number.isFinite(v)){
   const color=v>0?"#a42b3a":v<0?"#195fc2":"#698298",height=Math.max(.7,Math.abs(v/scale)*26);
   const bar=mark("rect",{x:x-7,y:v>=0?35-height:35,width:14,height,rx:1.3,fill:color,class:"chart-comparison-bar"});
   mark("title",{},labels[i]+" · "+move[i],bar);
  }else mark("text",{x,y:31,"text-anchor":"middle","font-size":9,fill:"#536c83"},"—");
 }
 return svg;
}
window.LoungeMarket={actions,panel,settings,capable,show,candleHistory,nativeCandles,periodLine,periodBars,history,alternatives,vixHistory,maButtons,sma,observationBars,getChartOptions:kind=>({period:prefs[kind],interval:prefs.interval})};
})();

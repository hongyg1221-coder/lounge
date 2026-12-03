(async()=>{
"use strict";
const toolkit=window.LoungeMarket;
const $=id=>document.getElementById(id);
const h=(tag,text="",cls="")=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
const groups={
 rates:["금리·수익률 곡선","미국 국채와 한국 국고채, 만기가 같은 한·미 금리 차"],fx:["환율·금·비트코인","달러와 원화·엔화, 금·비트코인"],
 vol:["변동성","미국 VIX와 한국 주식시장 실현변동성"],commodity:["원자재","WTI·브렌트 ETF 정규장 종가와 전 거래일 대비 등락률 · 선물은 위 주요 자산 표에서 확인"],credit:["신용위험","회사채·국채 ETF와 상대 강도"],economy:["미국 물가","CPI 전월비, PCE 전년동월비 · 변화 기준은 9월 발표 수치 대비 %p"],
 index:["한국·미국 주요 지수","현지 정규장 종가 기준"],spdr:["미국 섹터 ETF","S&P 500 업종별 ETF 11종 · 미국 정규장 종가 및 전 거래일 대비 등락률"],region:["지역·테마 ETF","한국·반도체 ETF"],kr_us:["한국 연계 미국 상장","미국에서 거래되는 한국 관련 종목·ETF"],cds_watch:["신용위험 관심 기업","기업 주가를 모니터링하는 목록입니다. CDS 수치가 아닙니다."]
};
const source={
 kospiHistory:["코스피 일별 마감","https://www.investing.com/indices/kospi-historical-data"],
 hyg:["iShares · HYG","https://www.ishares.com/us/products/239565/ishares-iboxx-high-yield-corporate-bond-etf-hyg"],
 lqd:["iShares · LQD","https://www.ishares.com/us/products/239566/ishares-iboxx-investment-grade-corporate-bond-etf"],
 ief:["iShares · IEF","https://www.ishares.com/us/products/239456/ishares-7-10-year-treasury-bond-etf-ief"],
 morning:["모닝효 저장값","https://morning-hyo-macro.haiden18.chatgpt.site/#overview"],
 us:["미국 재무부","https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve&field_tdr_date_value_month=202611"],
 fxkr:["연합뉴스 · 서울 외환 마감","https://www.yna.co.kr/view/AKR20261130136900002"],
 ko:["연합뉴스 · 국고채 마감","https://en.yna.co.kr/view/AEN20261130011300320"],
 fed:["연준 H.10","https://www.federalreserve.gov/releases/h10/hist/dat00_ja.htm"],
 fedeu:["연준 H.10","https://www.federalreserve.gov/releases/h10/hist/dat00_eu.htm"],
 bls:["미 노동통계국","https://www.bls.gov/news.release/archives/cpi_11102026.htm"],
 bea:["미 경제분석국 · 10월","https://www.bea.gov/news/2026/personal-income-and-outlays-october-2026"],
 beaPrevious:["미 경제분석국 · 9월","https://www.bea.gov/news/2026/personal-income-and-outlays-september-2026"],
 kr:["한국거래소 마감 보도","https://www.etnews.com/20261130000446"],
 stocks:["AP · 미 증시 마감","https://apnews.com/article/01d37d1c7da807972b4c6e288369340b"]
};
const y=[["11/24",4.168,4.904,5.292],["11/25",4.155,4.848,5.235],["11/27",4.153,4.936,5.325],["11/30",4.147,4.923,5.301],["12/01",4.207,5.054,5.415],["12/02",4.215,5.076,5.425]];
y.shift();
const last=y.at(-1),prev=y.at(-2);
const fx=[[1343.53,159.281,1.0972],[1331.47,159.561,1.0933],[1323.98,159.611,1.0883],[1327.48,160.71,1.0858],[1319.11,160.873,1.0819]];
const fmt=(x,d)=>x.toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});
const signed=(x,d,suffix)=>`${x>0?"+":x<0?"−":""}${fmt(Math.abs(x),d)}${suffix}`;
const day=(d,k,val,change)=>({d,k,val,change});
const us=(i)=>day("11.30","us",fmt(last[i],2)+"%",signed(Math.round((last[i]-prev[i])*100),0,"bp"));
const spread=(a,b)=>day("11.30","us",signed((last[a]-last[b])*100,0,"bp"),signed(Math.round(((last[a]-last[b])-(prev[a]-prev[b]))*100),0,"bp"));
const fxDay=(fn,d,u)=>day("11.20","fed",fmt(fn(fx.at(-1)),d)+u,signed(fn(fx.at(-1))-fn(fx.at(-2)),d,u));
const index=(x,points,k,d)=>day(d,k,fmt(x,2),signed(points/(x-points)*100,2,"%"));
const values={
 us2y:us(1),us10y:us(2),us30y:us(3),us_10_30:spread(3,2),curve2s10s:spread(2,1),
 kr_us_gap10:day("11.30","ko","−108.9bp","국고채 10년 − 미 국채 10년"),
 kr3y:day("11.30","ko","3.674%","−1.1bp"),kr10y:day("11.30","ko","3.841%","+0.9bp"),
 usdkrw:day("12.3","fxkr","1,319.11원","−8.37원"),usdjpy:day("12.3","fed","160.87엔","+0.16엔"),jpykrw:fxDay(x=>100*x[0]/x[1],2,"원"),eurusd:day("11.27","fedeu","1.0939달러","−0.0040달러"),

 cpimo:{...day("2026.10","bls","+0.4%","−0.2%p"),note:"계절조정 전월비 · 9월 +0.6% → 10월 +0.4% · 10월 BLS 발표 기준"},
 corecpimo:{...day("2026.10","bls","+0.3%","0.0%p"),note:"계절조정 전월비 · 9월 +0.3% → 10월 +0.3% · 10월 BLS 발표 기준"},
 pceyo:{...day("2026.10","bea","+3.8%","+0.2%p"),note:"전년동월비 · 9월 +3.6% → 10월 +3.8% · 9월 최초 발표치 기준"},
 corepceyo:{...day("2026.10","bea","+3.3%","+0.2%p"),note:"전년동월비 · 9월 +3.1% → 10월 +3.3% · 9월 최초 발표치 기준"},
 kospi:index(5529.2402,180.3804,"kr","12.3"),kosdaq:index(752.66,20.46,"kr","12.3"),
 spx:index(7401.2598,-2.9404,"stocks","12.2"),dji:index(51257.3203,321.9922,"stocks","12.2"),ixic:index(24689.0117,-111.0391,"stocks","12.2")
};
const sourced=[["kospi_rv","kospiHistory","63.15%","+3.96%p","20거래일 로그수익률 표본표준편차 × √252 · 전 거래일 대비"],["hyg","hyg","76.65달러","+0.11달러","운용사 NAV · 시장가격과 다름"],["lqd","lqd","104.00달러","+0.14달러","운용사 NAV · 시장가격과 다름"],["ief","ief","91.62달러","−0.01달러","운용사 NAV · 시장가격과 다름"],["hyg_ief","hyg","0.8366배","+0.15%","같은 거래일 NAV 비율 · IEF 기준"],["lqd_ief","lqd","1.1351배","+0.15%","같은 거래일 NAV 비율 · IEF 기준"],["dxy","morning","104.18 pt","+0.17%","2026-11-30 모닝효 저장값 · 차트의 최근 시세와 다를 수 있음"],["vix","morning","23.31 pt","−0.50pt","2026-11-30 모닝효 저장값 · 차트의 최근 시세와 다를 수 있음"],["btc_usd","morning","59,482.69 달러","−0.80%","2026-11-30 모닝효 저장값 · 차트의 최근 시세와 다를 수 있음"]];
for(const [k,src,val,move,note] of sourced)values[k]={...day("11.30",src,val,move),note};
const sectors={"xlk":[161.85,160.15],"xlf":[56.87,57.16],"xle":[62.22,61.67],"xlv":[183.3,184.2],"xly":[120.29,119.97],"xlp":[91.21,92.68],"xli":[166.95,165.56],"xlb":[51.84,52.15],"xlu":[43.56,43.73],"xlre":[43.69,44.14],"xlc":[109.26,107.48]};
for(const [sym,[close,prevClose]] of Object.entries(sectors)){
 const k="spdr_"+sym;source[k]=[sym.toUpperCase()+" 종가 이력","https://stockanalysis.com/etf/"+sym+"/history/"];
 values[k]={...day("11.30",k,fmt(close,2)+"달러",signed((close/prevClose-1)*100,2,"%")),note:"미국 정규장 종가 · 11.27 대비"};
}
source.sox=["Nasdaq · SOX","https://www.nasdaq.com/market-activity/index/sox/historical"];
source.soxClose=["11.30 마감 수치","https://finance.yahoo.com/quote/%5ESOX/history/"];
values.sox={...day("11.30","sox","9,438.71","+2.74%"),note:"미국 정규장 종가 · 11.27 대비"};
const closeRows=[["ewy","ewy","etf",144.75,135.86],["smh","smh","etf",449.22,440.06],["soxx","soxx","etf",137.91,134.07],["ram_etf","ram","etf",5.03,4.29],["koru","koru","etf",7.22,6.01],["skhy","skhy","stocks",127.46,119.5],["orcl","orcl","stocks",110.44,107.13],["meta","meta","stocks",633.47,628.96],["googl","googl","stocks",295.16,274.96],["msft","msft","stocks",487.2,492.85],["amzn","amzn","stocks",258.74,254.12],["wti_etf","uso","etf",137.47,137.77],["brent_etf","bno","etf",59.39,58.93],["gold_etf","gld","etf",332.15,334.4]];
for(const [k,sym,section,current,previous] of closeRows){
 source[k]=[sym.toUpperCase()+" 종가 이력","https://stockanalysis.com/"+section+"/"+sym+"/history/"];
 values[k]={...day("11.30",k,fmt(current,2)+"달러",signed((current/previous-1)*100,2,"%")),note:"미국 정규장 종가 · 11.27 대비"};
}
values.btc_krw={...day("11.30","morning","약 78,802,668원","약 −1.77%"),note:"BTC 달러 저장값 × 서울 15:30 환율 · 관측 시각이 다른 참고 환산이며 업비트 호가 아님"};
const layouts={Macro:["rates","fx","vol","commodity","credit","economy"],Stocks:["index","spdr","region","kr_us","cds_watch"]};

const trends={
 us2y:{group:"rates",label:"미 국채 2년",unit:"%",series:y.map(v=>[v[0],v[1]]),caption:"최근 5거래일"},
 us10y:{group:"rates",label:"미 국채 10년",unit:"%",series:y.map(v=>[v[0],v[2]]),caption:"최근 5거래일"},
 usdkrw:{group:"fx",label:"달러/원",unit:"원",series:[["11/20",1334.79],["11/23",1344.3101],["11/24",1341.02],["11/25",1342.65],["11/26",1342.97],["11/27",1343.53],["11/30",1331.47],["12/01",1323.98],["12/02",1327.48],["12/03",1319.11]],caption:"서울 15:30 기준가"},
 usdjpy:{group:"fx",label:"달러/엔",unit:"엔",series:[["11/27",159.281],["11/30",159.561],["12/01",159.611],["12/02",160.71],["12/03",160.873]],caption:"연준 H.10 · 최근 확인 5일"},
 cpimo:{group:"economy",label:"미국 CPI",unit:"%",series:[["4월",0.6],["5월",0.5],["6월",-0.4],["7월",0.1],["8월",0.4],["9월",0.6],["10월",0.4]],caption:"월간 발표 · 전월 대비"},
 kospi:{group:"index",label:"코스피",unit:"",series:[["11/20",4869.96],["11/23",4708.54],["11/24",5006.0298],["11/25",4697.5098],["11/26",4711.21],["11/27",4915.6802],["11/30",5221.1699],["12/01",5284.5801],["12/02",5348.8599],["12/03",5529.2402]],caption:"국내 정규장 종가"},
 kosdaq:{group:"index",label:"코스닥",unit:"",series:[["11/20",645.68],["11/23",635.45],["11/24",665.88],["11/25",650.64],["11/26",655.71],["11/27",708.99],["11/30",736.55],["12/01",731.72],["12/02",732.2],["12/03",752.66]],caption:"국내 정규장 종가"},
 dji:{group:"index",label:"다우존스",unit:"",series:[["11/18",50198.1719],["11/19",49097.0586],["11/20",48147.3281],["11/23",49595.3086],["11/24",50018.6992],["11/25",50182.9492],["11/27",50774.9414],["11/30",50823.7305],["12/01",50935.3281],["12/02",51257.3203]],caption:"미국 정규장 종가"},
 spx:{group:"index",label:"S&P 500",unit:"",series:[["11/18",7323.6299],["11/19",7175.8301],["11/20",6910.3901],["11/23",7237.1699],["11/24",7201.0898],["11/25",7182.7798],["11/27",7297.4902],["11/30",7344.73],["12/01",7404.2002],["12/02",7401.2598]],caption:"미국 정규장 종가"},
 ixic:{group:"index",label:"나스닥 종합",unit:"",series:[["11/18",24429.8809],["11/19",23879.1992],["11/20",22617.7305],["11/23",24089.5605],["11/24",23733.5391],["11/25",23585.8008],["11/27",24129.5],["11/30",24479.2109],["12/01",24800.0508],["12/02",24689.0117]],caption:"미국 정규장 종가"}
};
const heroes={Macro:["us2y","us10y","usdkrw","usdjpy","cpimo"],Stocks:["kospi","kosdaq","dji","spx","ixic"]};
const heroBasis={"us2y":["2026-11-30T15:30:00-05:00","11/30 15:30경 미 동부"],"us10y":["2026-11-30T15:30:00-05:00","11/30 15:30경 미 동부"],"usdkrw":["2026-12-03T15:30:00+09:00","12/03 15:30 한국"],"usdjpy":["2026-12-03T12:00:00-05:00","12/03 12:00 미 동부"],"cpimo":["2026-11-10T08:30:00-05:00","10월분 · 11/10 08:30 미 동부 발표"],"kospi":["2026-12-03T15:30:00+09:00","12/03 15:30 한국"],"kosdaq":["2026-12-03T15:30:00+09:00","12/03 15:30 한국"],"dji":["2026-12-02T16:00:00-05:00","12/02 16:00 미 동부"],"spx":["2026-12-02T16:00:00-05:00","12/02 16:00 미 동부"],"ixic":["2026-12-02T16:00:00-05:00","12/02 16:00 미 동부"]};
const svgNS="http://www.w3.org/2000/svg";
function spark(trend){
 const svg=document.createElementNS(svgNS,"svg");
 svg.setAttribute("viewBox","0 0 160 52");
 svg.setAttribute("role","img");
 svg.setAttribute("aria-label",trend.label+" "+trend.series.map(([d,n])=>d+" "+n+trend.unit).join(" · "));
 svg.setAttribute("class","terminal-spark");
 function mark(tag,attrs){const e=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));svg.append(e);}
 const data=trend.series.map(r=>r[1]),lo=Math.min(...data),hi=Math.max(...data);
 const x=i=>7+i*146/(data.length-1),pos=v=>hi===lo?26:44-(v-lo)*36/(hi-lo);
 const points=data.map((n,i)=>x(i)+","+pos(n)).join(" ");
 const direction=data.at(-1)-data.at(-2),color=direction<0?"#195fc2":direction>0?"#a42b3a":"#566d85";
 mark("line",{x1:7,x2:153,y1:26,y2:26,stroke:"#dae5f1","stroke-dasharray":"3 4"});
 mark("polygon",{points:"7,48 "+points+" 153,48",fill:color,opacity:".09"});
 mark("polyline",{points,fill:"none",stroke:color,"stroke-width":2.5,"stroke-linecap":"round","stroke-linejoin":"round"});
 for(let i=0;i<data.length;i++)mark("circle",{cx:x(i),cy:pos(data[i]),r:i===data.length-1?3.5:2,fill:color});
 return svg;
}
function highlights(side,inOverview=false){
 const wrap=h("section","","terminal-highlights"),head=h("div","","terminal-highlights-head");
 const label=side==="Macro"?"매크로":"주식";
 const title=h("h3",inOverview?label+" · 밤사이 큰 변화 5개":"밤사이 큰 변화 5개");
 title.id=(inOverview?"overview-terminalHighlights":"terminalHighlights")+side;wrap.setAttribute("aria-labelledby",title.id);
 const note=side==="Macro"?"금리 → 환율 → 물가 순서. 종가와 월간 발표는 각 카드의 기준일이 다릅니다.":"국내 마감 → 미국 마감 순서. 각 그래프는 전 거래일과 최신 종가를 비교합니다.";
 head.append(title,h("p",note,"terminal-highlight-intro"));wrap.append(head);
 const cards=h("div","","terminal-hero");
 for(const code of heroes[side]){
  const trend=trends[code],v=values[code],box=h("button","","terminal-hero-card");
  box.type="button";box.setAttribute("aria-label",trend.label+" "+v.val+" "+v.change+" · "+groups[trend.group][0]+" 상세 보기");
  const summary=h("span","","terminal-hero-quote");
  const badge=code==="cpimo"?change(signed(trend.series.at(-1)[1]-trend.series.at(-2)[1],1,"%p")):change(v.change);
  summary.append(h("strong",v.val),badge);
  const range=h("span","","terminal-chart-range");
  range.append(h("span",trend.series[0][0]),h("span",trend.series.at(-1)[0]));
  const [instant,basisLabel]=heroBasis[code],time=h("time","("+basisLabel+")"),caption=h("span",trend.caption+" ","terminal-chart-caption");
  time.dateTime=instant;caption.append(time);
  box.append(h("span",trend.label,"terminal-hero-label"),summary,spark(trend),range,caption);
  box.onclick=()=>{
   if(toolkit.capable(code)){toolkit.show(code,trend.label);return;}
   const destination=$("terminalGroup"+side+trend.group);if(!destination)return;
   if(inOverview)$("market"+side).click();
   destination.open=true;
   destination.querySelector("summary")?.focus({preventScroll:true});
   destination.scrollIntoView({block:"start",behavior:"auto"});
  };
  cards.append(box);
 }
 wrap.append(cards);return wrap;
}

function sourceLink(k){const [label,url]=source[k],a=h("a",label);a.href=url;a.rel="noopener noreferrer";a.target="_blank";return a}
function change(x){return h("span",x, "terminal-change "+(x.startsWith("+")?"positive":x.startsWith("−")?"negative":"neutral"))}
function cell(tag,t){const e=h(tag,t);if(tag==="th")e.scope="col";return e}
function table(items,side){
 const t=h("table","","terminal-table"),head=h("thead"),tr=h("tr"),body=h("tbody");
 for(const v of ["지표","수치","변화 기준","관측일 · 출처"])tr.append(cell("th",v));
 head.append(tr);t.append(head,body);
 for(const item of items){
  const v=values[item.code],row=h("tr"),name=h("th"),line=h("div","","morning-inline-title");
  name.scope="row";line.append(h("span",item.name),toolkit.actions(item.code,item.name,side));name.append(line);
  if(item.symbol&&!/^[\^]|=/.test(item.symbol))name.append(h("small",item.symbol,"terminal-symbol"));

  const val=h("td",v?.val??"","terminal-value"),delta=h("td"),meta=h("td","","terminal-source");
  if(v){delta.append(change(v.change));meta.append(h("span",v.d),sourceLink(v.k));if(item.code==="kr_us_gap10")meta.append(sourceLink("us"));if(item.code==="hyg_ief"||item.code==="lqd_ief")meta.append(sourceLink("ief"));if(item.code==="sox")meta.append(sourceLink("soxClose"));if(v.k==="bea")meta.append(sourceLink("beaPrevious"));if(item.code==="btc_krw")meta.append(sourceLink("fxkr"));if(v.note)meta.append(h("small",v.note,"morning-meta"));}
  else if(toolkit.capable(item.code)){
   val.append(h("span","원본 차트에서 확인"));
   delta.textContent="등락 수치 미확인";meta.textContent="자체 시계열 미연결";
  }
  else{val.textContent="—";delta.textContent="미연결";meta.textContent=item.code==="kr_us_gap10"?"동일 기준일 값 필요":"공개용 시계열 미연결";}
  row.append(name,val,delta,meta);body.append(row);
 }
 return t;
}
function graph(){
 const box=h("figure","","terminal-curve"),cap=h("figcaption","미 국채 2년·10년: 최근 5거래일");box.append(cap);
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 420 120");svg.setAttribute("role","img");svg.setAttribute("aria-label","2년물 "+y.map(r=>r[1]).join(", ")+"%; 10년물 "+y.map(r=>r[2]).join(", ")+"%");
 function item(tag,attrs,text){const node=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text)node.textContent=text;svg.append(node)}
 const f=v=>91-(v-4.55)*176;
 for(const n of [4.6,4.8,5]){item("line",{x1:43,y1:f(n),x2:395,y2:f(n),stroke:"#dce4e9"});item("text",{x:3,y:f(n)+4,fill:"#536c83","font-size":12},n.toFixed(1)+"%");}
 for(const [j,r] of y.entries())item("text",{x:43+j*88,y:110,"text-anchor":"middle","font-size":12,fill:"#536c83"},r[0]);
 for(const [i,c] of [[1,"#26878b"],[2,"#1258ce"]]){item("polyline",{points:y.map((r,j)=>`${43+j*88},${f(r[i])}`).join(" "),fill:"none",stroke:c,"stroke-width":3,"stroke-linejoin":"round"});for(const [j,r] of y.entries())item("circle",{cx:43+j*88,cy:f(r[i]),r:3,fill:c});}
 box.append(svg,h("div","2년 • 청록　 10년 • 파랑","terminal-chart-legend"));return box;
}
function render(root,side,list){
 const all=layouts[side].flatMap(g=>list.filter(x=>x.group===g));
 const accessible=all.filter(x=>toolkit.capable(x.code)||Object.hasOwn(values,x.code)).length;
 const info=h("p","수치 또는 차트 "+accessible+"/"+all.length+"개 · 마감 스냅샷과 외부 차트의 기준은 다를 수 있습니다.","terminal-info");
 const picker=h("div","","terminal-picker"),btnAll=h("button","전체 지표"),btnVerified=h("button","수치만 보기"),results=h("div","","terminal-results");
 for(const b of [btnAll,btnVerified]){b.type="button";picker.append(b);}
 function update(verified) {
  btnAll.setAttribute("aria-pressed",String(!verified));btnVerified.setAttribute("aria-pressed",String(verified));results.replaceChildren();
  for(const key of layouts[side]){
   const [label,copy]=groups[key],full=list.filter(x=>x.group===key).sort((a,b)=>(a.order??100)-(b.order??100)),items=verified?full.filter(x=>values[x.code]):full,displayed=full.filter(x=>values[x.code]).length;
   if(!items.length)continue;
   const block=h("details","","terminal-group");
   block.id="terminalGroup"+side+key;
   block.open=displayed>0||side==="Stocks";
   const head=h("summary",label);head.append(h("span",`${full.filter(x=>values[x.code]||toolkit.capable(x.code)).length}/${full.length} 연결`,"terminal-count"));block.append(head,h("p",copy,"terminal-group-copy"),table(items,side));
   if(key==="rates")block.append(graph());
   results.append(block);
  }
 }
 btnAll.onclick=()=>update(false);btnVerified.onclick=()=>update(true);update(false);
 root.append(highlights(side));
 if(side==="Macro"){const morning=$("morningInventory");if(morning)root.append(morning);root.append(h("h3","HS터미널 추가 지표","terminal-supplement-title"));}
 root.append(info,picker,results,h("p","관측일이 다른 수치를 같은 날로 합치지 않았습니다. 미연결은 0이 아닙니다. ETF는 현물·선물과, 기업 주가는 CDS와 구분합니다.","terminal-note"));
}
function flowGraph(rows,lines,unit,{floor,ceiling,monthly=false,digits=2}={}){
 const graph=document.createElementNS(svgNS,"svg"),W=760,H=205,L=55,R=20,T=14,B=27;
 graph.setAttribute("viewBox","0 0 "+W+" "+H);graph.setAttribute("role","img");graph.setAttribute("class","terminal-flow-svg");
 const pts=rows.flatMap(r=>r.slice(1)).filter(Number.isFinite),low=Math.min(...pts),high=Math.max(...pts),pad=Math.max((high-low)*.12,.001);
 const min=floor??low-pad,max=ceiling??high+pad,day=v=>Date.parse(v+"T00:00:00Z");
 const x=i=>L+(W-L-R)*((day(rows[i][0])-day(rows[0][0]))/(day(rows.at(-1)[0])-day(rows[0][0]))),y=v=>T+(H-T-B)*(max-v)/(max-min);
 const stamp=d=>monthly?d.slice(0,7).replace("-","/"):d.slice(5).replace("-","/"),tail=rows.at(-1);
 graph.setAttribute("aria-label",stamp(rows[0][0])+"부터 "+stamp(tail[0])+" · "+lines.map(([name],i)=>name+" "+fmt(tail[i+1],digits)+" "+unit).join(" · "));
 function mark(tag,attrs,value){
  const node=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(value)node.textContent=value;graph.append(node);return node;
 }
 for(let j=0;j<=3;j++){const v=min+(max-min)*j/3,Y=y(v);mark("line",{x1:L,x2:W-R,y1:Y,y2:Y,stroke:"#dae5ef"});mark("text",{x:L-7,y:Y+4,"text-anchor":"end",fill:"#4c657c","font-size":11},fmt(v,digits));}
 const ticks=[0,Math.floor((rows.length-1)/2),rows.length-1];
 ticks.forEach(i=>mark("text",{x:x(i),y:H-8,"text-anchor":i===0?"start":i===rows.length-1?"end":"middle",fill:"#4c657c","font-size":11},stamp(rows[i][0])));
 for(const [j,[name,color]] of lines.entries()){
  mark("polyline",{points:rows.map((r,i)=>x(i)+","+y(r[j+1])).join(" "),fill:"none",stroke:color,"stroke-width":2.2,"stroke-linecap":"round","stroke-linejoin":"round","vector-effect":"non-scaling-stroke"});
  const cx=x(rows.length-1),cy=y(tail[j+1]);
  mark("circle",{cx,cy,r:4.6,fill:"none",stroke:color,"stroke-width":1.3,class:"terminal-flow-pulse","aria-hidden":"true","vector-effect":"non-scaling-stroke"});
  mark("circle",{cx,cy,r:3.8,fill:color,class:"terminal-flow-endpoint"});
 }
 return graph;
}
function marketFlow(){
 const root=h("section","","terminal-highlights terminal-market-flow");root.id="overviewMarketFlow";
 const title=h("h3","시장 흐름 이어보기");title.id="overviewMarketFlowTitle";root.setAttribute("aria-labelledby",title.id);
 const head=h("div","","terminal-highlights-head");head.append(title);root.append(head);
 const treasury="https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve&field_tdr_date_value_month=202611";
 const real="https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_real_yield_curve&field_tdr_date_value_month=202611";
 const copy=[
 ["credit","신용스프레드","연준 연구진 GZ 회사채 스프레드 · 월별. ICE 하이일드 OAS와는 다른 지표입니다.",[["연준 · GZ 원자료","https://www.federalreserve.gov/econres/notes/feds-notes/ebp_csv.csv"],["FRED · 하이일드 OAS","https://fred.stlouisfed.org/series/BAMLH0A0HYM2"]]],
 ["vix","VIX","Cboe VIX 일별 종가 · 11/27까지 FRED(VIXCLS), 11/30은 Cboe 공식 마감값. © Chicago Board Options Exchange. 모닝효 저장값 23.31pt는 11/30 시가로, 종가 추이에는 연결하지 않았습니다.",[["FRED · 일별 종가","https://fred.stlouisfed.org/series/VIXCLS"],["Cboe · 공식 시세","https://www.cboe.com/data/quotes/vix/multiple"]]],
 ["fear","공포·탐욕 지수","미국 주식시장 심리(0~100) · FearGreedChart의 별도 산식으로 CNN 수치와 다릅니다.",[["FearGreedChart · 일별 기록","https://feargreedchart.com/history"],["CNN · 공식 지수","https://www.cnn.com/markets/fear-and-greed"]]],
 ["rates","미국 10년 금리 구성별 움직임","명목금리와 TIPS 실질금리의 차이는 손익분기 인플레이션의 근사치입니다.",[["미 재무부 · 명목금리",treasury],["미 재무부 · 실질금리",real]]],
 ["breadth","시장 내부 흐름 · RSP/SPY","같은 미국 거래일의 RSP 종가 ÷ SPY 종가. 오르면 동일가중이 상대적으로 강하다는 뜻입니다.",[["RSP 종가 이력","https://stockanalysis.com/etf/rsp/history/"],["SPY 종가 이력","https://stockanalysis.com/etf/spy/history/"]]]
 ];
 const slots={};
 const defs={
  credit:{lines:[["회사채 스프레드","#a42b3a"]],unit:"%p",monthly:true},
  vix:{lines:[["VIX 종가","#195fc2"]],unit:"pt",digits:2},
  fear:{lines:[["공포·탐욕","#8561a2"]],unit:"점",floor:0,ceiling:100,digits:0},
  rates:{lines:[["명목금리","#1c4d81"],["실질금리","#21838b"],["손익분기 인플레이션","#b05a24"]],unit:"%",digits:2},
  breadth:{lines:[["RSP/SPY","#195fc2"]],unit:"배",digits:4}
 };
 for(const [id,name,note,links] of copy){
  const card=h("article","","morning-asset-card terminal-flow-card"),value=h("strong","","morning-number"),plot=h("div","","terminal-flow-plot"),foot=h("div","","morning-card-links");
  card.dataset.flow=id;slots[id]={plot,value};
  const title=h("h4",name,"morning-inline-title");
  if(toolkit.capable(id)){
   const head=h("div","","terminal-flow-card-head");
   const btn=h("button","일봉차트로 확인","terminal-flow-chart-btn");
   btn.onclick=()=>toolkit.show(id,name);
   head.append(title,btn);
   card.append(head,value,plot,h("p",note,"morning-meta"));
  }else{
   card.append(title,value,plot,h("p",note,"morning-meta"));
  }
  for(const [label,url] of links){const a=h("a",label);a.href=url;a.target="_blank";a.rel="noopener noreferrer";foot.append(a);}
  card.append(foot);root.append(card);
 }
 function draw(id,rows){
  const {plot,value}=slots[id],{lines,unit,...opt}=defs[id];if(!Array.isArray(rows)||rows.length<2){plot.textContent="시계열을 불러오지 못했습니다. 아래 출처를 확인해 주세요.";return;}
  const tail=rows.at(-1);
  value.textContent=id==="rates"?fmt(tail[1],2)+"% = "+fmt(tail[2],2)+"% + "+fmt(tail[3],2)+"%p":fmt(tail[1],opt.digits??2)+unit;
  const legend=h("div","","terminal-flow-legend");
  for(const [i,[name,color]] of lines.entries()){const label=h("span",name+" "+fmt(tail[i+1],opt.digits??2)+(id==="rates"&&i===2?"%p":unit));label.style.borderColor=color;legend.append(label);}
  if(id==="vix"){
   const prior=rows.at(-2),cutoff=new Date(Date.parse(tail[0]+"T00:00:00Z")-7*86400000).toISOString().slice(0,10),week=rows.findLast(row=>row[0]<=cutoff);
   legend.append(h("span","전 관측일 대비 "+signed(tail[1]-prior[1],2,unit)));
   if(week)legend.append(h("span","1주 전 대비 "+signed(tail[1]-week[1],2,unit)));
  }
  legend.append(h("span",id==="credit"?tail[0].slice(0,7)+" 기준":tail[0]+" 기준"));
  plot.replaceChildren(flowGraph(rows,lines,unit,opt),legend);
 }
 const flowIds=["credit","vix","fear","rates","breadth"];
 fetch("data/market-flow.json?v=20261203a").then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{for(const id of flowIds)draw(id,data[id]);}).catch(()=>{for(const id of flowIds)draw(id);});
 return root;
}
$("terminalOverviewHighlights")?.append(...["Macro","Stocks"].map(side=>highlights(side,true)),marketFlow());
try{
 const r=await fetch("data/market-indicators.json");if(!r.ok)throw Error("registry");
 const list=await r.json();for(const side of Object.keys(layouts))render($("terminal"+side),side,list);
}catch{
 for(const side of Object.keys(layouts))$("terminal"+side).append(h("p","시장 지표를 불러오지 못했습니다. 새로고침해 주세요.","terminal-note"));
}
})();

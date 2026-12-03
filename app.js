(async()=>{
const $=id=>document.getElementById(id);
const files=['data/articles-13.json?v=20261203c',...Array.from({length:12},(_,i)=>`data/articles-${String(i+1).padStart(2,'0')}.json`)];
$('resultCount').textContent='콘텐츠를 불러오고 있습니다…';
const [data,config,answers]=await Promise.all([Promise.all(files.map(async file=>{const r=await fetch(file);if(!r.ok)throw new Error('콘텐츠를 불러오지 못했습니다.');return r.json()})).then(chunks=>chunks.flat()),fetch('config.json').then(r=>{if(!r.ok)throw new Error('분류를 불러오지 못했습니다.');return r.json()}),fetch('answers.json').then(r=>r.ok?r.json():[]).catch(()=>[])]);
window.loungeMarket?.setArticles(data);
const {themeNames,aliases}=config;let theme='전체 콘텐츠',mode='list',page=1;const pageSize=24;
const byId=new Map(data.map(d=>[d.id,d]));
// Only known topic names and generic overview requests use a prepared answer.
// Dates and specific questions remain ordinary archive searches.
const normalize=s=>String(s).normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'').trim();
const answerByQuery=new Map(answers.flatMap(a=>a.queries.map(q=>[normalize(q),a])));
function findAnswer(query){const q=normalize(query);return answerByQuery.get(q)||answerByQuery.get(q.replace(/(?:최근이슈|핵심요약|핵심답변|요약|전망|이슈)$/,''))}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isTheme=(d,t)=>t==='전체 콘텐츠'||d.themes.includes(t);
const searchText=new Map(data.map(d=>[d.id,[d.title,d.summary,...d.keyPoints,d.kind,...d.themes,...d.stocks,...d.keywords,...d.stocks.flatMap(s=>aliases[s]||[])].join(' ').toLocaleLowerCase()]));
const termFrequency=new Map();for(const d of data)for(const t of new Set([...d.stocks,...d.keywords]))termFrequency.set(t,(termFrequency.get(t)||0)+1);
const counts=new Map(themeNames.map(t=>[t,data.filter(d=>isTheme(d,t)).length]));
$('stock').innerHTML='<option value="">모든 종목</option>'+[...new Set(data.flatMap(d=>d.stocks))].sort().map(s=>`<option>${esc(s)}</option>`).join('');
$('year').innerHTML='<option value="">전체 기간</option>'+[...new Set(data.map(d=>d.date.slice(0,4)))].sort().reverse().map(y=>`<option>${y}</option>`).join('');
$('coverage').textContent=`${data.length.toLocaleString()}개 콘텐츠 · ${data.at(-1).date} ~ ${data[0].date}`;
$('answerLibraryCount').textContent=`핵심 답변 주제 ${answers.length}개`;
$('answerTopics').innerHTML=answers.map(a=>`<button data-answer="${esc(a.topic)}">${esc(a.topic)}</button>`).join('');
function chooseTheme(t){theme=t;page=1;render()}
function setMode(m){mode=m;page=1;render()}
function sourceLink(d,small=false){return `<a class="naver-link${small?' small':''}" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(d.title)} — 네프콘에서 전문 보기">네프콘에서 전문 보기 <span aria-hidden="true">↗</span></a>`}
function tags(d){return [...d.themes,...d.stocks].slice(0,6).map(t=>`<button data-tag="${esc(t)}">${esc(t)}</button>`).join('')}
function getArchiveBrief(d){return ['source-required','public-summary'].includes(d.summaryMethod)?window.loungeMarket?.getBrief(d):null}
function archivePoints(points){return points?.length?`<h3>핵심 내용</h3><ul class="key-points">${points.map(point=>`<li>${esc(point)}</li>`).join('')}</ul>`:''}
function card(d){
 const brief=getArchiveBrief(d),confirmed=d.summaryMethod==='extractive'||!!brief;
 return `<article class="card"><div class="meta"><span class="kind">${esc(d.kind)}</span><time datetime="${d.date}">${d.date.replaceAll('-','. ')}</time></div><button class="title" data-id="${d.id}">${esc(d.title)}</button><div class="tags">${tags(d)}</div><section class="archive-preview"><h3>${confirmed?'짧은 요약':'원문 안내'}</h3>${brief?`<span class="market-basis">${esc(brief.basis)}</span>`:''}<p>${esc(brief?.summary??d.summary)}</p>${archivePoints(brief?.points??d.keyPoints)}</section><div class="card-footer"><button class="detail-btn" data-id="${d.id}">${confirmed?'요약·관련 글 보기':'글 정보·관련 글 보기'}</button>${sourceLink(d,true)}</div></article>`;
}
function renderAnswer(answer,rows){
 const visibleIds=new Set(rows.map(d=>d.id));
 const show=answer&&answer.themes.includes(theme)&&(!$('stock').value||answer.stocks?.includes($('stock').value))&&answer.sources.every(id=>byId.has(id)&&visibleIds.has(id));
 $('answerPanel').hidden=!show;$('relatedHeading').hidden=!show;
 const searching=!!$('query').value.trim()||!!$('stock').value;
 $('answerNotice').hidden=!!show||!searching;
 $('answerNotice').textContent=show||!searching?'':answer?'현재 필터에는 이 핵심 답변의 근거 글이 모두 포함되지 않습니다. 아래에서 해당 기간·주제의 글을 살펴보거나 필터를 초기화해 주세요.':'이 검색어의 핵심 답변은 아직 준비되지 않았습니다. 아래 관련 콘텐츠를 살펴보거나 준비된 답변 주제를 선택해 주세요.';
 if(!show){$('answerPanel').innerHTML='';return}
 const date=s=>s.replaceAll('-','.');
 const citations=ids=>`<span class="answer-citations">${ids.map(id=>{const d=byId.get(id);return `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer" aria-label="근거 ${answer.sources.indexOf(id)+1}: ${esc(d.title)} — 네프콘에서 전문 보기">${answer.sources.indexOf(id)+1}</a>`}).join('')}</span>`;
 $('answerPanel').innerHTML=`<div class="answer-meta"><span class="answer-label">AI 핵심 답변 · ${esc(answer.topic)}</span><span>콘텐츠 기준 <time datetime="${answer.asOf}">${date(answer.asOf)}</time></span></div><p class="answer-prepared">콘텐츠 기반으로 미리 정리한 답변 · 실시간 생성 아님</p><h2 id="answerTitle">${esc(answer.headline)}</h2><p class="answer-summary">${esc(answer.summary)} ${citations(answer.summarySources)}</p><ol class="answer-points">${answer.points.map((p,i)=>`<li><span class="answer-point-label">0${i+1} · ${esc(p.label)}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)} ${citations(p.sources)}</p></li>`).join('')}</ol><details class="answer-sources"><summary>답변의 근거 ${answer.sources.length}개 글 <span>${date(answer.periodFrom)} — ${date(answer.asOf)}</span></summary><ol>${answer.sources.map(id=>{const d=byId.get(id);return `<li><time datetime="${d.date}">${date(d.date)}</time><a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.title)}<span>네프콘에서 전문 보기 ↗</span></a></li>`}).join('')}</ol></details><p class="answer-note">${esc(answer.note)}</p><div class="answer-related"><span>이어서 살펴볼 키워드</span>${answer.relatedQueries.map(q=>`<button data-answer="${esc(q)}">${esc(q)} →</button>`).join('')}</div>`;
}
function topicNavigation(){
 const selected=theme==='전체 콘텐츠'?'AI·반도체':theme;
 $('topicTitle').textContent=selected==='기타'?'관심 키워드로 더 찾아보세요':`${selected}, 어떤 이야기가 이어졌을까?`;
 $('topicIntro').textContent=theme==='전체 콘텐츠'?'주제를 고르면 이전 글부터 최근 글까지 연결해 볼 수 있습니다.':'같은 주제를 다룬 글을 발행일 순서로 읽어보세요.';
 $('spotlight').textContent=`${selected==='기타'?'전체 글':selected} 시간순 보기`;
 const related=themeNames.filter(t=>!['전체 콘텐츠','기타',selected].includes(t)).map(t=>({t,n:data.filter(d=>d.themes.includes(selected)&&d.themes.includes(t)).length})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n).slice(0,3);
 $('connectedTopics').innerHTML=related.length?'<span>함께 다뤄진 주제</span>'+related.map(({t})=>`<button data-theme="${t}">${t} <span aria-hidden="true">→</span></button>`).join(''):'';
}
function render(){
 $('themes').innerHTML=themeNames.map(t=>`<button class="theme ${theme===t?'active':''}" aria-pressed="${theme===t}" data-theme="${t}"><span>${t}</span><span class="count">${counts.get(t)}</span></button>`).join('');
 const query=$('query').value.trim().toLocaleLowerCase();
 const answer=query?findAnswer(query):answers.find(a=>a.stocks?.includes($('stock').value));
 const terms=query.split(/\s+/).filter(Boolean);
 const sourceIds=new Set(answer?.sources||[]);
 const topicMatches=d=>sourceIds.has(d.id)||(answer.searchTerms||[answer.searchTerm]).some(t=>searchText.get(d.id).includes(t.toLocaleLowerCase()))||(answer.stocks||[]).some(s=>d.stocks.includes(s));
 let rows=data.filter(d=>{
  const cited=sourceIds.has(d.id);
  const themeMatch=isTheme(d,theme)||(cited&&answer.themes.includes(theme));
  const stockMatch=!$('stock').value||d.stocks.includes($('stock').value)||(cited&&answer.stocks?.includes($('stock').value));
  return themeMatch&&stockMatch&&(!$('year').value||d.date.startsWith($('year').value))&&(answer?topicMatches(d):terms.every(t=>searchText.get(d.id).includes(t)));
 });
 const normPub=s=>{const m=s&&s.match(/^(\d{4})[.\-](\d{2})[.\-](\d{2})[. ]*(\d{2}:\d{2})?/);return m?`${m[1]}-${m[2]}-${m[3]} ${m[4]||'00:00'}`:'0000-00-00 00:00';};rows.sort((a,b)=>($('sort').value==='old'?1:-1)*normPub(a.publishedAt).localeCompare(normPub(b.publishedAt)));
 renderAnswer(answer,rows);$('topicFeature').hidden=terms.length>0||!!$('stock').value;
 $('resultCount').innerHTML=`${esc(theme)} <strong>${rows.length.toLocaleString()}</strong>개${terms.length?' · “'+esc($('query').value.trim())+'”':''}`;
 for(const [id,m] of [['listTab','list'],['timeTab','time']]){$(id).classList.toggle('active',mode===m);$(id).setAttribute('aria-pressed',mode===m)}
 $('sort').hidden=false;$('timeNote').hidden=mode!=='time';$('results').className=mode==='time'?'timeline':'cards';
 $('timeNote').textContent=`선택한 주제의 글을 ${$('sort').value==='old'?'오래된순':'최신순'}으로 보여줍니다. 각 글의 요약을 확인하고 네프콘 원문으로 이어 읽어보세요.`;
 const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.max(1,Math.min(page,pages));
 $('pagination').innerHTML=rows.length?`<button class="page-button" data-page="${page-1}" ${page===1?'disabled':''}>← 이전</button><span>${page} / ${pages}</span><button class="page-button" data-page="${page+1}" ${page===pages?'disabled':''}>다음 →</button>`:'';
 if(!rows.length)$('results').innerHTML='<div class="empty"><b>조건에 맞는 콘텐츠가 없습니다</b><p>검색어를 짧게 입력하거나 종목·기간 필터를 풀어보세요.</p><button class="primary" data-reset>전체 콘텐츠 보기</button></div>';
 else{let last='';$('results').innerHTML=rows.slice((page-1)*pageSize,page*pageSize).map(d=>{let label='';if(mode==='time'&&last!==d.date.slice(0,4)){last=d.date.slice(0,4);label=`<h2 class="year-label">${last}</h2>`}return label+card(d)}).join('')}
 topicNavigation();
}
function reset(){theme='전체 콘텐츠';page=1;$('query').value='';$('stock').value='';$('year').value='';$('sort').value='new';render()}
function openAnswer(topic){theme='전체 콘텐츠';page=1;$('query').value=topic;$('stock').value='';$('year').value='';$('sort').value='new';$('answerLibrary').open=false;render();$('answerPanel').scrollIntoView({block:'start',behavior:'smooth'})}
function relatedTo(d){
 const terms=new Set([...d.stocks,...d.keywords]);
 return data.filter(x=>x.id!==d.id).map(x=>{
  const shared=[...new Set([...x.stocks,...x.keywords])].filter(t=>terms.has(t));
  const commonThemes=x.themes.filter(t=>t!=='기타'&&d.themes.includes(t));
  let score=shared.reduce((n,t)=>n+Math.log(1+data.length/(termFrequency.get(t)||1))*(d.title.toLowerCase().includes(t.toLowerCase())?3:1),0);
  score+=commonThemes.length*.3;
  const labels=shared.sort((a,b)=>(termFrequency.get(a)||0)-(termFrequency.get(b)||0)).slice(0,2);
  return {x,score,reason:labels.length?labels.join(' · '):commonThemes.slice(0,2).join(' · ')};
 }).filter(v=>v.score>0&&v.reason).sort((a,b)=>b.score-a.score||b.x.date.localeCompare(a.x.date));
}
function relatedCard(v,label){return `<button class="related-card" data-id="${v.x.id}"><span class="related-meta">${esc(label||v.reason)} · ${v.x.date}</span><strong>${esc(v.x.title)}</strong><span>요약 보기 →</span></button>`}
function showDetail(id){
 const d=data.find(x=>x.id===id);if(!d)return;
 const brief=getArchiveBrief(d);
 const points=brief?.points??d.keyPoints;
 const ranked=relatedTo(d),same=ranked.filter(v=>v.x.themes.some(t=>t!=='기타'&&d.themes.includes(t)));
 const threshold=same[0]?.score*.45;
 const before=same.filter(v=>v.x.publishedAt<d.publishedAt&&v.score>=threshold).sort((a,b)=>b.x.publishedAt.localeCompare(a.x.publishedAt))[0];
 const after=same.filter(v=>v.x.publishedAt>d.publishedAt&&v.score>=threshold).sort((a,b)=>a.x.publishedAt.localeCompare(b.x.publishedAt))[0];
 const pathIds=new Set([before?.x.id,after?.x.id]);
 const related=ranked.filter(v=>!pathIds.has(v.x.id)).slice(0,4);
 $('detailBody').innerHTML=`<div class="dialog-label">${esc(d.kind)} · ${d.date}</div><h2 id="detailTitle">${esc(d.title)}</h2><div class="tags">${tags(d)}</div><section class="summary-panel"><span class="section-label">${d.summaryMethod==='extractive'||brief?'짧은 요약':'원문 안내'}</span>${brief?`<span class="market-basis">${esc(brief.basis)}</span>`:''}<p>${esc(brief?.summary??d.summary)}</p>${archivePoints(points)}</section><div class="source-action">${sourceLink(d)}<small>전문·영상은 네이버 프리미엄콘텐츠에서 이어집니다.</small></div><p class="summary-note">${d.summaryMethod==='extractive'?'원문 주요 문장을 자동 발췌했습니다. 발행 당시의 내용이며 전체 맥락은 원문에서 확인하세요.':brief?'네프콘 공개 정보에서 확인되는 범위로 정리했습니다. 본문·영상의 전체 맥락은 원문에서 확인하세요.':'텍스트가 짧거나 영상 중심인 콘텐츠입니다. 확인되지 않은 내용은 요약하지 않았습니다.'}</p>${before||after?'<h3>같은 주제로 이어 읽기</h3><div class="reading-path">'+(before?relatedCard(before,'앞선 이야기'):'')+(after?relatedCard(after,'이어지는 이야기'):'')+'</div>':''}${related.length?'<h3>함께 볼 만한 글</h3><div class="related-grid">'+related.map(v=>relatedCard(v)).join('')+'</div>':''}<p class="source-note">테마·종목과 관련 글은 키워드를 바탕으로 연결했습니다. 원문 열람은 네이버의 구독·공개 설정에 따릅니다.</p>`;
 if(!$('detail').open)$('detail').showModal();$('detail').scrollTop=0;
}
function followTag(t){if($('detail').open)$('detail').close();page=1;if(themeNames.includes(t))chooseTheme(t);else if([...$('stock').options].some(o=>o.value===t)){$('stock').value=t;render()}else{$('query').value=t;render()}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.theme)chooseTheme(b.dataset.theme);if(b.dataset.answer)openAnswer(b.dataset.answer);if(b.dataset.query){$('query').value=b.dataset.query;page=1;render()}if(b.dataset.id)showDetail(b.dataset.id);if(b.dataset.tag)followTag(b.dataset.tag);if(b.hasAttribute('data-reset'))reset();if(b.dataset.page&&!b.disabled){page=Number(b.dataset.page);render();$('resultCount').scrollIntoView({block:'start',behavior:'smooth'})}});
$('searchform').onsubmit=e=>{e.preventDefault();page=1;render()};$('query').oninput=()=>{page=1;render()};['stock','year','sort'].forEach(id=>$(id).onchange=()=>{page=1;render()});
$('reset').onclick=reset;$('listTab').onclick=()=>setMode('list');$('timeTab').onclick=()=>setMode('time');$('spotlight').onclick=()=>{if(theme==='전체 콘텐츠')theme='AI·반도체';$('query').value='';$('stock').value='';$('year').value='';setMode('time')};
$('close').onclick=()=>$('detail').close();$('detail').addEventListener('click',e=>{if(e.target===$('detail')){const r=$('detail').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('detail').close()}});
render();
})().catch(error=>{console.error(error);window.loungeMarket?.setArticles([]);document.getElementById('resultCount').textContent='자료를 불러오지 못했습니다. 페이지를 새로고침해주세요.'});

'use strict';
const $=id=>document.getElementById(id);
const pack=JSON.parse($('payload').textContent);
const {nodes,links,goals,sources,models=[],title,scope,input,layout,memo=''}=pack.data;
const byId=new Map(nodes.map(n=>[n.id,n]));
const idx=id=>nodes.findIndex(n=>n.id===id);
const relations=id=>[...links.filter(e=>e.from===id),...links.filter(e=>e.to===id)];
const num=n=>String(n).padStart(2,'0');
const groups=[...new Set(nodes.map(n=>n.group))];
const colors=['#234dc5','#00786d','#ad520e','#6942b0','#9c425c','#385575'];
const color=n=>colors[groups.indexOf(n.group)%colors.length];
const icons='box store horn card truck pin help chart book tool layers target check idea link code'.split(' ');
const flow=layout==='flow'&&nodes.length<=10&&nodes.every(n=>Array.from(n.name).reduce((k,v)=>k+(v.charCodeAt(0)<128 ? .57 : 1),0)<=(nodes.length>8?4:5.6));
const el=(tag,cls='',txt='')=>{const t=document.createElement(tag);if(cls)t.className=cls;t.textContent=txt;return t};
function button(cls,txt,fn){const b=el('button',cls,txt);b.onclick=fn;return b}
function press(b,v){b.setAttribute('aria-pressed',String(v))}
function icon(t){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','ic');svg.setAttribute('aria-hidden','true');
  const use=document.createElementNS(svg.namespaceURI,'use');use.setAttribute('href','#i-'+t);svg.append(use);return svg
}
function graphic(n){return n.icon?icon(icons.indexOf(n.icon)):el('span','',num(idx(n.id)+1))}
function refText(parent,txt,refs){
  parent.textContent=txt;
  for(const r of refs){
    const i=sources.findIndex(s=>s.id===r);
    const a=el('a','ref','['+(i+1)+']');a.title=sources[i].title;
    a.href='#source-'+i;a.setAttribute('aria-label','资料 '+(i+1)+' '+a.title);parent.append(a);
  }
}
const key='zhilu-v1-'+pack.key;
let stored=null,canStore=true;
try{stored=JSON.parse(localStorage.getItem(key))}catch{canStore=false}
const done=goals.map((g,i)=>g.steps.map((s,j)=>typeof stored?.done?.[i]?.[j]==='boolean'?stored.done[i][j]:!!s.done));
const answers=nodes.map((n,i)=>n.quiz.choices.includes(stored?.answers?.[i])?stored.answers[i]:null);
let goal=Number.isInteger(stored?.goal)&&goals[stored.goal]?stored.goal:0;
let active=byId.has(stored?.active)?stored.active:goals[goal].start;
let list=false,review=false,edge=0,qNo=idx(active),target,objectURL;
$('memo').value=typeof stored?.memo==='string'?stored.memo:memo;
function exportNotes(){
  const boxes=done.flat();let k=0;
  const path=pack.tasks.replace(/^- \[[ x]\]/gm,()=>'- ['+(boxes[k++]?'x':' ')+']');
  const log=answers.map((a,i)=>num(i+1)+' · '+nodes[i].name+'　'+(a===null?'未答':(a===nodes[i].quiz.answer?'答对':'待复习')+' · '+a));
  const quote=s=>s.split(/\r?\n/).map(l=>'> '+l.replace(/[\\\x60*_\[\]<>!~|]/g,'\\$&')).join('\n');
  const result=[pack.before,path,pack.after,'## 学习记录',quote('当前目标　'+goals[goal].name+'　上次查看　'+byId.get(active).name),log.map(quote).join('\n>\n'),'## 我的笔记',quote($('memo').value)].join('\n\n');
  if(objectURL)URL.revokeObjectURL(objectURL);
  objectURL=URL.createObjectURL(new Blob([result+'\n'],{type:'text/markdown;charset=utf-8'}));
  $('download').href=objectURL;
}
function persist(){
  if(canStore)try{localStorage.setItem(key,JSON.stringify({done,answers,memo:$('memo').value,goal,active}))}catch{canStore=false}
  $('storage').textContent=canStore?'进度保存在当前浏览器。换设备前请导出笔记。':'浏览器无法保存进度。请在关闭前导出笔记。';
}
$('download').download=title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').slice(0,80)+'-学习笔记.md';
$('download').href='#';$('download').addEventListener('click',exportNotes);
$('save').onclick=()=>$('download').click();
$('memo').addEventListener('input',persist);
$('subject').textContent=title;$('scope').textContent=scope;$('input').textContent='起点　'+input;
$('layout').textContent=layout==='flow'?'流程地图':'关系地图';
$('mob').textContent=layout==='flow'?'按编号看流程，点选环节查看解释。':'点选节点，查看它和其他模块的关系。';
sources.forEach((s,i)=>{
  const p=el('div','source');p.id='source-'+i;
  const t=el(s.url?'a':'b','','['+(i+1)+'] '+s.title);
  if(s.url){t.href=s.url;t.target='_blank';t.rel='noreferrer noopener'}
  p.append(t,el('span','',s.note+(s.date?' · '+s.date:'')));$('sources').append(p)
});
if(!sources.length)$('sources').append(el('p','hint','本图未附外部来源。'));
const station=[],row=[];
const choose=id=>{select(id);if(innerWidth<=880)$('detail').scrollIntoView({block:'nearest'})};
function mapButtons(n){
  const i=idx(n.id),b=button(flow?'station':'tile','',()=>choose(n.id));
  b.style.setProperty('--tone',color(n));b.style.setProperty('--hue',color(n));
  b.style.setProperty('--halo',color(n)+'20');
  const r=button('entry','',()=>choose(n.id));
  r.append(el('span','num',num(i+1)),el('em','',n.name),el('span','explain',n.quiz.q));
  for(const item of [b,r])item.setAttribute('aria-controls','detail');
  $('index').append(r);row.push(r);station.push(b);
}
nodes.forEach(mapButtons);
const board=$('board');
function drawFlow(){
  board.className='board';
  const count=nodes.length,top=count<4?count:Math.ceil(count/2),low=count-top;
  const pos=nodes.map((n,i)=>{
    const up=i<top,m=up?top:low;
    const x=m===1?380:Math.round((up?78:690)+(up?1:-1)*(i-(up?0:top))*570/(m-1));
    return [x,low===0?147:up?92:234]
  });
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','roads');svg.setAttribute('viewBox','0 0 760 328');svg.setAttribute('aria-hidden','true');board.append(svg);
  function shape(tag,attrs){
    const node=document.createElementNS(svg.namespaceURI,tag);
    for(const k in attrs)node.setAttribute(k,attrs[k]);svg.append(node);return node
  }
  function arrow(p,c,rate=.5){
    const len=p.getTotalLength(),pt=p.getPointAtLength(len*rate),d=p.getPointAtLength(len*rate+1);
    const theta=Math.atan2(d.y-pt.y,d.x-pt.x)*180/Math.PI;
    shape('circle',{cx:pt.x,cy:pt.y,r:9,fill:c});
    shape('path',{d:'M-2 -4.5 L2.5 0 -2 4.5',stroke:'#fff',fill:'none','stroke-width':2.4,'stroke-linecap':'round',transform:'translate('+pt.x+' '+pt.y+') rotate('+theta+')'})
  }
  const extra=[];
  for(const e of links){
    const i=idx(e.from),j=idx(e.to),[x,y]=pos[i],[a,b]=pos[j];
    const close=i===count-1&&j===0;
    if(j!==i+1&&!close){extra.push(e);continue}
    const c=close?color(nodes[i]):color(nodes[j]);
    const route=close&&!low?'M'+x+' '+y+' C'+x+' 299 '+a+' 299 '+a+' '+b:y===b?'M'+x+' '+y+' L'+a+' '+b:'M'+x+' '+y+' C'+x+' '+b+' '+a+' '+y+' '+a+' '+b;
    const p=shape('path',{d:route,fill:'none',stroke:c,'stroke-width':7.5,'stroke-linecap':'round'});
    arrow(p,c)
  }
  if(extra.length===1){
    const e=extra[0],[x,y]=pos[idx(e.from)],[a,b]=pos[idx(e.to)];
    const d='M'+x+' '+y+' Q'+x+' 173 '+(x+(a-x)*.23)+' 173 H'+(a+(x-a)*.23)+' Q'+a+' 173 '+a+' '+b;
    if(low&&Math.abs(a-x)>265){
      shape('path',{d,stroke:'#aa530f','stroke-width':2.3,'stroke-dasharray':'5 6',fill:'none'});
      const middle=(x+a)/2,short=e.label.length<=7?e.label:'跨环节联系';
      const w=short.length*15+48;
      shape('rect',{x:middle-w/2,y:158,width:w,height:30,rx:15,fill:'#fffaf3',stroke:'#ebcca8'});
      shape('text',{x:middle,y:178,'text-anchor':'middle','font-size':14,fill:'#95460a'}).textContent=(a<x?'← ':'')+short+(a>x?' →':'');
    }
  }
  nodes.forEach((n,i)=>{
    const b=station[i],disc=el('span','disc'),name=el('span','name',n.name);
    if(i>=top)b.classList.add('low');
    if(i===top-1||i===top)b.classList.add('end');
    if(i===count-1)b.classList.add('leftmost');
    disc.append(graphic(n));name.dataset.order=n.icon?num(i+1):'';
    b.style.setProperty('--x',pos[i][0]/7.6+'%');b.style.setProperty('--y',pos[i][1]/3.28+'%');
    b.append(disc,name,el('span','begin'));board.append(b)
  });
  for(const [i,g] of groups.entries()){
    const t=el('span'),line=el('i');line.style.setProperty('--tone',colors[i%colors.length]);t.append(line,g);$('legend').append(t)
  }
  if(svg.querySelector('[stroke-dasharray]')){const t=el('span','extra');t.append(el('i'),'跨环节联系');$('legend').append(t)}
}
function drawNetwork(){
  board.className='network';$('legend').hidden=true;
  for(const group of groups){
    const block=el('div','netgroup'),r=el('div','netrow');
    block.append(el('h3','',group),r);board.append(block);
    nodes.forEach((n,i)=>{
      if(n.group!==group)return;
      block.style.setProperty('--tone',color(n));
      const label=el('span','',n.name);label.append(el('small'));station[i].append(graphic(n),label);r.append(station[i]);
    })
  }
  const trail=el('div');trail.id='nettrail';board.append(trail)
}
if(flow)drawFlow();else drawNetwork();
function updateRows(){
  const g=goals[goal],here=byId.get(active);
  nodes.forEach((n,i)=>{
    const b=station[i],selected=n.id===active,isStart=n.id===g.start;
    const flag=g.flag||'从这里开始';
    press(b,selected);press(row[i],selected);
    b.setAttribute('aria-label',num(i+1)+' '+n.name+(isStart?'，'+flag:'')+(n.status?'，'+n.status:''));
    if(flow){
      const tag=b.querySelector('.begin');tag.hidden=!isStart;tag.textContent=flag
    }else{
      const e=links.find(l=>(l.from===active&&l.to===n.id)||(l.from===n.id&&l.to===active));
      const text=selected?'当前节点':e?(e.from===active?'→ '+e.label:e.label+' → 当前'):(isStart?flag:n.status||'');
      b.classList.toggle('related',!!e);b.querySelector('small').textContent=text;
    }
  });
  $('topic').textContent=here.name;
  if(here.status)$('topic').append(' ',el('span','tag',here.status));
  $('seq').textContent=num(idx(active)+1)+' / '+num(nodes.length);
  refText($('meaning'),here.meaning,here.refs);$('blind').textContent=here.blind;
  $('models').replaceChildren();
  for(const m of models.filter(m=>m.node===active)){
    const a=el('a','model',m.title+' ↗');a.href='./'+m.file;a.target='_blank';a.rel='noopener';$('models').append(a)
  }
  $('exercise').hidden=!(g.practice&&here.practice);
  $('exercise').replaceChildren(el('b','','练习　'),here.practice||'');
}
function showEdge(){
  const es=relations(active),e=es[edge],a=byId.get(e.from),b=byId.get(e.to);
  $('more').hidden=es.length<2;$('more').textContent='换一条 '+(edge+1)+'/'+es.length;
  $('pair').replaceChildren(a.name,icon('arrow'),b.name,el('small','',e.label));
  refText($('relation'),e.why,e.refs);
  if(!flow)$('nettrail').textContent=a.name+'　→　'+e.label+'　→　'+b.name;
  target=e.from===active?b:a;
  $('next').replaceChildren((target===b?'前往 · ':'回看 · ')+target.name,icon('arrow'));
}
function select(id,save=true){
  active=id;edge=0;$('pit').open=false;updateRows();showEdge();if(save)persist()
}
$('more').onclick=()=>{edge=(edge+1)%relations(active).length;showEdge()};
$('next').onclick=()=>choose(target.id);
function toggle(){
  $('mapArea').hidden=list;$('index').hidden=!list;
  $('toggle').replaceChildren(icon(list?'map':'list'),list?'返回地图':'查看清单')
}
$('toggle').onclick=()=>{list=!list;toggle()};
function count(){
  $('count').textContent='已完成 '+done[goal].filter(Boolean).length+' / '+done[goal].length
}
function tasks(){
  const g=goals[goal];$('steps').replaceChildren();
  const word=byId.get(g.start).name,at=g.lead.indexOf(word);
  if(at<0)$('lead').textContent=g.lead;
  else $('lead').replaceChildren(g.lead.slice(0,at),el('b','',word),g.lead.slice(at+word.length));
  $('hint').textContent=g.finish;
  [...$('goals').children].forEach((b,i)=>press(b,i===goal));
  g.steps.forEach((s,i)=>{
    const item=el('div','step'),head=el('h3','stepTitle'),label=el('label'),box=el('input');
    box.type='checkbox';box.checked=done[goal][i];
    box.onchange=()=>{done[goal][i]=box.checked;count();persist()};
    label.append(box,el('span','',s.title));head.append(el('span','when',s.when),label);
    const det=el('details');
    det.append(el('summary','','怎样算完成？'),el('p','',s.check),
      button('link','回看 · '+byId.get(s.node).name,()=>{select(s.node);$('detail').scrollIntoView({block:'center'})}));
    item.append(head,el('p','',s.task),det);$('steps').append(item);
  });count();
}
goals.forEach((g,i)=>$('goals').append(button('',g.name,()=>{goal=i;tasks();select(g.start)})));
$('goals').parentElement.hidden=goals.length===1;
function results(){
  let right=0,wrong=0;
  nodes.forEach((n,i)=>{
    const b=$('qnav').children[i],value=answers[i];
    let mark='';
    if(value!==null){if(value===n.quiz.answer){mark='✓';right++}else{mark='×';wrong++}}
    press(b,i===qNo);b.textContent=(i+1)+mark;
    b.setAttribute('aria-label',n.name+' '+(mark==='✓'?'正确':mark?'待复习':'未答'))
  });
  $('stats').textContent='共 '+nodes.length+' 题　·　答对 '+right+'　·　待复习 '+wrong+'　·　未答 '+(nodes.length-right-wrong);
  const q=nodes[qNo].quiz,chosen=answers[qNo],rightNow=q.answer===chosen;
  [...$('choices').children].forEach((b,i)=>{
    const option=q.choices[i];press(b,option===chosen);
    b.className=option===chosen?(rightNow?'right':'wrong'):'';
    b.textContent=String.fromCharCode(i+65)+'　'+option+(option===chosen?(rightNow?'  ✓':'  ×'):'')
  });
  $('feedback').className=chosen===null?'':rightNow?'right':'wrong';
  $('feedback').textContent=chosen===null?'':(rightNow?'答对了。':'再想想。正确答案是「'+q.answer+'」。')+q.why;
  $('forward').textContent=qNo<nodes.length-1?'下一题':wrong?'回顾错题':right<nodes.length?'继续答题':'回到地图';
}
function question(i){
  qNo=i;const n=nodes[i],q=n.quiz;
  $('studyTitle').textContent=title+' · 自测';
  $('qname').textContent=n.name;$('qnum').textContent=num(i+1)+' / '+num(nodes.length);
  $('question').textContent=q.q;$('reread').textContent='回看 · '+n.name;$('choices').replaceChildren();
  for(const opt of q.choices)$('choices').append(button('','',()=>{answers[i]=opt;results();persist()}));
  results()
}
function page(study,id=active){
  review=study;press($('home'),!study);press($('review'),study);
  $('demo').hidden=study;$('study').hidden=!study;
  $('bottom').textContent=study?'返回知识地图':'自测与笔记';
  if(study)question(idx(id));else select(id);
  $(study?'review':'home').focus({preventScroll:true});window.scrollTo(0,0);
}
nodes.forEach((n,i)=>$('qnav').append(button('',String(i+1),()=>question(i))));
$('forward').onclick=()=>{
  let i=qNo+1;
  if(i===nodes.length){
    i=nodes.findIndex((n,j)=>answers[j]!==null&&answers[j]!==n.quiz.answer);
    if(i<0)i=answers.indexOf(null);
    if(i<0){page(false);return}
  }
  question(i);$('qname').scrollIntoView({block:'nearest'})
};
$('reread').onclick=()=>{page(false,nodes[qNo].id);$('detail').scrollIntoView({block:'nearest'})};
$('review').onclick=$('quiz').onclick=()=>page(true);
$('home').onclick=$('return').onclick=()=>page(false);
$('bottom').onclick=()=>page(!review);
toggle();tasks();select(active);

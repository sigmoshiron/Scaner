// Hybrid Scanner (серверная версия для GitHub Actions). Node 18+.
import fs from 'fs';
const E=process.env,num=(v,d)=>+v||d;
const S={dep:num(E.DEP,6.01),risk:num(E.RISK,0.15),dir:+(E.DIR||0),vol:num(E.VOL,50),top:num(E.TOP,120)};
const f=x=>!isFinite(x)?'—':x>=100?x.toFixed(2):x>=1?x.toFixed(4):x.toPrecision(4);
async function tg(t){if(!E.TG_TOKEN||!E.TG_CHAT){console.log('[TG]',t);return true}
 try{const r=await fetch(`https://api.telegram.org/bot${E.TG_TOKEN}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:E.TG_CHAT,text:t})});return r.ok}catch(e){return false}}
let st0={ideas:[],down:false};try{st0=JSON.parse(fs.readFileSync('state.json','utf8'))}catch(e){}
const ID=st0.ideas||[];
const B='https://api.bybit.com/v5/market/';
async function api(p){for(let i=0;;i++){try{const r=await fetch(B+p,{signal:AbortSignal.timeout?AbortSignal.timeout(15000):undefined});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(j.retCode)throw Error(j.retMsg);return j.result}catch(e){if(i>=2)throw e;await new Promise(z=>setTimeout(z,800*(i+1)))}}}
const hint=m=>/Failed to fetch|NetworkError|Load failed|network/i.test(m||'')?'Нет связи с Bybit: открой файл в обычном Chrome/Safari (не во встроенном просмотрщике), проверь интернет и VPN.':/403|429|rate|limit/i.test(m||'')?'Bybit ограничил запросы или недоступен из твоей сети. Подожди минуту или включи VPN.':''

const kl=async(s,iv,n)=>(await api(`kline?category=linear&symbol=${s}&interval=${iv}&limit=${n}`)).list.reverse().map(x=>({t:+x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4],v:+x[5],q:+x[6]}));
async function pool(a,n,fn){const r=[];let i=0;await Promise.all(Array(n).fill(0).map(async()=>{while(i<a.length){const j=i++;r[j]=await fn(a[j],j)}}));return r}
const LOT={XRPUSDT:1,SOLUSDT:.01,ETHUSDT:.01,HYPEUSDT:.1,BTCUSDT:.001};
async function lotInfo(s){try{const f=(await api('instruments-info?category=linear&symbol='+s)).list[0].lotSizeFilter;return{min:+f.minOrderQty,step:+f.qtyStep}}catch(e){const v=LOT[s]||.001;return{min:v,step:v}}}

const TF=new Set('XAU XAG XPT XPD AAPL MSFT NVDA TSLA AMZN GOOGL GOOG META AMD INTC NFLX COIN MSTR HOOD PLTR SPY QQQ IWM DIA GLD SLV TLT ARKK MARA RIOT BABA UBER DIS PYPL SHOP CRCL SQ V MA JPM BAC WMT KO PEP XOM CVX PFE JNJ UNH'.split(' '));
async function tradfi(){let rows=[],c='',g=0;do{const r=await api('instruments-info?category=linear&limit=1000'+(c?'&cursor='+encodeURIComponent(c):''));rows.push(...r.list);c=r.nextPageCursor}while(c&&++g<6);
 return rows.filter(x=>x.status==='Trading'&&(TF.has(x.baseCoin)||/stock|tradfi|commod|forex|etf/i.test(x.symbolType||''))).map(x=>x.symbol)}
// ---- индикаторы
const ema=(a,n)=>{const k=2/(n+1);let e=a[0];return a.map(v=>e=v*k+e*(1-k))};
const sma=(a,n)=>a.map((_,i)=>i<n-1?NaN:a.slice(i-n+1,i+1).reduce((s,x)=>s+x,0)/n);
const rsi=(c,n=14)=>{let g=0,l=0;for(let i=1;i<=n;i++){const d=c[i]-c[i-1];d>0?g+=d:l-=d}g/=n;l/=n;for(let i=n+1;i<c.length;i++){const d=c[i]-c[i-1];g=(g*(n-1)+Math.max(d,0))/n;l=(l*(n-1)+Math.max(-d,0))/n}return 100-100/(1+g/(l||1e-9))};
const atr=(k,n=14)=>{let a=0;for(let i=1;i<k.length;i++){const t=Math.max(k[i].h-k[i].l,Math.abs(k[i].h-k[i-1].c),Math.abs(k[i].l-k[i-1].c));a=i<=n?a+t/n:(a*(n-1)+t)/n}return a};
const mx=(k,f)=>Math.max(...k.map(f)),mn=(k,f)=>Math.min(...k.map(f));
function ts(k){if(k.length<30)return 0;const c=k.map(x=>x.c),i=c.length-1,a=ema(c,20)[i],b=ema(c,50)[i],d=ema(c,99)[i],r=rsi(c);return(c[i]>a?1:-1)+(a>b?1:-1)+(b>d?1:-1)+(r>55?1:r<45?-1:0)}

// ---- упрощённый бэктест отката к EMA20 с той же геометрией (стоп в ATR, цель rr)
function bt(k,d,rM,rr){const c=k.map(x=>x.c),e20=ema(c,20),e50=ema(c,50);let w=0,l=0,nf=0;
 for(let i=60;i<k.length-45;i+=2){if(!(d>0?e20[i]>e50[i]&&c[i]>e50[i]:e20[i]<e50[i]&&c[i]<e50[i]))continue;
  let at=0;for(let j=i-13;j<=i;j++)at+=k[j].h-k[j].l;at/=14;const L=e20[i],R=rM*at;let f=-1;
  for(let j=i+1;j<=i+12;j++)if(d>0?k[j].l<=L:k[j].h>=L){f=j;break}
  if(f<0){nf++;continue}const sp=L-d*R,tp=L+d*rr*R;let res=0;
  for(let j=f;j<=f+30&&j<k.length;j++){const hs=d>0?k[j].l<=sp:k[j].h>=sp,ht=d>0?k[j].h>=tp:k[j].l<=tp;if(hs){res=-1;break}if(ht&&j>f){res=1;break}}
  if(res>0)w++;else if(res<0)l++}
 const n=w+l;return{n,wr:n?w/n:0,fill:(n+nf)?(n+nf>0?(w+l+0)/(w+l+nf):0):0,exp:n?w/n*rr-(1-w/n):0}}

// ---- анализ: Breakout (приоритет) → откат
function analyze(o){
 const {sym,k,ka,m,tk,sf}=o,c=k.map(x=>x.c),n=c.length-1,p=c[n];if(n<100)return null;
 const e=[20,50,99].map(x=>ema(c,x)[n]),a=atr(ka),ap=a/ka[ka.length-1].c*100,R14=rsi(c);
 const v=k.map(x=>x.v),v5=sma(v,5),v20=sma(v,20);
 const hiB=mx(k.slice(n-10,n),x=>x.h),loB=mn(k.slice(n-10,n),x=>x.l);
 const w=k.slice(n-30,n-8);let mi=0;w.forEach((x,i)=>{if(x.l<w[mi].l)mi=i});
 const gain=(mx(w.slice(mi),x=>x.h)/w[mi].l-1)*100,maxC=mx(k.slice(n-30,n),x=>(x.h-x.l)/x.l*100);
 const r6=mx(k.slice(n-5),x=>x.h)-mn(k.slice(n-5),x=>x.l),r6p=mx(k.slice(n-11,n-5),x=>x.h)-mn(k.slice(n-11,n-5),x=>x.l);
 const hl=mn(k.slice(n-2),x=>x.l)>mn(k.slice(n-5,n-2),x=>x.l),dry=v5[n-1]<v20[n-1],vb=v[n]>v20[n]*1.2;
 const imp=gain>=15&&maxC<=15,con=r6<r6p,near=p>=hiB*.98;
 let type=null,d=0,entry,stop;
 if(imp&&con&&hl&&near){type='Breakout';d=1;entry=p>hiB?p:hiB*1.001;stop=loB-.75*a}
 else{const up=e[0]>e[1]&&e[1]>e[2]&&p>e[2],dn=e[0]<e[1]&&e[1]<e[2]&&p<e[2];
  if((up||dn)&&R14>=35&&R14<=65&&ap>1.5){const dd=up?1:-1,L=dd>0?(p>e[0]?e[0]:e[1]):(p<e[0]?e[0]:e[1]);
   if(Math.abs(p/L-1)<.03){type='Откат';d=dd;entry=L;const sw=dd>0?mn(k.slice(n-12),x=>x.l):mx(k.slice(n-12),x=>x.h);stop=dd>0?Math.min(sw,L)-.5*a:Math.max(sw,L)+.5*a}}}
 if(!type)return null;
 if(+S.dir&&+S.dir!==d)return null;
 const R=Math.abs(entry-stop),tp1=entry+d*1.5*R,tp2=entry+d*3*R;
 let lv=null;for(let i=Math.max(3,n-100);i<n-3;i++){const q=d>0?k[i].h:k[i].l;let sw=true;for(let j=i-3;j<=i+3;j++)if(d>0?k[j].h>q:k[j].l<q)sw=false;
  if(sw&&d*(q-entry)>entry*.002&&(lv===null||d*(q-lv)<0))lv=q}
 const rr=lv===null?3:Math.min(3,d*(lv-entry)/R);
 const ms=m.map(x=>x),al=d*(m[0]+m[1]+m[2]),st=bt(k,d,R/atr(k),2);
 const ck=[[d*(m[1]+m[2])>=2,'Тренд 1D и 1W совпадает с направлением'],[rr>=2,`R:R 1:${rr.toFixed(2)} (нужно ≥ 1:2)${lv!==null?', цель — ближайший структурный уровень':''}`]];
 let sc=30*Math.max(0,al)/12+(type=='Breakout'?25:15)+(rr>=2?15*Math.min(1,rr/3):0)+(st.exp>0&&st.n>=10?5:0);
 if(type=='Breakout'){sc+=(vb?10:0)+(dry?5:0)+10;ck.push([imp,`Импульс +${gain.toFixed(0)}% за 30 свечей`],[con&&hl,'Сужение диапазона, Higher Lows'],[dry,'Объём на консолидации падает (MA5 < MA20)'],[vb,'Объём на пробое > MA20 × 1.2'])}
 else{sc+=10+10*Math.max(0,1-Math.abs(R14-50)/15)+5;ck.push([true,`Откат к EMA${p>e[0]===(d>0)?20:50}, EMA20/50/99 выстроены`],[true,`RSI ${R14.toFixed(0)} в зоне 35–65`],[true,`ATR(1H) ${ap.toFixed(1)}% > 1.5%`])}
 if(sf){ck.push([sf.price,`Цена > $1`],[sf.adr,`ADR14 ${sf.adrv.toFixed(1)}% (нужно > 5%)`],[sf.to,`Оборот ${(sf.tov/1e6).toFixed(1)}M (нужно > 3.5M)`])}
 const fOk=!sf||(sf.price&&sf.adr&&sf.to);
 return{sym,k,p,chg:+tk.price24hPcnt*100,hi24:+tk.highPrice24h,lo24:+tk.lowPrice24h,tov:+tk.turnover24h,sc:Math.round(Math.min(100,sc)),type,d,entry,stop,tp1,tp2,R,rr,e,ap,R14,m,st,ck,fOk,sf,a}}

function size(r,l){const raw=S.risk/r.R;let q=Math.floor(raw/l.step+1e-9)*l.step;if(q<l.min)q=l.min;const dc=(String(l.step).split('.')[1]||'').length;
 r.qty=q.toFixed(dc);r.rk=q*r.R;r.lev=q*r.entry/S.dep;r.lotBad=r.rk>S.risk*1.0001;
 r.scen=r.lotBad?'ПРОПУСК ПО ЛОТУ':(r.sc<50||r.rr<2||!r.fOk)?'ОЖИДАНИЕ':r.d>0?'ЛОНГ':'ШОРТ';
 r.label=r.scen=='ЛОНГ'||r.scen=='ШОРТ'?(r.sc>=70?'ХОРОШИЙ СЕТАП':'СИЛЬНЫЙ ВАРИАНТ, НО НЕ ИДЕАЛ'):''}


// ---- идеи (как во вкладке «Идеи»)
const live=i=>i.s==='wait'||i.s==='fill';
const notes=[];const notify=t=>{notes.push(t)};
function addIdeas(res){for(const r of res){if(r.scen!=='ЛОНГ'&&r.scen!=='ШОРТ')continue;
  if(ID.some(i=>live(i)&&i.sym===r.sym&&i.d===r.d&&i.type===r.type))continue;
  ID.unshift({id:r.sym+Date.now(),sym:r.sym,d:r.d,type:r.type,entry:r.entry,stop:r.stop,tp1:r.tp1,tp2:r.tp2,qty:r.qty,sc:r.sc,t:Date.now(),s:'wait',p:r.p});
  notify(`Новая идея: ${r.sym} ${r.d>0?'LONG':'SHORT'} (${r.type}), оценка ${r.sc}/100\n${r.type=='Breakout'?'Вход по пробою':'Лимитка'} ${f(r.entry)} · стоп ${f(r.stop)} · TP1 ${f(r.tp1)} · TP2 ${f(r.tp2)} · объём ${r.qty}\nСтоп и тейк выставляй сразу в ордере.`)}}
async function track(i){if(!live(i))return;const k=await kl(i.sym,15,200),d=i.d;i.p=k[k.length-1].c;let s=i.s,why='';
 const hitS=x=>d>0?x.l<=i.stop:x.h>=i.stop,hitT=x=>d>0?x.h>=i.tp1:x.l<=i.tp1;
 for(const x of k){if(x.t<i.t)continue;
  if(s==='wait'){const fill=i.type==='Breakout'?x.h>=i.entry:(d>0?x.l<=i.entry:x.h>=i.entry);
   if(fill){s='fill';if(hitS(x)){s='sl';break}continue}
   if(hitT(x)){s='off';why='Цена дошла до цели без входа. Лимитку лучше снять, не догонять цену.';break}
   if(i.type==='Breakout'&&hitS(x)){s='off';why='Пробой не удался: цена ушла к стопу без входа. Ордер лучше снять.';break}}
  else if(s==='fill'){if(hitS(x)){s='sl';break}if(hitT(x)){s='tp';break}}}
 if(s==='wait'&&Date.now()-i.t>48*36e5){s='off';why='Прошло 48 часов, идея устарела. Лимитку лучше снять.'}
 if(s==='wait'&&!i.nr&&Math.abs(i.p/i.entry-1)<.005){i.nr=1;notify(`${i.sym}: цена в 0.5% от входа ${f(i.entry)}. Проверь ордер, стоп ${f(i.stop)}, тейк ${f(i.tp1)}.`)}
 if(s!==i.s){i.s=s;i.why=why;
  notify(s==='fill'?`✅ ${i.sym}: вход ${f(i.entry)} исполнен. Проверь, что стоп ${f(i.stop)} и тейк ${f(i.tp1)} стоят.`:s==='tp'?`🎯 ${i.sym}: достигнут TP1 ${f(i.tp1)}. Можно фиксировать часть.`:s==='sl'?`🛑 ${i.sym}: цена дошла до стопа ${f(i.stop)}.`:`⚠️ ${i.sym}: ${why}`)}}

// ---- сканы
async function scanCrypto(){const bad=/^(1000|USDC|DAI|FDUSD|TUSD|USDE)|(3L|3S)USDT$/,res=[];let err=0,em='';
 const L=(await api('tickers?category=linear')).list.filter(x=>x.symbol.endsWith('USDT')&&!bad.test(x.symbol)&&+x.turnover24h>S.vol*1e6).sort((a,b)=>b.turnover24h-a.turnover24h).slice(0,S.top);
 await pool(L,3,async tk=>{try{const [k4,k1,kd,kw]=await Promise.all([kl(tk.symbol,240,200),kl(tk.symbol,60,100),kl(tk.symbol,'D',120),kl(tk.symbol,'W',60)]);
  const r=analyze({sym:tk.symbol,k:k4,ka:k1,m:[ts(k4),ts(kd),ts(kw)],tk});if(r)res.push(r)}catch(e){err++;em=e.message}});
 return{res,n:L.length,err,em}}
async function scanStocks(){const res=[];let err=0,em='',L=(E.STOCKS||'XAUUSDT,XAGUSDT').toUpperCase().split(/[\s,]+/).filter(Boolean);
 try{L=[...new Set([...L,...await tradfi()])].slice(0,150)}catch(e){}
 await pool(L,3,async s=>{try{const tk=(await api('tickers?category=linear&symbol='+s)).list[0];
  const [kd,k4,kw]=await Promise.all([kl(s,'D',200),kl(s,240,200),kl(s,'W',60)]);
  const l14=kd.slice(-14),adrv=l14.reduce((z,x)=>z+(x.h-x.l)/x.c*100,0)/14,tov=l14.reduce((z,x)=>z+x.q,0)/14;
  const r=analyze({sym:s,k:kd,ka:k4,m:[ts(k4),ts(kd),ts(kw)],tk,sf:{price:+tk.lastPrice>1,adr:adrv>5,adrv,to:tov>3.5e6,tov}});if(r)res.push(r)}catch(e){err++;em=e.message}});
 return{res,n:L.length,err,em}}

async function main(){
 try{await api('time')}catch(e){
  if(!st0.down){await tg('⚠️ Сканер: нет связи с Bybit ('+e.message+'). '+(hint(e.message)||'')+'\nЕсли это HTTP 403, Bybit блокирует серверы GitHub (США): нужен запуск из другой страны или с домашнего ПК.');}
  st0.down=true;fs.writeFileSync('state.json',JSON.stringify({ideas:ID,down:true},(k,v)=>k==='p'?undefined:v,1));return}
 if(st0.down)await tg('✅ Сканер: связь с Bybit восстановлена.');
 for(const i of ID.filter(live)){try{await track(i)}catch(e){console.log('track',i.sym,e.message)}}
 const out=[];let info=[];
 for(const [name,fn] of [['crypto',scanCrypto],['stocks',scanStocks]]){try{const r=await fn();info.push(`${name}: ${r.n} шт., сетапов ${r.res.length}${r.err?`, ошибок ${r.err} (${r.em})`:''}`);out.push(...r.res)}catch(e){info.push(`${name}: ошибка ${e.message}`)}}
 await pool(out,4,async r=>{size(r,await lotInfo(r.sym))});
 out.sort((a,b)=>b.sc-a.sc);addIdeas(out);
 const keep=ID.filter(i=>live(i)||Date.now()-i.t<7*864e5);
 for(const n of notes)await tg(n);
 if(E.GITHUB_EVENT_NAME==='workflow_dispatch')await tg('Сканер запущен вручную. Связь с Bybit есть.\n'+info.join('\n')+`\nАктивных идей: ${keep.filter(live).length}`);
 console.log(info.join(' | '));
 fs.writeFileSync('state.json',JSON.stringify({ideas:keep,down:false},(k,v)=>k==='p'?undefined:v,1))}
main().catch(e=>{console.error(e);process.exit(0)});

'use strict';
window.KissGuest=(()=>{
const css=document.createElement('style');
css.textContent=`#guestMode{font:16px Georgia;margin:14px auto 0;color:#744255}
#invite{width:min(940px,96vw);height:min(90dvh,940px);padding:0;border:1px solid #bb9296;border-radius:22px;background:#f8ece6;color:#563540;box-shadow:0 15px 90px #180e18aa}
#invite::backdrop{background:#24181ee6}
#invite[open]{display:flex;flex-direction:column}
#invite header,#invite footer{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:15px 20px;background:#edd6d1}
#invite h2{margin:0 auto 0 0;font:italic 23px Georgia}
#invite p{margin:0;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}
#invite .note{padding:12px 20px 0}
#invite button,#invite a{font:15px Georgia;color:#703c50;background:#fff7f0;border:1px solid #bf959c;padding:9px 14px;border-radius:18px;text-decoration:none;text-align:center}
#invite .primary{background:#834d60;color:white}
#invite button:disabled{opacity:.55}
#invite input:not([type=checkbox]){background:#fffaf6;border:1px solid #c39ca1;border-radius:12px;padding:10px;color-scheme:light}
#invite input:focus{outline:2px solid #98566b}
#invite .bar{display:flex;flex-wrap:wrap;gap:9px;align-items:center;padding:12px 20px}
#invite .bar input{flex:1 1 180px}
#invite .grid{overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(190px,100%),1fr));gap:15px;padding:8px 20px 20px;align-content:start;grid-auto-rows:max-content;flex:1;min-height:180px}
#invite article{background:#fffaf7;border:1px solid #dec3bc;border-radius:14px;overflow:hidden;align-self:start;min-width:0}
#invite article:has(:checked){outline:3px solid #995d74}
#invite article img{width:100%;height:245px;object-fit:contain;display:block;background:#eadbd6}
#invite article label{cursor:pointer;margin:0;color:inherit;font-size:15px}
#invite article input{width:18px;height:18px;accent-color:#834d60;vertical-align:middle;margin:10px}
#invite article p{padding:12px;font:14px/1.5 system-ui;max-height:10em;overflow:auto}
#invite .reading{grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr))}
#invite .reading img{height:clamp(310px,50vh,530px);cursor:zoom-in}
#invite .reading p{max-height:none}
#invite .center{width:min(100%,470px);padding:24px;margin:auto;display:grid;grid-template-columns:minmax(0,1fr);gap:16px;overflow:auto}
#invite:has(.center){max-width:470px;height:auto}
#invite .center label{margin:0;font-size:16px}
#invite .center input{margin-top:6px}
#invite output{color:#863654;overflow-wrap:anywhere}
#invite .zoom{position:absolute;inset:0;background:#281b23f5;display:grid;place-items:center;cursor:zoom-out}
#invite .zoom img{width:100%;height:100%;min-height:0;object-fit:contain}
#invite .zoom button{position:absolute;right:12px;top:12px}
#invite footer output{flex:1 1 130px}`;
document.head.append(css);
const panel=document.createElement('dialog');
panel.id='invite';panel.setAttribute('aria-labelledby','inviteTitle');document.body.append(panel);
const get=id=>panel.querySelector('#'+id);
let urls=[], job, zoom;
const localUrl=blob=>{const url=URL.createObjectURL(blob);urls.push(url);return url};
function clear(){
 job?.abort();job=new AbortController();
 urls.forEach(url=>URL.revokeObjectURL(url));urls=[];zoom=null;panel.replaceChildren();
}
panel.oncancel=e=>{if(zoom){e.preventDefault();zoom.remove();zoom=null}};
panel.onclose=clear;
function screen(title,html){
 clear();
 panel.innerHTML='<header><h2 id="inviteTitle"></h2><button id="closeInvite">Закрыть</button></header>'+html;
 get('inviteTitle').textContent=title;
 get('closeInvite').onclick=()=>panel.close();
 if(!panel.open)panel.showModal();
 return job.signal;
}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const encode=s=>new TextEncoder().encode(s);
const limit=80*1024*1024;
function makeCode(){
 return Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>alphabet[b%32]).join('').match(/.{4}/g).join('-');
}
async function key(code){
 const normalized=code.toUpperCase().replace(/[\s-]/g,'');
 if(!/^[A-HJ-NP-Z2-9]{24}$/.test(normalized))throw Error('Проверь код. В нём должно быть 6 групп по 4 символа.');
 return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',encode(normalized)),'AES-GCM',false,['encrypt','decrypt']);
}
async function seal(rows,code){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const meta=encode(JSON.stringify(rows.map(r=>[r.desc,r.photo.size])));
 const length=new DataView(new ArrayBuffer(4));length.setUint32(0,meta.length);
 const body=new Blob([length,meta,...rows.map(r=>r.photo)]);
 if(body.size>limit-32)throw Error('Подборка больше 80 МБ. Раздели её на несколько файлов.');
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(code),await body.arrayBuffer());
 return new Blob(['KSG1',iv,data],{type:'application/octet-stream'});
}
async function read(file,code){
 if(file.size>limit||await file.slice(0,4).text()!=='KSG1')throw Error('Выбери гостевой файл .kiss до 80 МБ.');
 const k=await key(code);
 try{
  const bytes=new Uint8Array(await file.arrayBuffer());
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(4,16)},k,bytes.subarray(16));
  let pos=4+new DataView(plain).getUint32(0);
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(plain,4,pos-4)));
  if(!Array.isArray(meta)||!meta.length||meta.length>2000)throw Error();
  const rows=meta.map(([desc,n])=>{
   if(typeof desc!=='string'||!Number.isSafeInteger(n)||n<1||pos+n>plain.byteLength)throw Error();
   const photo=new Blob([new Uint8Array(plain,pos,n)],{type:'image/jpeg'});pos+=n;
   return {desc,photo};
  });
  if(pos!==plain.byteLength)throw Error();
  return rows;
 }catch{throw Error('Код не подходит или файл повреждён. Проверь, что они из одной подборки.')}
}
function gallery(rows){
 const grid=get('cards'), search=get('searchOutfits');
 const entries=rows.map((row,i)=>{
  const card=document.createElement('article'),img=new Image(),p=document.createElement('p');
  img.alt='Наряд '+(i+1);img.loading='lazy';img.src=localUrl(row.photo);
  p.textContent=row.desc||'Без описания';
  {
   img.tabIndex=0;img.setAttribute('role','button');img.title='Увеличить';
   img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();img.click()}};
   img.onclick=()=>{
    zoom=document.createElement('div');zoom.className='zoom';
    zoom.innerHTML='<button>Закрыть фото</button>';zoom.append(img.cloneNode());panel.append(zoom);
    zoom.onclick=()=>{zoom.remove();zoom=null;img.focus()};zoom.querySelector('button').focus();
   };card.append(img,p);
  }
  grid.append(card);return card;
 });
 function refresh(){
  const q=search.value.trim().toLowerCase();let count=0;
  entries.forEach((card,i)=>{card.hidden=!rows[i].desc.toLowerCase().includes(q);if(!card.hidden)count++});
  get('count').textContent='Найдено '+count+' из '+rows.length;

 }
 search.oninput=()=>{refresh();grid.scrollTop=0};

 refresh();
}
const bar='<div class="bar"><input type="search" id="searchOutfits" aria-label="Поиск по описанию" placeholder="Поиск по описанию"><span id="count"></span>';
function guest(embedded){
 const signal=screen('Гостевой вход','<div class="center">'+(embedded?'':'<label>Файл гардероба<input type="file" id="package" accept=".kiss,.html,application/octet-stream"></label>')+'<label>Код приглашения<input id="pass" type="password" autocomplete="off" placeholder="6 групп по 4 символа"></label><button id="view" class="primary">Посмотреть наряды</button><output id="info"></output></div>');
 get('pass').onkeydown=e=>{if(e.key==='Enter')get('view').click()};
 get('view').onclick=async()=>{
  let file=embedded||get('package').files[0];
  if(!file){get('info').textContent='Сначала выбери файл гардероба.';return}
  get('view').disabled=true;get('info').textContent='Открываем подборку…';
  try{
   if(!embedded&&file.name.endsWith('.html')&&file.size<limit*1.5){
    const payload=(await file.text()).split('<!--KISS-->')[1];
    if(!payload)throw Error('Выбери файл гардероба.');
    file=unpack(payload);
   }
   const rows=await read(file,get('pass').value);if(signal.aborted)return;
   screen('Гостевая подборка',bar+'</div><section class="grid reading" id="cards"></section>');
   gallery(rows);
  }catch(e){if(!signal.aborted){get('info').textContent=e.message;get('view').disabled=false}}
 };
}

async function photoCopy(src,signal,budget){
 const response=await fetch(src,{signal});
 if(!response.ok)throw Error();
 const bitmap=await createImageBitmap(await response.blob());
 const canvas=document.createElement('canvas');
 try{
  let scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  for(let step=0;step<8;step++){
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const result=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),'image/jpeg',step===0 ? .88 : .78));
  if(result.size<=budget)return result;
  scale*=Math.min(.85,Math.sqrt(budget/result.size));
  }
  throw Error('Фото слишком большое');
 }finally{bitmap.close();canvas.width=0}
}
function unpack(value){
 const chunks=[];
 for(let i=0;i<value.length;i+=65536)chunks.push(Uint8Array.from(atob(value.slice(i,i+65536)),c=>c.charCodeAt(0)));
 return new Blob(chunks);
}
function offline(){
 const panel=document.querySelector('dialog');
 const get=id=>panel.querySelector('#'+id);
 let urls=[],job,zoom;
 const localUrl=blob=>{const url=URL.createObjectURL(blob);urls.push(url);return url};
 const bar='<div class="bar"><input type="search" id="searchOutfits" placeholder="Поиск по описанию"><span id="count"></span>';
 panel.oncancel=e=>{if(zoom){e.preventDefault();zoom.remove();zoom=null}};
 panel.onclose=()=>location.reload();
 const encoded=document.getElementById('album').textContent.split('<!--KISS-->')[1];
 guest(unpack(encoded));
}
async function standalone(file){
 const parts=['<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; script-src &apos;unsafe-inline&apos;; img-src blob:"><title>Гардероб</title><style>*{box-sizing:border-box}body{background:#39282f;font:16px Georgia}button{cursor:pointer}input{width:100%;font-size:16px}[hidden]{display:none!important}',css.textContent,'</style></head><body><dialog id="invite" aria-labelledby="inviteTitle"></dialog><script type="application/octet-stream" id="album"><!--KISS-->'];
 const bytes=new Uint8Array(await file.arrayBuffer());
 for(let i=0;i<bytes.length;i+=24576)parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
 parts.push('<!--KISS--></script><script>const limit='+limit+';const encode=s=>new TextEncoder().encode(s);(',
 offline.toString().replace('(){',()=>'(){\n'+[clear,screen,key,read,gallery,guest,unpack].join('\n')+'\n'),
 ')();</script></body></html>');
 return new Blob(parts,{type:'text/html'});
}
function ready(file,code){
 screen('Гардероб готов','<div class="center"><p>Отправь гостю файл wardrobe.html из загрузок. Гость откроет его в браузере и вставит код.</p><label>Код для гостя<input readonly id="code"></label><button class="primary" id="copy">Скопировать код</button><a id="download" download="wardrobe.html">Скачать ещё раз</a><p>Передай код отдельно. После закрытия окна он не сохранится.</p></div>');
 const input=get('code'),button=get('copy');
 input.value=code;input.onclick=()=>input.select();
 button.onclick=async()=>{
  try{await navigator.clipboard.writeText(code);button.textContent='Скопировано'}
  catch{input.select();button.textContent='Скопируй выделенный код'}
 };
 get('download').href=localUrl(file);get('download').click();
}
function currentItems(frame){
 const doc=frame.contentDocument,script=doc.createElement('script');
 script.textContent="if(typeof S!=='undefined'&&Array.isArray(S.items))document.currentScript.rows=S.items.map(({img,desc})=>({img,desc}))";
 doc.head.append(script);script.remove();
 return script.rows;
}
async function owner(frame){
 const signal=screen('Подборка для гостя','<div class="center">Собираем все наряды…</div>');
 const base=new URL('./',frame.src);
 const safe=(s,dir)=>typeof s==='string'&&s.startsWith(dir+'/')&&/^[\w. ()/-]+\.(png|jpe?g|webp|gif|avif)$/i.test(s)&&!s.includes('..');
 try{
  let items=currentItems(frame);
  if(!items?.length){
   const res=await fetch(new URL('wardrobe.json',base),{signal});
   if(!res.ok)throw Error();
   items=(await res.json()).items;
  }
  if(signal.aborted)return;
  const thumbs=frame.contentWindow.WardrobeThumbs||{};
  const rows=items.filter(i=>safe(i.img,'images')||/^data:image\/(jpeg|jpg|webp|png|gif|avif);base64,/i.test(i.img)).map(i=>{
   const preview=thumbs[i.img];
   return {desc:String(i.desc||''),src:new URL(i.img,base).href,preview:new URL(safe(preview,'thumbs')?preview:i.img,base).href};
  });
  if(!rows.length||rows.length!==items.length){
   panel.querySelector('.center').textContent='В гардеробе есть недоступные фото. Проверь наряды перед отправкой.';return;
  }
  const active=screen('Готовим гардероб','<div class="center"><output id="info"></output><progress style="width:100%;accent-color:#834d60" id="meter"></progress><p>Только фото и описания. Файл скачается автоматически.</p><button hidden id="retry">Продолжить</button></div>');
  const chosen=rows,info=get('info'),meter=get('meter'),retry=get('retry');
  meter.max=rows.length;
  async function build(){
   retry.hidden=true;
   const out=[];
   const metaSize=encode(JSON.stringify(chosen.map(r=>[r.desc,limit]))).length;
   const budget=Math.floor((limit-metaSize-36)/chosen.length);
   let next=0,done=0,failed=0;
   const start=performance.now();
   function progress(){
    const elapsed=(performance.now()-start)/1000;
    const left=done>=5?Math.ceil(elapsed*(chosen.length-done)/done):0;
    meter.value=done;info.textContent='Готово '+done+' из '+chosen.length+(left?' · ещё ≈ '+(left>=60?Math.ceil(left/60)+' мин':left+' с'):'');
   }
   async function processPhotos(){
    while(next<chosen.length&&!active.aborted){
     const index=next++,row=chosen[index];
     const source=row.preview;
     let photo=row.cached?.source===source&&row.cached.photo.size<=budget?row.cached.photo:null;
     for(let attempt=0;!photo&&attempt<2;attempt++){
      active.throwIfAborted();
      try{
       const signal=AbortSignal.any([active,AbortSignal.timeout(30000)]);
       photo=await photoCopy(attempt?row.src:source,signal,budget);
      }catch{if(active.aborted)return}
     }
     if(!photo){failed++;continue}
     row.cached={source,photo};
     out[index]={desc:row.desc,photo};done++;progress();
    }
   }
   try{
    if(budget<4096||chosen.length>2000)throw Error('Подборка слишком большая. Выбери меньше нарядов.');
    progress();
    await Promise.all(Array.from({length:Math.min(6,chosen.length)},processPhotos));
    if(active.aborted)return;
    if(failed)throw Error('Готово '+done+' из '+chosen.length+'. Не загрузилось фото — '+failed+'. Нажми «Продолжить», чтобы догрузить оставшиеся.');
    info.textContent='Шифруем подборку…';
    const code=makeCode(),file=await standalone(await seal(out,code));
    if(!active.aborted)ready(file,code);
   }catch(e){info.textContent=e.message;retry.hidden=false}
  }
  retry.onclick=build;
  await build();
 }catch{if(!signal.aborted)panel.querySelector('.center').textContent='Не удалось открыть каталог с фото. Проверь подключение и сохранение на GitHub.'}
}
const entry=document.createElement('button');
entry.type='button';entry.id='guestMode';entry.className='forget';entry.textContent='Войти как гость';entry.onclick=guest;
document.getElementById('enter').after(entry);
if(new URLSearchParams(location.search).has('guest'))guest();
return {owner,close:()=>panel.close()};
})();

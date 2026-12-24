'use strict';
const $=id=>document.getElementById(id), root=new URL('./',location.href), REPO='KiskaSora/wardrobeKiss', CONFIG='wardrobeKiss.sessionConfig';
let token='', sid='', worker=null;
function status(s){$('status').textContent=s}
function authHeaders(t){return {Authorization:'Bearer '+t,Accept:'application/vnd.github.raw+json'}}
function supply(e){if(e.data?.type==='kiss-token-request'&&e.data.sid===sid&&token&&e.ports[0])e.ports[0].postMessage({token})}
navigator.serviceWorker?.addEventListener('message',supply);
$('nielle').addEventListener('error',()=>{$('nielle').hidden=true;$('nielle').parentElement.classList.add('noart')});
document.querySelector('.couple').addEventListener('error',e=>e.currentTarget.hidden=true);
$('reveal').onclick=()=>{const field=$('token');field.type=field.type==='password'?'text':'password';$('reveal').setAttribute('aria-label',field.type==='password'?'Показать ключ':'Скрыть ключ')};
async function check(t){const r=await fetch('https://api.github.com/repos/'+REPO+'/contents/wardrobe.json',{headers:authHeaders(t),cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)throw Error(r.status===401||r.status===403||r.status===404?'Нет доступа. Проверь ключ и права Contents для wardrobeKiss.':'GitHub HTTP '+r.status);const d=await r.json();if(!Array.isArray(d.items)||!Array.isArray(d.chars))throw Error('Некорректный каталог')}
async function register(){if(!navigator.serviceWorker)throw Error('Для входа нужен современный браузер и HTTPS.');await navigator.serviceWorker.register(new URL('sw.js',root),{scope:root.pathname});const ready=await navigator.serviceWorker.ready;return ready.active}
async function open(t){await check(t);worker=await register();sid=crypto.randomUUID();token=t;sessionStorage.setItem(CONFIG,JSON.stringify({u:'KiskaSora',r:'wardrobeKiss',t}));const mc=new MessageChannel();await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Не удалось открыть защищённый сеанс')),8000);mc.port1.onmessage=e=>{clearTimeout(timeout);e.data?.ok?resolve():reject(Error('Ошибка сеанса'))};worker.postMessage({type:'kiss-start',sid,token:t},[mc.port2])});$('app').src=new URL('app/'+sid+'/index.html',root).href;$('login').hidden=true;$('workspace').hidden=false;$('token').value='';status('')}
$('form').addEventListener('submit',async e=>{e.preventDefault();$('enter').disabled=true;status('Проверяем доступ…');try{await open($('token').value.trim())}catch(err){token='';sid='';sessionStorage.removeItem(CONFIG);status(err.message||'Не удалось подключиться')}finally{$('enter').disabled=false}});
$('logout').onclick=()=>{if(!confirm('Перед выходом сохрани изменения на GitHub. Закрыть гардероб?'))return;worker?.postMessage({type:'kiss-end',sid});token='';sid='';sessionStorage.removeItem(CONFIG);$('app').src='about:blank';$('workspace').hidden=true;$('login').hidden=false;$('token').focus()};
window.addEventListener('pagehide',()=>{sessionStorage.removeItem(CONFIG);worker?.postMessage({type:'kiss-end',sid})});

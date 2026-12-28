export function mountVaultGuides(scope, studio){
'use strict'
scope=scope||document
const many=(el,sel)=>Array.from(el.querySelectorAll(sel))
const books=many(scope,'article.vg')
if(!books.length)return ()=>{}
const abort=new AbortController(), options={signal:abort.signal}
const observations=[]
const optional=[]
function observe(el,fn,config){
  const watcher=new IntersectionObserver(fn,config)
  watcher.observe(el);observations.push(watcher)
}
const initial=scope===document?null:books.map(book=>book.innerHTML)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function show(){
  const id=location.hash.slice(1).split('-')[0], book=books.find(v=>v.id===id)||books[0]
  for(const page of books)page.hidden=page!==book
  const anchor=document.getElementById(location.hash.slice(1))
  if(anchor&&book.contains(anchor))anchor.scrollIntoView({block:'start'})
  else if(books.length>1)window.scrollTo(0,0)
}
if(books.length>1){show();window.addEventListener('hashchange',show,options)}
function animate(fig){
  const movie=fig.querySelector('video'), toggle=fig.querySelector('button'), bar=fig.querySelector('input')
  let allowed=!reduced.matches,visible=false
  const book=fig.closest('article')
  const alt=movie.getAttribute('aria-label')
  movie.title=alt
  movie.onclick=()=>toggle.click()
  movie.muted=true
  let raf=0
  function sync(){if(movie.duration)bar.value=Math.round(movie.currentTime/movie.duration*Number(bar.max));if(!movie.paused)raf=requestAnimationFrame(sync)}
  function label(on){
    toggle.ariaLabel=toggle.title=on?'Pause animation':'Play animation'
    fig.classList.toggle('vg-playing',on)
    movie.title=toggle.title+' · '+alt
    toggle.innerHTML=on?'<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><rect x="4" y="2" width="3" height="14" rx=".6"/><rect x="11" y="2" width="3" height="14" rx=".6"/></svg>':'▶'
    cancelAnimationFrame(raf);if(on)sync()
  }
  function play(){if(visible&&allowed&&!document.hidden)movie.play().catch(()=>label(false));else movie.pause()}
  movie.addEventListener('play',()=>label(true),options);movie.addEventListener('pause',()=>label(false),options)
  toggle.onclick=()=>{allowed=movie.paused;visible=movie.getBoundingClientRect().bottom>0;play()}
  function seek(){movie.onloadedmetadata=null;movie.currentTime=movie.duration*Number(bar.value)/(Number(bar.max)+1)}
  bar.oninput=()=>{allowed=false;movie.pause();if(movie.duration)seek();else{movie.onloadedmetadata=seek;movie.preload='auto'}}
  observe(movie,([e])=>{visible=e.isIntersecting&&e.intersectionRatio>=0.1;play()},{threshold:0.1})
  document.addEventListener('visibilitychange',play,options)
  book.addEventListener('vg-motion',e=>{allowed=e.detail;play()},options)
  abort.signal.addEventListener('abort',()=>{allowed=false;movie.pause();cancelAnimationFrame(raf)})
}
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
function svg(v,w=560,h=200){return '<svg aria-hidden="true" viewBox="0 0 '+w+' '+h+'" fill="none" stroke-linecap="round" stroke-linejoin="round">'+v+'</svg>'}
const trans=(x,y,v)=>'<g transform="translate('+x+' '+y+')">'+v+'</g>'
const label=(x,y,s)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#1b2230" font-size="17" font-weight="700">'+s+'</text>'
function pack(n,panel){
 const names=['3 Beys','2 launchers','1 stadium'],desc=['Aero Pegasus, Knight Shield and Wizard Arrow','Blue and yellow launchers','Xtreme Stadium with a green rail']
 const src=panel.querySelector('template').content.querySelector('img').getAttribute('src')
 return '<div class="vg-kit">'+names.map((title,k)=>{
 const on=k===2?n!==1:n!==2
 return '<div class="vg-unit '+(on?'':'vg-missing')+'"><div class="vg-cut vg-cut'+k+'"><img alt="'+(on?desc[k]:'')+'" width="1200" height="1200" src="'+src+'"></div><strong>'+(on?title:['No Beys','No launchers','No stadium'][k])+'</strong></div>'
 }).join('')+'</div>'
}
function printCard(n){
return svg(trans(39,8,'<rect x="0" y="0" width="130" height="176" rx="9" fill="#1b4e43" stroke="#d8a23a" stroke-width="5"/><rect x="12" y="17" width="106" height="103" rx="3" fill="#88d4ae"/><circle cx="69" cy="61" r="25" fill="#ffe082"/><path d="M12 103L44 59L63 76L88 49L118 92V120H12Z" fill="#157364"/><path d="M12 111L37 90L50 98L86 81L118 100V120H12Z" fill="#073d3e"/><rect x="10" y="137" width="84" height="29" rx="5" fill="#fff3bd"/>'+label(52,158,n?'GG30':'205/172'))+'<path class="vg-line" d="M135 158H226V98H267" stroke="#277556" stroke-width="3" stroke-dasharray="6 6"/><circle cx="266" cy="98" r="6" fill="#277556"/>'+label(408,65,n?'ENGLISH':'JAPANESE')+'<text x="408" y="118" font-size="44" font-weight="900" fill="#174d40" text-anchor="middle">'+(n?'GG30':'205/172')+'</text>'+label(408,151,n?'Galarian Gallery':'S12a · AR'))
}
function connect(ok,egg,n,p){
const heart='<path d="M-17 -5V-13H-6V-7H6V-13H17V-5H23V4L0 22L-23 4V-5Z" fill="#fa7894"/>'
const toy=c=>'<path d="M0 -64C-55 -64 -84 65 0 65S55 -64 0 -64" fill="'+c+'" stroke="#373b52" stroke-width="4"/><rect x="-32" y="-30" width="64" height="56" rx="9" fill="#283254"/>'+heart+repeat(3,j=>'<circle cx="'+(j-1)*17+'" cy="'+(40-4*Math.abs(j-1))+'" r="5" fill="#23689d"/>')
const booth='<rect x="-46" y="-63" width="92" height="110" rx="12" fill="#424864"/><rect x="-36" y="-52" width="72" height="74" rx="4" fill="#a3f0e9"/><path stroke="#424864" d="M-35 59H35M0 46V59" stroke-width="10"/>'+heart
const consoleSvg='<rect x="-90" y="-40" width="180" height="80" rx="18" fill="#202e47"/><rect x="-61" y="-34" width="122" height="68" rx="5" fill="#94bbe4"/><circle cx="-75" cy="-10" r="7" fill="#5bc6dd"/><circle cx="75" cy="9" r="7" fill="#fc8880"/><path d="M-27 21L5 -12L26 11" stroke="#fff" stroke-width="6"/>'
const pad='<path d="M-56 -32Q-48 -44 -25 -36H25Q48 -44 56 -32C77 -11 92 94 42 32L27 15H-27L-42 32C-92 94 -77 -11 -56 -32" fill="#202e47"/><circle cx="-39" cy="-12" r="14" stroke="#97a5c6" stroke-width="5"/><circle cx="15" r="10" stroke="#97a5c6" stroke-width="5"/><path d="M-19 -3V15M-28 6H-10" stroke="white" stroke-width="5"/>'+repeat(4,j=>'<circle transform="translate(43 -12) rotate('+90*j+')" cy="11" r="4" fill="'+(p?'#f2d481':'#c6d2e1')+'"/>')
const col=ok?'#137156':'#b02c43'
return svg(trans(110,80,egg?toy('#d1f8ff'):consoleSvg)+trans(450,80,egg?(n===3?booth:toy(['#ffbbd2','#ccafff','#d1f8ff'][n])):pad)+label(110,183,egg?'My Lab':n?'Switch 2':'Switch')+label(450,183,egg?['Paradise','Neon Planets','My Lab','Lab Tama'][n]:p?'Switch 2 Pro':'Original Pro')+'<path d="M212 81H353" stroke="'+col+'" stroke-width="4" stroke-dasharray="4 8" class="'+(ok?'vg-line':'')+'"/>'+trans(280,81,'<circle r="28" fill="'+col+'"/><path d="'+(ok?'M-13 0L-3 10L14 -10':'M-10 -10L10 10M10 -10L-10 10')+'" stroke="white" stroke-width="5"/>'))
}
function photos(book){
  const links=many(book,'.vg-shelf a')
  if(!links.length||!window.HTMLDialogElement)return
  const caption=book.querySelector('figcaption')
  const open=document.createElement('button')
  open.type='button';open.className='vg-photo';open.textContent=links.length>1?'See photos':'See photo'
  open.setAttribute('aria-haspopup','dialog')
  caption.appendChild(open)
  const dialog=document.createElement('dialog')
  dialog.className='vg-view';dialog.setAttribute('aria-label','Listing photos')
  dialog.innerHTML='<div><div class="vg-label">Listing photos</div><button type="button" aria-label="Close photos">×</button></div><div class="vg-view-image"><img alt=""><small hidden>Photo unavailable. Open the listing to see the product.</small></div><div class="vg-options"></div><a>View listing ↗</a>'
  book.appendChild(dialog)
  const img=dialog.querySelector('img'),fallback=dialog.querySelector('small')
  const choose=i=>{
    const pic=links[i].querySelector('img')
    fallback.hidden=true;img.hidden=false;img.alt=pic.alt
    img.src=pic.src
    const link=dialog.querySelector('a')
    link.href=links[i].href;link.textContent=pic.alt+' · View listing ↗'
    many(dialog,'.vg-options button').forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)))
  }
  img.onerror=()=>{img.hidden=true;fallback.hidden=false}
  if(links.length>1)links.forEach((link,i)=>{
    const btn=document.createElement('button')
    btn.textContent=link.querySelector('img').alt
    btn.type='button'
    btn.onclick=()=>choose(i)
    dialog.querySelector('.vg-options').appendChild(btn)
  })
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  open.onclick=()=>{
    const initial=book.id==='spin'?Number(book.querySelector('[data-pick][aria-pressed=true]').dataset.pick):0
    choose(initial);dialog.showModal()
  }
}
function lab(el){
const panel=el.querySelector('.vg-lab'),groups=many(panel,'.vg-options'),diagram=panel.querySelector('.vg-diagram'),answer=panel.querySelector('.vg-answer')
const update=()=>{
const [n,p]=groups.map(g=>+g.querySelector('[aria-pressed=true]').dataset.pick)
let art,head,text
if(el.id==='spin'){
art=pack(n,panel);head=['S$170.07 · Ready for two','S$141.10 · Bring a stadium','S$85.66 · Arena only'][n];text=['Three Beys, two launchers and a stadium.','Three Beys and two launchers. No stadium or retail box.','Supply your own Beys and launchers.'][n]
}else if(el.id==='card'){
art=printCard(n);head=n?'Pikachu · Crown Zenith GG30':'Pikachu · VSTAR Universe 205/172';text=n?'The centre of the English nine-card picture.':'Look for S12a and AR along the bottom edge.'
}else if(el.id==='character'){
art=connect(n<2,true,n);head=['Connects · Playdates and items','Connects · Extra features','Two separate toys','No connection'][n];text=['Send items from My Lab to Paradise.','Playdates and items, plus Special Food and the Lab.','Two My Lab devices can each play solo. They cannot link.','My Lab cannot link to the in-store Lab Tama station.'][n]
}else{
const ok=n===1||p===0;art=connect(ok,false,n,p);head=ok?'Wireless pairing supported':'Incompatible pair';text=ok?(p?'The newer controller adds a headset jack, GL, GR and the C Button.':'Try the original Pro Controller before buying another one.'):'The Switch 2 Pro Controller requires a Switch 2.'
}
diagram.innerHTML=art;answer.innerHTML='<strong>'+head+'</strong>'+text
}
groups.forEach(g=>many(g,'button').forEach(b=>b.onclick=()=>{for(const o of many(g,'button'))o.setAttribute('aria-pressed',String(b===o));update()}))
update();panel.hidden=false
observe(panel,([e])=>panel.classList.toggle('vg-active',e.isIntersecting))
}
function binder(box){
const tiles=many(box,'.vg-tiles button')
const picture='<rect width="300" height="300" fill="#9dd6c9"/><circle cx="150" cy="104" r="65" fill="#ffce56"/><path d="M0 156L58 93L90 118L153 65L230 141L273 111L300 134V300H0Z" fill="#156b60"/><path d="M120 94L153 65L191 102L158 88L144 97L141 88Z" fill="#fcfaf4"/><path d="M0 190L55 142L111 178L196 113L300 191V300H0Z" fill="#0a4445"/><rect y="190" width="300" height="110" fill="#248977"/>'+repeat(13,j=>'<path d="M'+(150-4*j)+' '+(194+8*j)+'h'+(10+8*j)+'" stroke="#eacab0" stroke-width="3"/>')
function count(){const n=tiles.filter(b=>b.ariaPressed==='true').length;box.querySelector('strong').textContent=n+' / 9';box.classList.toggle('vg-full',n===9)}
tiles.forEach((b,i)=>{b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" preserveAspectRatio="none" viewBox="'+i%3*100+' '+Math.floor(i/3)*100+' 100 100">'+picture+'</svg>');b.onclick=()=>{b.ariaPressed=String(b.ariaPressed!=='true');count()}})
box.querySelector('button').onclick=()=>{tiles.forEach(b=>b.ariaPressed='false');count()};box.hidden=false;box.closest('.vg-body').querySelector('.vg-fallback').parentElement.hidden=true
}
for(const book of books){
const motion=document.createElement('button')
motion.className='vg-motion'
function setMotion(allow){
  book.classList.toggle('vg-still',!allow)
  book.classList.toggle('vg-animate',allow)
  motion.textContent=allow?'Pause all motion':'Play all motion'
  book.dispatchEvent(new CustomEvent('vg-motion',{detail:allow}))
}
setMotion(!reduced.matches)
motion.onclick=()=>setMotion(book.classList.contains('vg-still'))
book.querySelector('.vg-info').appendChild(motion)
reduced.addEventListener('change',()=>setMotion(!reduced.matches),options)
many(book,'figure').forEach(animate)
lab(book)
photos(book)
const loupe=book.querySelector('.vg-loupe')
if(loupe){
 const pic=loupe.querySelector('img')
 let lens
 if(book.id==='card'){
   lens=document.createElement('div')
   lens.className='vg-macro';lens.setAttribute('aria-hidden','true')
   lens.style.backgroundImage='url("'+pic.src+'")'
   loupe.querySelector('.vg-options').after(lens)
   lens.style.backgroundPosition='42% 15.5%'
 }
 many(loupe,'button').forEach((b,i)=>b.onclick=()=>{
   if(lens)lens.style.backgroundPosition=['42% 15.5%','65% 15.5%','50% 66.4%'][i]
   many(loupe,'button').forEach((p,j)=>p.setAttribute('aria-pressed',String(i===j)))
   for(const tag of ['i','p'])many(loupe,tag).forEach((p,j)=>p.hidden=i!==j)
 })
 const unavailable=()=>{loupe.hidden=true}
 pic.onerror=unavailable
 if(pic.complete&&!pic.naturalWidth)unavailable()
}
const detail=book.querySelector('.vg-detail')
if(detail)many(detail,'button').forEach((button,i)=>button.onclick=()=>{
  many(detail,'button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  many(detail,'img').forEach((image,j)=>image.hidden=i!==j)
})
if(studio)many(book,'.studio').forEach(el=>optional.push(studio.setup(el)))
many(book,'.vg-binder').forEach(binder)
for(const c of many(book,'.vg-chart'))observe(c,([e])=>{if(e.isIntersecting)c.classList.add('vg-active')})
}
return ()=>{
  abort.abort()
  optional.forEach(dispose=>dispose())
  observations.forEach(observer=>observer.disconnect())
  if(initial)books.forEach((book,i)=>{book.innerHTML=initial[i];book.classList.remove('vg-still','vg-animate')})
}
}

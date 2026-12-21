import type { GxSettings } from "@/lib/gx-settings";

/**
 * JavaScript injected into the GEOCENTRIX-LK website (site-owned <video>/<audio> only).
 * - custom fullscreen player with toolbar (rotate, PiP, speed, skip, seek bar)
 * - gestures in fullscreen: brightness (left), volume (right), slide-to-skip, double-tap skip
 * - media state -> app (player notification) and commands app -> page
 * - keeps media playing when the app is minimised (optional)
 * - live website theme colour + local account info -> app
 * Third-party iframes (YouTube etc.) are cross-origin and are not touched.
 */
export function buildInjection(settings: GxSettings) {
  const opts = JSON.stringify({
    pip: settings.autoPip,
    helpers: settings.videoHelpers,
    tools: settings.fullscreenTools,
    gb: settings.gestureBrightness,
    gv: settings.gestureVolume,
    gs: settings.gestureSeek,
    bg: settings.backgroundPlay,
    media: settings.mediaNotification,
    theme: settings.themeSync,
  });
  return String.raw`(function(){
'use strict';
if(window.__gx){ true; return; }
var S = window.__gx = { o: ${opts}, fs: null, saved: null, active: null, bgAt: 0, brv: 0.5, hideT: 0 };
var hiddenGet = Object.getOwnPropertyDescriptor(Document.prototype,'hidden');
var visGet = Object.getOwnPropertyDescriptor(Document.prototype,'visibilityState');
function post(o){ try{ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }catch(e){} }
window.__gxSet = function(o){ for(var k in o){ S.o[k]=o[k]; } };

/* ---- keep playing in background: hide the "hidden" state from the page ---- */
try{
  Object.defineProperty(document,'hidden',{configurable:true,get:function(){ return S.o.bg ? false : (hiddenGet&&hiddenGet.get?hiddenGet.get.call(document):false); }});
  Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){ return S.o.bg ? 'visible' : (visGet&&visGet.get?visGet.get.call(document):'visible'); }});
  document.addEventListener('visibilitychange',function(e){ if(S.o.bg) e.stopImmediatePropagation(); },true);
}catch(e){}

/* ---- helpers ---- */
function fmt(t){ t=Math.max(0,Math.floor(t||0)); var m=Math.floor(t/60), s=t%60; return m+':'+(s<10?'0':'')+s; }
function vids(){ return Array.prototype.slice.call(document.querySelectorAll('video')); }
function mainVideo(){
  var best=null, area=0, vh=window.innerHeight, vw=window.innerWidth;
  vids().forEach(function(v){
    var r=v.getBoundingClientRect(); if(r.bottom<0||r.top>vh||r.right<0||r.left>vw) return;
    var a=r.width*r.height; if(!v.paused) a*=2; if(a>area){ area=a; best=v; }
  });
  return best;
}
function title(){
  try{ var md=navigator.mediaSession&&navigator.mediaSession.metadata; if(md&&md.title) return String(md.title); }catch(e){}
  return (document.title||'GEOCENTRIX-LK').slice(0,90);
}

/* ---- HUD / toolbar DOM ---- */
function css(el,o){ for(var k in o){ el.style.setProperty(k.replace(/[A-Z]/g,function(c){return '-'+c.toLowerCase();}), o[k], 'important'); } }
function mk(tag,st,txt){ var e=document.createElement(tag); css(e,st||{}); if(txt!=null) e.textContent=txt; return e; }
var UI=null;
function btn(label,fn,w){
  var b=mk('button',{background:'rgba(8,12,22,.72)',color:'#F4F7FF',border:'1px solid #2C58A8',borderRadius:'10px',minWidth:(w||40)+'px',height:'38px',font:'700 13px sans-serif',padding:'0 8px',margin:'0 3px'},label);
  b.addEventListener('click',function(e){ e.stopPropagation(); fn(b); showBars(); });
  return b;
}
function buildUI(){
  if(UI) return UI;
  var root=mk('div',{position:'fixed',left:'0',top:'0',right:'0',bottom:'0',zIndex:'2147483647',display:'none',touchAction:'none',background:'transparent'});
  var gest=mk('div',{position:'absolute',left:'0',top:'0',right:'0',bottom:'0'});
  var top=mk('div',{position:'absolute',left:'0',right:'0',top:'0',display:'flex',alignItems:'center',padding:'8px 8px',background:'linear-gradient(rgba(0,0,0,.75),rgba(0,0,0,0))'});
  var ttl=mk('div',{flex:'1',color:'#F4F7FF',font:'700 13px sans-serif',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',margin:'0 8px'},'');
  var bot=mk('div',{position:'absolute',left:'0',right:'0',bottom:'0',padding:'8px 10px 12px',background:'linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.8))'});
  var seekRow=mk('div',{display:'flex',alignItems:'center',color:'#9AA7BF',font:'600 11px sans-serif'});
  var cur=mk('span',{minWidth:'40px'},'0:00'), dur=mk('span',{minWidth:'40px',textAlign:'right'},'0:00');
  var seek=document.createElement('input'); seek.type='range'; seek.min='0'; seek.max='1000'; seek.value='0';
  css(seek,{flex:'1',margin:'0 8px',height:'22px','accent-color':'#245BFF'});
  seek.addEventListener('input',function(e){ e.stopPropagation(); var v=S.fs; if(v&&isFinite(v.duration)) v.currentTime=v.duration*(seek.value/1000); showBars(); });
  seekRow.appendChild(cur); seekRow.appendChild(seek); seekRow.appendChild(dur);
  var ctl=mk('div',{display:'flex',justifyContent:'center',alignItems:'center',marginTop:'4px'});
  var hud=mk('div',{position:'absolute',left:'50%',top:'42%',transform:'translate(-50%,-50%)',padding:'10px 16px',borderRadius:'12px',background:'rgba(8,12,22,.82)',color:'#F4F7FF',font:'800 15px sans-serif',display:'none',border:'1px solid #2C58A8'});
  var playB=btn('⏯',function(){ var v=S.fs; if(!v) return; if(v.paused) v.play(); else v.pause(); },48);
  var speeds=[1,1.25,1.5,2,0.75], si=0;
  var spB=btn('1x',function(b){ si=(si+1)%speeds.length; if(S.fs) S.fs.playbackRate=speeds[si]; b.textContent=speeds[si]+'x'; },48);
  ctl.appendChild(btn('⏪10',function(){ skip(-10); },54)); ctl.appendChild(playB); ctl.appendChild(btn('10⏩',function(){ skip(10); },54)); ctl.appendChild(spB);
  top.appendChild(btn('✕',function(){ exitFs(); },40)); top.appendChild(ttl);
  top.appendChild(btn('⟳',function(){ post({type:'rotate'}); },40));
  top.appendChild(btn('PiP',function(){ pip(); },44));
  bot.appendChild(seekRow); bot.appendChild(ctl);
  root.appendChild(gest); root.appendChild(top); root.appendChild(bot); root.appendChild(hud);
  document.documentElement.appendChild(root);
  UI={root:root,gest:gest,top:top,bot:bot,ttl:ttl,seek:seek,cur:cur,dur:dur,hud:hud};
  bindGestures(gest);
  return UI;
}
function showBars(){
  if(!UI) return; UI.top.style.setProperty('display','flex','important'); UI.bot.style.setProperty('display','block','important');
  clearTimeout(S.hideT); S.hideT=setTimeout(hideBars,3200);
}
function hideBars(){ if(!UI) return; UI.top.style.setProperty('display','none','important'); UI.bot.style.setProperty('display','none','important'); }
function toggleBars(){ if(!UI) return; if(UI.top.style.display==='none') showBars(); else hideBars(); }
var hudT=0;
function showHud(txt){ if(!UI) return; UI.hud.textContent=txt; UI.hud.style.setProperty('display','block','important'); clearTimeout(hudT); hudT=setTimeout(function(){ UI.hud.style.setProperty('display','none','important'); },700); }
function skip(sec){ var v=S.fs||mainVideo(); if(!v) return; try{ v.currentTime=Math.max(0,Math.min(isFinite(v.duration)?v.duration:1e9,(v.currentTime||0)+sec)); }catch(e){} showHud((sec>0?'+':'')+sec+'s'); }
function pip(){
  var v=S.fs||mainVideo(); if(!v) return;
  try{
    if(document.pictureInPictureElement){ document.exitPictureInPicture(); return; }
    if(document.pictureInPictureEnabled&&v.requestPictureInPicture){ var r=v.requestPictureInPicture(); if(r&&r.catch) r.catch(function(){ showHud('PiP not available'); }); }
    else showHud('PiP not available');
  }catch(e){ showHud('PiP not available'); }
}

/* ---- gestures (fullscreen only) ---- */
function bindGestures(el){
  var g=null, lastTap=0, lastX=0;
  el.addEventListener('touchstart',function(e){
    var t=e.touches[0]; g={x:t.clientX,y:t.clientY,mode:null,t:Date.now(),v:S.fs?S.fs.volume:1,b:S.brv,seek:0};
  },{passive:true});
  el.addEventListener('touchmove',function(e){
    if(!g||!S.fs) return; var t=e.touches[0], dx=t.clientX-g.x, dy=t.clientY-g.y, W=window.innerWidth, H=window.innerHeight;
    if(!g.mode){
      if(Math.abs(dx)<14&&Math.abs(dy)<14) return;
      if(Math.abs(dy)>Math.abs(dx)){
        if(g.x<W/2){ if(S.o.gb) g.mode='b'; } else { if(S.o.gv) g.mode='v'; }
      } else if(S.o.gs){ g.mode='s'; }
      if(!g.mode) g.mode='none';
    }
    e.preventDefault();
    if(g.mode==='b'){
      var b=Math.max(0.02,Math.min(1,g.b - dy/(H*0.8))); S.brv=b; post({type:'brightness',value:b}); showHud('☀ '+Math.round(b*100)+'%');
    } else if(g.mode==='v'){
      var v=Math.max(0,Math.min(1,g.v - dy/(H*0.8))); S.fs.volume=v; S.fs.muted=(v===0); showHud('🔊 '+Math.round(v*100)+'%');
    } else if(g.mode==='s'){
      var d=isFinite(S.fs.duration)?S.fs.duration:600; g.seek=Math.round(dx/W*Math.min(300,d)); showHud((g.seek>=0?'+':'')+g.seek+'s → '+fmt((S.fs.currentTime||0)+g.seek));
    }
  },{passive:false});
  el.addEventListener('touchend',function(e){
    if(!g) return; var cx=(e.changedTouches[0]||{}).clientX||g.x, W=window.innerWidth, m=g.mode; var seek=g.seek; var moved=m&&m!=='none';
    g_end(m,seek,cx,W,moved); g=null;
  },{passive:true});
  function g_end(m,seek,cx,W,moved){
    if(m==='s'&&seek){ skip(seek); return; }
    if(moved) return;
    var now=Date.now();
    if(now-lastTap<320&&Math.abs(cx-lastX)<50){
      lastTap=0;
      if(cx<W*0.35) skip(-10); else if(cx>W*0.65) skip(10); else { var v=S.fs; if(v){ if(v.paused) v.play(); else v.pause(); } }
    } else { lastTap=now; lastX=cx; setTimeout(function(){ if(lastTap===now) toggleBars(); },330); }
  }
}

/* ---- custom fullscreen ---- */
function enterFs(v){
  if(!v||S.fs) return; var ui=buildUI();
  S.fs=v; S.saved={style:v.getAttribute('style'),controls:v.controls,scroll:[window.scrollX,window.scrollY],ov:document.documentElement.style.overflow};
  v.controls=false;
  css(v,{position:'fixed',left:'0',top:'0',width:'100vw',height:'100vh',maxWidth:'none',maxHeight:'none',margin:'0',zIndex:'2147483646',background:'#000',objectFit:'contain'});
  document.documentElement.style.setProperty('overflow','hidden','important');
  ui.root.style.setProperty('display','block','important'); ui.ttl.textContent=title(); showBars();
  post({type:'fs',on:true});
}
function exitFs(){
  var v=S.fs; if(!v) return;
  try{ if(S.saved.style==null) v.removeAttribute('style'); else v.setAttribute('style',S.saved.style); v.controls=S.saved.controls; document.documentElement.style.overflow=S.saved.ov||''; window.scrollTo(S.saved.scroll[0],S.saved.scroll[1]); }catch(e){}
  if(UI) UI.root.style.setProperty('display','none','important');
  S.fs=null; S.saved=null; post({type:'fs',on:false});
}
window.__gxExitFs = exitFs;
window.__gxBr = function(v){ S.brv=v; };

/* floating fullscreen button (not shown inside fullscreen) */
var fsBtn=null;
function updateFsBtn(){
  if(!S.o.tools||S.fs){ if(fsBtn) fsBtn.style.setProperty('display','none','important'); return; }
  var v=mainVideo();
  if(!v||v.readyState<1){ if(fsBtn) fsBtn.style.setProperty('display','none','important'); return; }
  if(!fsBtn){
    fsBtn=mk('button',{position:'fixed',right:'10px',bottom:'74px',width:'42px',height:'42px',borderRadius:'12px',background:'rgba(8,12,22,.78)',color:'#6EA0FF',border:'1px solid #2C58A8',font:'700 20px sans-serif',zIndex:'2147483000',opacity:'.85'},'⛶');
    fsBtn.setAttribute('aria-label','GEOCENTRIX full screen player');
    fsBtn.addEventListener('click',function(e){ e.stopPropagation(); enterFs(mainVideo()); });
    document.documentElement.appendChild(fsBtn);
  }
  fsBtn.style.setProperty('display','block','important');
}
setInterval(function(){ updateFsBtn(); if(S.fs&&UI){ var v=S.fs; UI.cur.textContent=fmt(v.currentTime); UI.dur.textContent=isFinite(v.duration)?fmt(v.duration):'LIVE'; if(isFinite(v.duration)&&v.duration>0) UI.seek.value=Math.round(v.currentTime/v.duration*1000); } },700);

/* ---- site video helpers outside fullscreen (double-tap skip) ---- */
function prep(){
  vids().forEach(function(v){
    v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline','');
    if(v.__gxb) return; v.__gxb=true;
    var lastTap=0,lastX=0;
    v.addEventListener('touchend',function(ev){
      if(!S.o.helpers||S.fs) return; var t=ev.changedTouches&&ev.changedTouches[0]; if(!t) return; var now=Date.now();
      if(now-lastTap<320&&Math.abs(t.clientX-lastX)<40){
        var r=v.getBoundingClientRect(), mid=r.left+r.width/2;
        try{ v.currentTime=Math.max(0,Math.min(isFinite(v.duration)?v.duration:1e9,(v.currentTime||0)+(t.clientX<mid?-10:10))); }catch(e){}
        lastTap=0;
      } else { lastTap=now; lastX=t.clientX; }
    },{passive:true});
  });
}
try{ new MutationObserver(prep).observe(document.documentElement,{childList:true,subtree:true}); }catch(e){}
document.addEventListener('DOMContentLoaded',prep);

/* ---- media state -> app (notification) ---- */
function report(el){
  if(!S.o.media) return; S.active=el;
  post({type:'media',playing:!el.paused&&!el.ended,title:title(),kind:el.tagName==='VIDEO'?'video':'audio'});
}
['play','playing','pause','ended'].forEach(function(n){
  document.addEventListener(n,function(e){
    var el=e.target; if(!el||(el.tagName!=='VIDEO'&&el.tagName!=='AUDIO')) return;
    if(n==='pause'&&S.o.bg&&S.bgAt&&Date.now()-S.bgAt<2500&&!el.ended){ try{ el.play(); }catch(x){} return; }
    if(n==='ended'){ post({type:'media',playing:false,ended:true,title:title()}); return; }
    report(el);
  },true);
});
window.__gxMedia=function(cmd){
  var el=S.fs||S.active||mainVideo()||document.querySelector('audio'); if(!el) return;
  try{
    if(cmd==='toggle'){ if(el.paused) el.play(); else el.pause(); }
    else if(cmd==='play') el.play(); else if(cmd==='pause'||cmd==='stop') el.pause();
  }catch(e){}
};
window.__gxBg=function(isBg){
  S.bgAt=isBg?Date.now():0;
  if(isBg&&S.o.pip&&!document.pictureInPictureElement){
    var v=mainVideo(); if(v&&!v.paused&&document.pictureInPictureEnabled&&v.requestPictureInPicture){ try{ var r=v.requestPictureInPicture(); if(r&&r.catch) r.catch(function(){}); }catch(e){} }
  }
  if(!isBg&&S.active&&S.active.paused&&S.o.bg===false){ /* leave as the user left it */ }
};

/* ---- live theme colour -> app ---- */
var lastTheme='';
function hex(c){ var m=/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,\/]+([\d.]+))?/.exec(c||''); if(!m) return null; if(m[4]!==undefined&&parseFloat(m[4])===0) return null; return '#'+[1,2,3].map(function(i){ var n=parseInt(m[i],10).toString(16); return n.length<2?'0'+n:n; }).join(''); }
function theme(){
  if(!S.o.theme) return;
  var c=null, meta=document.querySelector('meta[name="theme-color"]');
  if(meta&&meta.content){ var d=document.createElement('div'); d.style.color=meta.content; document.documentElement.appendChild(d); c=hex(getComputedStyle(d).color); d.remove(); }
  if(!c&&document.body) c=hex(getComputedStyle(document.body).backgroundColor);
  if(!c) c=hex(getComputedStyle(document.documentElement).backgroundColor);
  if(c&&c!==lastTheme){ lastTheme=c; post({type:'theme',color:c}); }
}
document.addEventListener('DOMContentLoaded',theme); window.addEventListener('load',theme); setInterval(theme,4000);

/* ---- local website account info (no tokens / passwords) ---- */
window.__gxAccount=function(){
  var items=[], want=/user|profile|account|name|email|login|member|premium|avatar|plan|country/i, skip=/token|secret|pass|auth|session|jwt|key|cookie|csrf/i;
  function add(store,label){
    try{ for(var i=0;i<store.length;i++){ var k=store.key(i); if(!want.test(k)||skip.test(k)) continue; var v=store.getItem(k)||'';
      try{ var o=JSON.parse(v); if(o&&typeof o==='object'){ Object.keys(o).slice(0,12).forEach(function(kk){ if(skip.test(kk)) return; var vv=o[kk]; if(vv!==null&&typeof vv!=='object') items.push({k:label+' · '+k+'.'+kk,v:String(vv).slice(0,120)}); }); continue; } }catch(e){}
      items.push({k:label+' · '+k,v:v.slice(0,120)}); } }catch(e){}
  }
  add(window.localStorage,'local'); add(window.sessionStorage,'session');
  post({type:'account',host:location.host,items:items.slice(0,40)});
};
true;
})();`;
}

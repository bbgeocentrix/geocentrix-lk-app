import type { GxSettings } from "@/lib/gx-settings";

/**
 * JavaScript injected into the GEOCENTRIX-LK website (site-owned <video>/<audio> only).
 * V6.1: more player controls, PiP icon on all supported paths, volume gestures → device volume,
 * stronger auto-stop prevention, media notification payload with progress.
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
    resume: settings.resumePlayback,
    hold: settings.holdSpeed,
  });
  return String.raw`(function(){
'use strict';
if(window.__gx){ try{ window.__gxSet(${opts}); }catch(e){} true; return; }
var S = window.__gx = { o: ${opts}, fs: null, saved: null, active: null, bgAt: 0, brv: 0.5, hideT: 0, lastVolPost: 0 };
var hiddenGet = Object.getOwnPropertyDescriptor(Document.prototype,'hidden');
var visGet = Object.getOwnPropertyDescriptor(Document.prototype,'visibilityState');
function post(o){ try{ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }catch(e){} }
window.__gxSet = function(o){ for(var k in o){ S.o[k]=o[k]; } };

/* ---- keep playing in background: hide "hidden" + undo forced pause ---- */
try{
  Object.defineProperty(document,'hidden',{configurable:true,get:function(){ return S.o.bg ? false : (hiddenGet&&hiddenGet.get?hiddenGet.get.call(document):false); }});
  Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){ return S.o.bg ? 'visible' : (visGet&&visGet.get?visGet.get.call(document):'visible'); }});
  document.addEventListener('visibilitychange',function(e){ if(S.o.bg) e.stopImmediatePropagation(); },true);
}catch(e){}

/* ---- helpers ---- */
function fmt(t){ t=Math.max(0,Math.floor(t||0)); var m=Math.floor(t/60), s=t%60; return m+':'+(s<10?'0':'')+s; }
function vids(){ return Array.prototype.slice.call(document.querySelectorAll('video')); }
function auds(){ return Array.prototype.slice.call(document.querySelectorAll('audio')); }
function allMedia(){ return vids().concat(auds()); }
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
  var v=S.active||mainVideo(); if(v){ var t=v.getAttribute('title')||v.getAttribute('aria-label')||''; if(t) return String(t).slice(0,90); }
  return (document.title||'GEOCENTRIX-LK').slice(0,90);
}

/* ---- HUD / toolbar DOM ---- */
function css(el,o){ for(var k in o){ el.style.setProperty(k.replace(/[A-Z]/g,function(c){return '-'+c.toLowerCase();}), o[k], 'important'); } }
function mk(tag,st,txt){ var e=document.createElement(tag); css(e,st||{}); if(txt!=null) e.textContent=txt; return e; }
var UI=null;
function btn(label,fn,w){
  var b=mk('button',{background:'rgba(20,40,110,.45)',color:'#F4F7FF',border:'1px solid #2F6BFF',borderRadius:'12px',boxShadow:'0 0 8px rgba(47,107,255,.7)',backdropFilter:'blur(8px)',transition:'transform .12s',minWidth:(w||40)+'px',height:'38px',font:'700 13px sans-serif',padding:'0 8px',margin:'0 3px'},label);
  b.addEventListener('touchstart',function(){ b.style.transform='scale(.9)'; },{passive:true});
  ['touchend','touchcancel'].forEach(function(n){ b.addEventListener(n,function(){ b.style.transform=''; }); });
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
  var ctl=mk('div',{display:'flex',justifyContent:'center',alignItems:'center',marginTop:'4px',flexWrap:'wrap'});
  var hud=mk('div',{position:'absolute',left:'50%',top:'42%',transform:'translate(-50%,-50%)',color:'#F4F7FF',background:'rgba(8,12,22,.78)',borderRadius:'12px',padding:'10px 16px',font:'700 18px sans-serif',display:'none',pointerEvents:'none'});
  root.appendChild(gest); root.appendChild(top); root.appendChild(bot); root.appendChild(hud);
  document.documentElement.appendChild(root);
  UI={root:root,gest:gest,top:top,bot:bot,ttl:ttl,cur:cur,dur:dur,seek:seek,ctl:ctl,hud:hud,barsVisible:true};
  top.appendChild(btn('✕',function(){ exitFs(); },36));
  top.appendChild(ttl);
  top.appendChild(btn('↻',function(){ post({type:'rotate'}); },36));
  // One PiP button: Android system window (floating window only as fallback)
  top.appendChild(btn('⧉',function(){ hideBars(); post({type:'pip'}); },36));
  ctl.appendChild(btn('«10',function(){ var v=S.fs; if(v) v.currentTime=Math.max(0,v.currentTime-10); },44));
  ctl.appendChild(UI.play=btn('❚❚',function(b){ var v=S.fs; if(!v) return; if(v.paused){ v.play(); b.textContent='❚❚'; } else { v.pause(); b.textContent='▶'; } },44));
  ctl.appendChild(btn('10»',function(){ var v=S.fs; if(v) v.currentTime=Math.min(v.duration||1e9,v.currentTime+10); },44));
  ctl.appendChild(btn('1×',function(b){ var v=S.fs; if(!v) return; var rates=[0.5,0.75,1,1.25,1.5,2]; var i=rates.indexOf(v.playbackRate); v.playbackRate=rates[(i+1)%rates.length]; b.textContent=v.playbackRate+'×'; },44));
  ctl.appendChild(btn('MUTE',function(b){ var v=S.fs; if(!v) return; v.muted=!v.muted; b.textContent=v.muted?'UNMUTE':'MUTE'; },52));
  ctl.appendChild(btn('HQ',function(){ quality(); },40));
  ctl.appendChild(btn('LOOP',function(b){ var v=S.fs; if(!v) return; v.loop=!v.loop; b.textContent=v.loop?'LOOP ✓':'LOOP'; },52));
  ctl.appendChild(btn('FIT',function(){ var v=S.fs; if(v) css(v,{objectFit:v.style.objectFit==='contain'?'cover':'contain'}); },40));
  ctl.appendChild(btn('SLEEP',function(b){ var list=[0,15,30,60]; S.sleep=list[(list.indexOf(S.sleep||0)+1)%4];
    clearTimeout(S.sleepT); if(S.sleep) S.sleepT=setTimeout(function(){ allMedia().forEach(function(x){ x.pause(); }); S.sleep=0; b.textContent='SLEEP'; },S.sleep*60000);
    b.textContent=S.sleep?S.sleep+'m':'SLEEP'; },52));
  ctl.appendChild(btn('🔒',function(){ setLock(true); },40));
  UI.unlock=btn('🔓 Unlock',function(){ setLock(false); },90);
  css(UI.unlock,{position:'absolute',left:'12px',top:'45%',display:'none'}); root.appendChild(UI.unlock);
  bot.appendChild(seekRow); bot.appendChild(ctl);
  return UI;
}
function setLock(on){
  S.locked=on; if(!UI) return; css(UI.unlock,{display:on?'block':'none'});
  if(on) hideBars(); else showBars();
}

/* ---- remember position (long videos, this device only) ---- */
function posKey(v){ return 'gx_pos:'+location.pathname+':'+Math.round(v.duration); }
function canResume(v){ return S.o.resume && isFinite(v.duration) && v.duration>120; }
function resume(v){
  if(v.__gxResumed===v.currentSrc||!canResume(v)) return; v.__gxResumed=v.currentSrc;
  try{ var t=Number(localStorage.getItem(posKey(v))); if(t>15&&t<v.duration-30&&v.currentTime<5){ v.currentTime=t; flash('Resumed '+fmt(t)); } }catch(e){}
}
function savePos(v){ if(canResume(v)&&v.currentTime>15) try{ localStorage.setItem(posKey(v),String(Math.floor(v.currentTime))); }catch(e){} }

/* ---- keyboard / TV remote ---- */
document.addEventListener('keydown',function(e){
  var v=S.fs; if(!v||S.locked) return;
  var k=e.key;
  if(k===' '||k==='k'||k==='MediaPlayPause'){ if(v.paused) v.play(); else v.pause(); }
  else if(k==='ArrowLeft') v.currentTime=Math.max(0,v.currentTime-10);
  else if(k==='ArrowRight') v.currentTime=Math.min(v.duration||1e9,v.currentTime+10);
  else if(k==='ArrowUp') v.volume=Math.min(1,v.volume+0.1);
  else if(k==='ArrowDown') v.volume=Math.max(0,v.volume-0.1);
  else if(k==='m') v.muted=!v.muted;
  else if(k==='Escape') exitFs();
  else return;
  e.preventDefault(); showBars();
},true);

function showBars(){
  if(!UI||S.locked) return;
  UI.barsVisible=true;
  css(UI.top,{opacity:'1',pointerEvents:'auto'});
  css(UI.bot,{opacity:'1',pointerEvents:'auto'});
  clearTimeout(S.hideT);
  S.hideT=setTimeout(function(){ if(!UI) return; UI.barsVisible=false; css(UI.top,{opacity:'0',pointerEvents:'none'}); css(UI.bot,{opacity:'0',pointerEvents:'none'}); },3500);
}
function hideBars(){
  if(!UI) return; clearTimeout(S.hideT); UI.barsVisible=false;
  css(UI.top,{opacity:'0',pointerEvents:'none'}); css(UI.bot,{opacity:'0',pointerEvents:'none'});
}
function flash(msg){
  if(!UI) return;
  UI.hud.textContent=msg; css(UI.hud,{display:'block'});
  clearTimeout(UI.hud._t); UI.hud._t=setTimeout(function(){ css(UI.hud,{display:'none'}); },700);
}

/* ---- play/pause icon follows the real state ---- */
function syncPlay(){
  var v=S.fs; if(!v) return; var t=v.paused?'▶':'❚❚';
  if(UI&&UI.play) UI.play.textContent=t;
  if(S.mini) S.mini.play.textContent=t;
}

/* ---- quality: page's own HLS levels or labelled <source> tags ---- */
function quality(){
  var v=S.fs; if(!v) return;
  var h=window.hls;
  if(h&&h.media===v&&h.levels&&h.levels.length>1){
    var n=h.autoLevelEnabled?0:h.currentLevel+1; if(n>=h.levels.length) n=-1;
    h.currentLevel=n; flash(n<0?'Auto':h.levels[n].height+'p'); return;
  }
  var list=Array.prototype.filter.call(v.querySelectorAll('source'),function(s){ return s.src&&qname(s); });
  if(list.length<2){ flash('One quality only'); return; }
  var i=list.map(function(s){return s.src;}).indexOf(v.currentSrc), next=list[(i+1)%list.length];
  var t=v.currentTime, paused=v.paused;
  v.addEventListener('loadedmetadata',function(){ v.currentTime=t; if(!paused) v.play(); },{once:true});
  v.src=next.src; flash(qname(next));
}
function qname(s){ return s.getAttribute('label')||s.getAttribute('data-quality')||s.getAttribute('size')||s.getAttribute('res'); }

/* ---- floating mini window ---- */
function miniOn(){
  var v=S.fs; if(!v||S.mini) return;
  var w=Math.min(320,window.innerWidth*0.65), h=w*9/16;
  var x=window.innerWidth-w-8, y=window.innerHeight-h-90;
  var box=mk('div',{position:'fixed',width:w+'px',height:h+'px',zIndex:'2147483647',touchAction:'none'});
  var bar=mk('div',{position:'absolute',left:'0',right:'0',bottom:'0',display:'flex',justifyContent:'center'});
  function place(){ x=Math.max(0,Math.min(window.innerWidth-w,x)); y=Math.max(0,Math.min(window.innerHeight-h,y));
    css(box,{left:x+'px',top:y+'px'}); css(v,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'}); }
  var play=btn('❚❚',function(){ if(v.paused) v.play(); else v.pause(); },40);
  bar.appendChild(play);
  bar.appendChild(btn('⛶',function(){ miniOff(); },40));
  bar.appendChild(btn('✕',function(){ v.pause(); exitFs(); },40));
  box.appendChild(bar); document.documentElement.appendChild(box);
  var dx=0, dy=0;
  box.ontouchstart=function(e){ dx=e.touches[0].clientX-x; dy=e.touches[0].clientY-y; };
  box.ontouchmove=function(e){ e.preventDefault(); x=e.touches[0].clientX-dx; y=e.touches[0].clientY-dy; place(); };
  S.mini={box:box,play:play};
  css(UI.root,{display:'none'}); place(); syncPlay(); post({type:'fs',on:false});
}
function miniOff(){
  if(!S.mini) return;
  S.mini.box.remove(); S.mini=null;
  if(!S.fs) return;
  css(S.fs,{left:'0',top:'0',width:'100vw',height:'100vh'}); css(UI.root,{display:'block'}); showBars(); post({type:'fs',on:true});
}

/* ---- fullscreen enter / exit ---- */
function enterFs(v){
  if(!S.o.tools||!v) return;
  buildUI();
  if(S.fs) exitFs();
  S.fs=v; S.saved={parent:v.parentNode,next:v.nextSibling,style:v.getAttribute('style')||''};
  css(v,{position:'fixed',left:'0',top:'0',width:'100vw',height:'100vh',zIndex:'2147483646',objectFit:'contain',background:'#000',maxWidth:'none',maxHeight:'none'});
  document.documentElement.appendChild(v);
  css(UI.root,{display:'block'});
  showBars();
  UI.ttl.textContent=title();
  try{ v.play(); }catch(e){}
  post({type:'fs',on:true});
  bindGestures();
  tick();
}
function exitFs(){
  if(!S.fs||!S.saved) return;
  var v=S.fs;
  setLock(false); endHold(); savePos(v);
  if(S.mini){ S.mini.box.remove(); S.mini=null; }
  try{ if(document.pictureInPictureElement===v) document.exitPictureInPicture(); }catch(e){}
  if(S.saved.parent){ if(S.saved.next) S.saved.parent.insertBefore(v,S.saved.next); else S.saved.parent.appendChild(v); }
  if(S.saved.style) v.setAttribute('style',S.saved.style); else v.removeAttribute('style');
  S.fs=null; S.saved=null;
  if(UI) css(UI.root,{display:'none'});
  post({type:'fs',on:false});
}

/* ---- gestures: brightness (left), volume→device (right), seek ---- */
var g={mode:null,x0:0,y0:0,t0:0,v0:0,lastTap:0,tapX:0};
function endHold(){
  clearTimeout(g.holdT);
  if(g.held&&S.fs) S.fs.playbackRate=g.rate;
  var was=g.held; g.held=false; return was;
}
function bindGestures(){
  if(!UI) return;
  var el=UI.gest;
  el.ontouchstart=function(e){
    if(!e.touches||!e.touches[0]) return;
    var t=e.touches[0]; g.x0=t.clientX; g.y0=t.clientY; g.t0=Date.now(); g.mode=null;
    var v=S.fs; g.v0=v?v.currentTime:0;
    endHold();
    if(S.o.hold&&!S.locked) g.holdT=setTimeout(function(){ if(!S.fs||S.fs.paused) return; g.held=true; g.rate=S.fs.playbackRate; S.fs.playbackRate=2; flash('2× »'); },600);
  };
  el.ontouchcancel=function(){ endHold();
  };
  el.ontouchmove=function(e){
    if(!e.touches||!e.touches[0]||!S.fs||S.locked||g.held) return;
    var t=e.touches[0]; var dx=t.clientX-g.x0, dy=t.clientY-g.y0;
    if(!g.mode){
      if(Math.abs(dx)<12&&Math.abs(dy)<12) return;
      clearTimeout(g.holdT);
      if(Math.abs(dx)>Math.abs(dy)&&S.o.gs) g.mode='seek';
      else if(t.clientX<window.innerWidth*0.45&&S.o.gb) g.mode='br';
      else if(t.clientX>window.innerWidth*0.55&&S.o.gv) g.mode='vol';
      else return;
    }
    e.preventDefault();
    if(g.mode==='seek'){
      var sec=dx/8; S.fs.currentTime=Math.max(0,Math.min(S.fs.duration||1e9,g.v0+sec));
      flash((sec>=0?'+':'')+Math.round(sec)+'s');
    }else if(g.mode==='br'){
      var d=-dy/220; S.brv=Math.max(0,Math.min(1,S.brv+d));
      post({type:'brightness',value:S.brv});
      flash('☀ '+Math.round(S.brv*100)+'%');
      g.y0=t.clientY;
    }else if(g.mode==='vol'){
      // Player volume (works inside WebView; phone volume keys set the maximum)
      var vv=Math.max(0,Math.min(1,S.fs.volume-dy/220));
      S.fs.muted=false; S.fs.volume=vv;
      flash('🔊 '+Math.round(vv*100)+'%');
      g.y0=t.clientY;
    }
    showBars();
  };
  el.ontouchend=function(e){
    var now=Date.now();
    if(endHold()||S.locked){ g.mode=null; return; }
    if(g.mode){ g.mode=null; return; }
    // double-tap skip / play-pause
    if(now-g.lastTap<320){
      var x=g.x0, w=window.innerWidth;
      if(x<w*0.35){ if(S.fs) S.fs.currentTime=Math.max(0,S.fs.currentTime-10); flash('« 10s'); }
      else if(x>w*0.65){ if(S.fs) S.fs.currentTime=Math.min(S.fs.duration||1e9,S.fs.currentTime+10); flash('10s »'); }
      else if(S.fs){ if(S.fs.paused) S.fs.play(); else S.fs.pause(); flash(S.fs.paused?'❚❚':'▶'); }
      g.lastTap=0;
    }else{
      g.lastTap=now;
      if(UI&&UI.barsVisible){ /* leave bars */ } else showBars();
    }
  };
}

/* ---- overlay button on each video ---- */
function decorate(v){
  if(v.__gxBtn||!S.o.tools) return;
  v.__gxBtn=true;
  var wrap=v.parentElement;
  if(wrap){ try{ var cs=getComputedStyle(wrap); if(cs.position==='static') wrap.style.position='relative'; }catch(e){} }
  var b=mk('button',{position:'absolute',right:'8px',bottom:'8px',zIndex:'50',background:'rgba(8,12,22,.82)',color:'#F4F7FF',border:'1px solid #2C58A8',borderRadius:'10px',width:'40px',height:'36px',font:'700 16px sans-serif'},'⛶');
  b.addEventListener('click',function(e){ e.preventDefault(); e.stopPropagation(); enterFs(v); });
  (wrap||document.body).appendChild(b);
  // inline double-tap helpers
  if(S.o.helpers){
    var last=0;
    v.addEventListener('click',function(e){
      var n=Date.now(); if(n-last<300){ var r=v.getBoundingClientRect(); var x=e.clientX-r.left;
        if(x<r.width*0.4) v.currentTime=Math.max(0,v.currentTime-10);
        else if(x>r.width*0.6) v.currentTime=Math.min(v.duration||1e9,v.currentTime+10);
        last=0;
      }else last=n;
    });
  }
}

/* ---- media state → notification ---- */
function report(){
  if(!S.o.media) return;
  var v=S.active||S.fs||mainVideo();
  if(!v){ if(S.had){ S.had=false; post({type:'media',video:!!(v&&v.videoWidth),playing:false,title:'',current:0,duration:0}); } return; }
  if(v.paused&&S.lastPaused===v) return;
  S.lastPaused=v.paused?v:null; S.had=true;
  post({
    type:'media',
    playing:!v.paused&&!v.ended,
    title:title(),
    current:v.currentTime||0,
    duration:isFinite(v.duration)?v.duration:0,
    rate:v.playbackRate||1,
    muted:!!v.muted
  });
}
function tick(){
  if(UI&&S.fs){
    var v=S.fs;
    UI.cur.textContent=fmt(v.currentTime);
    UI.dur.textContent=fmt(v.duration);
    if(isFinite(v.duration)&&v.duration>0) UI.seek.value=String(Math.round(1000*v.currentTime/v.duration));
    UI.ttl.textContent=title();
  }
  report();
  var a=S.active; if(a&&!a.paused&&(S.n=(S.n||0)+1)%5===0) savePos(a);
}
setInterval(tick,1000);

/* ---- track active media + prevent unwanted auto-pause ---- */
function watch(el){
  if(el.__gxWatch) return; el.__gxWatch=true;
  ['play','playing'].forEach(function(ev){ el.addEventListener(ev,function(){ S.active=el; resume(el); syncPlay(); report(); }); });
  ['pause','ended'].forEach(function(ev){ el.addEventListener(ev,function(){ syncPlay(); report(); }); });
  // If the page pauses immediately after we went to background, undo it when bg play is on
  el.addEventListener('pause',function(){
    if(S.o.bg && S.bgAt && (Date.now()-S.bgAt)<1800){
      try{ el.play(); }catch(e){}
    }
  });
}
function scan(){
  vids().forEach(function(v){ decorate(v); watch(v); });
  auds().forEach(watch);
}
scan();
var mo=new MutationObserver(function(){ if(S.scanT) return; S.scanT=setTimeout(function(){ S.scanT=0; scan(); },300); });
try{ mo.observe(document.documentElement,{childList:true,subtree:true}); }catch(e){}
setInterval(scan,10000);

/* ---- PiP view: style the video where it is (moving it can turn it black) ---- */
function pipView(on){
  var v=S.fs||S.pip&&S.pip.v||mainVideo(); if(!v) return;
  if(S.fs){ if(S.mini) miniOff(); css(UI.root,{display:on?'none':'block'}); if(!on) showBars(); }
  else if(on&&!S.pip){ S.pip={v:v,style:v.getAttribute('style')||''};
    css(v,{position:'fixed',left:'0',top:'0',width:'100vw',height:'100vh',zIndex:'2147483647',objectFit:'contain',background:'#000',maxWidth:'none',maxHeight:'none'}); }
  else if(!on&&S.pip){ S.pip.v.setAttribute('style',S.pip.style); S.pip=null; }
  if(on) v.play();
}

/* ---- app → page commands ---- */
window.__gxCmd=function(cmd){
  var el=S.active||S.fs||mainVideo();
  if(!el) return;
  try{
    if(cmd==='toggle'){ if(el.paused) el.play(); else el.pause(); }
    else if(cmd==='play') el.play();
    else if(cmd==='pause'||cmd==='stop') el.pause();
    else if(cmd==='exitFs') exitFs();
    else if(cmd==='pipOn') pipView(true);
    else if(cmd==='pipOff') pipView(false);
  }catch(e){}
  report();
};
window.__gxMedia=window.__gxCmd;
window.__gxExitFs=function(){ exitFs(); };
window.__gxBr=function(v){ S.brv=Math.max(0,Math.min(1,Number(v)||0.5)); };
window.__gxBg=function(isBg){
  S.bgAt=isBg?Date.now():0;
  // Audio-only path: keep reporting so notification player stays alive
  if(isBg) report();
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

/* ---- export / import non-secret site data helpers ---- */
window.__gxExportData=function(){
  var out={local:{},session:{},at:Date.now()};
  var skip=/token|secret|pass|auth|session|jwt|key|cookie|csrf/i;
  try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(skip.test(k)) continue; out.local[k]=localStorage.getItem(k); } }catch(e){}
  try{ for(var j=0;j<sessionStorage.length;j++){ var kk=sessionStorage.key(j); if(skip.test(kk)) continue; out.session[kk]=sessionStorage.getItem(kk); } }catch(e){}
  post({type:'exportData',payload:out});
};
window.__gxImportData=function(json){
  try{
    var data=typeof json==='string'?JSON.parse(json):json;
    var skip=/token|secret|pass|auth|session|jwt|key|cookie|csrf/i;
    if(data&&data.local){ Object.keys(data.local).forEach(function(k){ if(!skip.test(k)) try{ localStorage.setItem(k,data.local[k]); }catch(e){} }); }
    if(data&&data.session){ Object.keys(data.session).forEach(function(k){ if(!skip.test(k)) try{ sessionStorage.setItem(k,data.session[k]); }catch(e){} }); }
    post({type:'importData',ok:true});
  }catch(e){ post({type:'importData',ok:false}); }
};

/* ---- modern UI polish: outlines, fade-in text, subtle theme transitions ---- */
(function polish(){
  try{
    var st=document.createElement('style');
    st.id='gx-modern-v7';
    st.textContent=[
      '@keyframes gxFadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
      '@keyframes gxTextGlow{0%,100%{text-shadow:0 0 0 transparent}50%{text-shadow:0 0 8px rgba(34,228,255,.35)}}',
      'h1,h2,h3,.title,.heading,header h1,header h2{animation:gxFadeIn .7s ease both}',
      'p,li,.card,.panel,.box{animation:gxFadeIn .55s ease both}',
      'button,a.btn,.btn,input,select,textarea,.chip,.tag{transition:border-color .25s,box-shadow .25s,transform .12s,background .25s,color .3s!important}',
      'button,a.btn,.btn{border:1px solid rgba(47,91,255,.55)!important;border-radius:12px!important}',
      'button:hover,a.btn:hover,.btn:hover{box-shadow:0 0 12px rgba(34,228,255,.35)!important}',
      'input,select,textarea{border:1.5px solid rgba(47,91,255,.4)!important;border-radius:10px!important;transition:border-color .3s,box-shadow .3s!important}',
      'input:focus,select:focus,textarea:focus{border-color:#22E4FF!important;box-shadow:0 0 0 2px rgba(34,228,255,.25)!important;outline:none!important}',
      'img,video{border-radius:10px;transition:box-shadow .3s,transform .2s}',
      '.card,.panel,.box,article,section.card{border:1px solid rgba(47,91,255,.28)!important;border-radius:14px!important;transition:border-color .3s,box-shadow .3s}',
      'a{transition:color .25s,opacity .25s}',
      'body,html{transition:background-color .5s ease,color .4s ease!important}',
      '*:focus-visible{outline:2px solid #22E4FF!important;outline-offset:2px}'
    ].join('');
    (document.head||document.documentElement).appendChild(st);
  }catch(e){}
})();
true;
})();`;
}

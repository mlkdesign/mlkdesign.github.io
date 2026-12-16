/* Original SCRIDE motion, adapted to the full responsive vertical page. */
(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const gs = window.gsap;
  const loader = $('.preloader');
  if ('scrollRestoration' in history) history.scrollRestoration='manual';
  window.scrollTo(0,0);
  let scroll = null, introDone = false, introTimeline = null, hop = null;
  const api = { get scroll() { return scroll; }, get ready() { return introDone; } };
  window.ScrideMotion = api;
  const unlock = () => {
    document.body.classList.remove('is-loading');
    if (loader) { loader.hidden = true; loader.setAttribute('aria-hidden', 'true'); }
    scroll?.start();
  };
  if (!gs) {
    unlock(); $$('.reveal').forEach(el => el.classList.add('is-visible')); return;
  }
  document.documentElement.classList.add('motion-ready');
  function configureScroll() {
    scroll?.destroy(); scroll = null;
    if (fine.matches && !reduced.matches && window.Lenis) {
      scroll = new Lenis({ duration: .7, wheelMultiplier: .7, smoothWheel: true, syncTouch: false, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
      if (!introDone) scroll.stop();
    }
  }
  configureScroll();

  // Keep real words intact, preserve the original coloured spans and line breaks.
  const headings = $$('.heading.reveal, .builder-intro h3, .footer-wordmark');
  const tears = headings.map(title => {
    const textNodes = [], walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) if (walker.currentNode.textContent.trim()) textNodes.push(walker.currentNode);
    textNodes.forEach(node => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(document.createTextNode(part)); return; }
        const word = document.createElement('span'); word.className = 'motion-word';
        for (const char of part) { const el = document.createElement('span'); el.className = 'motion-char'; el.textContent = char; word.append(el); }
        frag.append(word);
      }); node.replaceWith(frag);
    });
    const chars = $$('.motion-char', title);
    return { title, chars, states: chars.map((el, i) => ({ x:0, y:0, b:0, r:0, o:1, seed:Math.sin(i * 13.37) })) };
  });
  const pointer = { x:innerWidth/2, y:innerHeight/2, nx:0, ny:0, moved:false };
  const glow = $('.cursor-glow');
  gs.set(glow, {x:pointer.x,y:pointer.y,opacity:0});
  const glowX = gs.quickTo(glow, 'x', {duration:.9,ease:'power3.out'});
  const glowY = gs.quickTo(glow, 'y', {duration:.9,ease:'power3.out'});
  addEventListener('pointermove', e => {
    if (!fine.matches || reduced.matches || e.pointerType === 'touch') return;
    pointer.x=e.clientX; pointer.y=e.clientY;
    pointer.nx=e.clientX/innerWidth*2-1; pointer.ny=e.clientY/innerHeight*2-1;
    if (!pointer.moved) { pointer.moved=true; gs.to(glow,{opacity:1,duration:1.2,overwrite:true}); }
    glowX(pointer.x); glowY(pointer.y);
  }, {passive:true});
  document.addEventListener('pointerleave',()=>{ pointer.moved=false; gs.to(glow,{opacity:0,duration:.8,overwrite:true}); });
  addEventListener('blur',()=>{ pointer.moved=false; gs.to(glow,{opacity:0,duration:.8,overwrite:true}); });

  const hero = $('.hero'), heroCopy = $$('.hero .reveal');
  const art = $$('.hero-platform, .hero-mobile-platform');
  const rocks = $$('.hero-rock');
  const letters = $$('.preloader__logo > .ltr');
  gs.set('.nav', {yPercent:-140,opacity:0});
  gs.set('.reveal',{opacity:0,y:46,scaleY:1.12,filter:'blur(18px)',transformOrigin:'50% 100%'});
  gs.set(art,{opacity:0,y:260,scale:.94,rotationX:22,transformPerspective:1600,transformOrigin:'50% 0%',filter:'blur(28px)'});
  gs.set(rocks[0],{opacity:0,x:-90,y:220,filter:'blur(22px)'});
  gs.set(rocks[1],{opacity:0,x:90,y:260,filter:'blur(22px)'});
  if (!reduced.matches) {
    hop=gs.timeline({repeat:-1,repeatDelay:.15});
    hop.to(letters,{keyframes:[{y:'-14%',duration:.28,ease:'power2.out'},{y:'0%',duration:.32,ease:'power2.in'}],stagger:.09});
  }
  const revealMedia=$$('.ecosystem-card, .builder, .gallery-item, .control-main, .control-thumbs');
  revealMedia.forEach(el=>{el.classList.add('motion-visual');gs.set(el,{opacity:0,y:30,filter:'blur(20px)'});});
  let entryObserver;
  // The invisible final label reserves the exact final width throughout counting.
  const counters = $$('.office-count strong, .metric > strong, .game-facts strong').map(el => {
    const label = el.textContent.trim(), match = label.match(/^([\d,.]+)(.*)$/);
    if (!match) return null;
    const final = Number(match[1].replace(/,/g, ''));
    if (!Number.isFinite(final)) return null;
    const decimals = (match[1].split('.')[1] || '').length;
    el.classList.add('appearance-counter'); el.setAttribute('aria-label', label);
    const reserve = document.createElement('span'), value = document.createElement('span');
    reserve.className = 'counter-reserve'; value.className = 'counter-value';
    reserve.setAttribute('aria-hidden', 'true'); value.setAttribute('aria-hidden', 'true');
    reserve.textContent = label; value.textContent = label;
    el.replaceChildren(reserve, value);
    return { el, value, label, final, decimals, suffix:match[2], started:false };
  }).filter(Boolean);
  function startCounter(counter) {
    if (counter.started) return;
    counter.started = true;
    if (reduced.matches) return;
    const state = {value:0};
    gs.to(state, {value:counter.final, duration:1.7, ease:'power2.out', onUpdate:()=>{
      counter.value.textContent = state.value.toLocaleString('en-US', {
        minimumFractionDigits:counter.decimals, maximumFractionDigits:counter.decimals,
        useGrouping:counter.label.includes(',')
      }) + counter.suffix;
    }, onComplete:()=>{counter.value.textContent=counter.label;}});
  }
  function reveal(el) {
    if (el.closest('.hero') && !introDone) return;
    el.classList.add('is-visible');
    gs.fromTo(el,{opacity:0,y:46,scaleY:1.1,filter:'blur(18px)'},{opacity:1,y:0,scaleY:1,filter:'blur(0px)',duration:reduced.matches ? 0 : 1.5,ease:'expo.out',overwrite:true,clearProps:'filter,transform,opacity'});
  }
  function observeSections() {
    if ('IntersectionObserver' in window) {
      const counterObserver = new IntersectionObserver(entries=>entries.forEach(entry=>{
        if (!entry.isIntersecting) return;
        startCounter(counters.find(counter=>counter.el===entry.target));
        counterObserver.unobserve(entry.target);
      }), {threshold:.15});
      counters.forEach(counter=>counterObserver.observe(counter.el));
    } else counters.forEach(startCounter);
    if (!('IntersectionObserver' in window)) { $$('.reveal').forEach(reveal); gs.set(revealMedia,{opacity:1,y:0,filter:'none'}); return; }
    entryObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){
        if(entry.target.classList.contains('motion-visual'))gs.to(entry.target,{opacity:1,y:0,filter:'blur(0px)',duration:reduced.matches?0:1.5,ease:'expo.out',clearProps:'filter,transform,opacity'});
        else reveal(entry.target);
        entryObserver.unobserve(entry.target);
      }
    }),{threshold:.08,rootMargin:'0px 0px -25px 0px'});
    [...$$('.reveal:not(.hero .reveal)'),...revealMedia].forEach(el=>entryObserver.observe(el));
  }
  function finishImmediately() {
    introTimeline?.kill(); hop?.kill(); introDone=true; unlock();
    gs.set(['.nav',...art,...rocks],{opacity:1,x:0,y:0,yPercent:0,scale:1,rotationX:0,filter:'none'});
    gs.set(rocks,{clearProps:'transform'});
    heroCopy.forEach(el=>{el.classList.add('is-visible');gs.set(el,{opacity:1,y:0,scaleY:1,filter:'none'});});
    observeSections();
  }
  const minTime=new Promise(resolve=>setTimeout(resolve,reduced.matches?0:1900));
  const waitLoad=document.readyState==='complete'?Promise.resolve():new Promise(resolve=>addEventListener('load',resolve,{once:true}));
  const fonts=document.fonts?document.fonts.ready:Promise.resolve();
  // Resolve even if one image/font fails to load. Never leave the visitor behind an endless loader.
  const assetReady=Promise.race([Promise.all([waitLoad,fonts]),new Promise(resolve=>setTimeout(resolve,5000))]);
  Promise.all([minTime,assetReady]).then(()=>{
    if(reduced.matches){finishImmediately();return;}
    heroCopy.forEach(el=>el.classList.add('is-visible'));
    introTimeline=gs.timeline({defaults:{ease:'expo.out'}})
      .add(()=>hop?.pause(),0)
      .to(letters,{y:'0%',duration:.25,ease:'power2.out'},0)
      .to(letters,{filter:'blur(14px)',opacity:0,duration:.9,ease:'power2.inOut',stagger:.07},.2)
      .to('.preloader__caption',{filter:'blur(10px)',opacity:0,duration:.8,ease:'power2.inOut'},.3)
      .to(loader,{opacity:0,duration:.9,ease:'power2.inOut'},.95)
      .add(()=>{document.body.classList.remove('is-loading');scroll?.start();},1)
      .to('.nav',{yPercent:0,opacity:1,duration:1.6},1.1)
      .to(heroCopy,{opacity:1,y:0,scaleY:1,filter:'blur(0px)',duration:1.6,stagger:.1,clearProps:'filter,transform,opacity'},1.15)
      .to(art,{opacity:1,y:0,scale:1,rotationX:0,filter:'blur(0px)',duration:2.2,clearProps:'filter'},1.4)
      .to(rocks,{opacity:1,x:0,y:0,filter:'blur(0px)',duration:2.4,stagger:.08,clearProps:'filter,transform'},1.5)
      .add(()=>{introDone=true;unlock();observeSections();},2.3);
  }).catch(finishImmediately);

  // Original local repulsion/blur: the cursor gently tears the nearby letters apart.
  function tearLetters(group,dt) {
    const box=group.title.getBoundingClientRect(), R=90*Math.min(1.25,innerWidth/1440);
    if(box.bottom<0||box.top>innerHeight)return;
    const near=pointer.moved&&pointer.x>box.left-R&&pointer.x<box.right+R&&pointer.y>box.top-R&&pointer.y<box.bottom+R;
    if(!near&&!group.states.some(st=>st.b>.01||Math.abs(st.x)>.01||Math.abs(st.y)>.01))return;
    const targets=group.chars.map((el,i)=>{
      const st=group.states[i];let x=0,y=0,b=0,r=0,o=1;
      if(near){const rect=el.getBoundingClientRect();const dx=rect.left+rect.width/2-st.x-pointer.x,dy=rect.top+rect.height/2-st.y-pointer.y;
        const f=clamp(1-Math.hypot(dx,dy)/R,0,1);
        if(f>0){const e=f*f*(3-2*f),angle=Math.atan2(dy,dx)+st.seed*.4;x=Math.cos(angle)*e*12;y=Math.sin(angle)*e*9;b=e*3.5;r=st.seed*e*7;o=1-e*.25;}}
      return {x,y,b,r,o};
    });
    group.chars.forEach((el,i)=>{
      const st=group.states[i],t=targets[i],k=1-Math.pow(1-(t.b>st.b?.18:.07),dt);
      for(const key of ['x','y','b','r','o'])st[key]=lerp(st[key],t[key],k);
      if(Math.abs(st.x)+Math.abs(st.y)+st.b>.02){el.style.transform=`translate3d(${st.x.toFixed(2)}px,${st.y.toFixed(2)}px,0) rotate(${st.r.toFixed(2)}deg)`;el.style.filter=st.b>.15?`blur(${st.b.toFixed(2)}px)`:'';el.style.opacity=st.o.toFixed(3);}
      else{el.style.transform='';el.style.filter='';el.style.opacity='';}
    });
  }
  const visual=$('.hero-platform'), monitor=$('.game-monitor');
  const tilt={x:0,y:0,bend:0,stretch:0,mx:0,my:0};
  const ecosystem=$('.ecosystem'), ecoCards=$$('.ecosystem-card');
  function alignEcosystem(){
    if(innerWidth<=768){ecosystem.style.removeProperty('--eco-x');ecoCards.forEach(el=>el.style.removeProperty('margin-top'));return;}
    const rect=$('.ecosystem-cards').getBoundingClientRect();
    // Begin at the first visible pixel and settle below the navigation.
    const progress=reduced.matches?1:clamp((innerHeight-rect.top)/(innerHeight-110),0,1);
    const eased=1-Math.pow(1-progress,2);
    const rail=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rail'))||190;
    const gap=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap'))||30;
    ecosystem.style.setProperty('--eco-x',`${(-eased*(rail+gap)).toFixed(2)}px`);
    ecoCards.forEach((el,i)=>{el.style.marginTop=`${(i*60*(1-eased)).toFixed(2)}px`;});
  }
  const rockMotion=$$('.hero-rock, .game-rock').map(el=>({el,x:0,y:0,base:el.classList.contains('hero-rock-right')?'var(--hero-rock-pose)':el.classList.contains('game-rock')?'rotate(-60deg) scaleY(-1)':''}));
  gs.ticker.add((time,deltaTime)=>{
    scroll?.raf(time*1000);
    if(introDone)alignEcosystem();
    // Translate the entire scene, including copy and backdrop, independently of pointer motion.
    if(introDone && !reduced.matches) {
      const distance=clamp(window.scrollY,0,hero.offsetHeight/.55);
      hero.style.transform=`translate3d(0,${(distance*.45).toFixed(2)}px,0)`;
    } else { hero.style.removeProperty('transform'); }
    if(!introDone||reduced.matches||!fine.matches||document.hidden)return;
    const dt=Math.min(deltaTime/16.667,3), k=1-Math.pow(.94,dt);
    tears.forEach(group=>tearLetters(group,dt));
    if(!pointer.moved)return;
    tilt.x=lerp(tilt.x,pointer.nx*7,k);tilt.y=lerp(tilt.y,-pointer.ny*5,k);
    const velocity=clamp(scroll?.velocity||0,-60,60);
    tilt.bend=lerp(tilt.bend,velocity*.22,k);tilt.stretch=lerp(tilt.stretch,Math.abs(velocity)*.0028,k);
    const bounds=hero.getBoundingClientRect();
    if(bounds.bottom>0){visual.style.transform=`perspective(1800px) rotateX(${(tilt.y+tilt.bend).toFixed(3)}deg) rotateY(${tilt.x.toFixed(3)}deg) skewX(${(tilt.bend*.18).toFixed(3)}deg) scale(${(1-tilt.stretch*.25).toFixed(4)},${(1+tilt.stretch).toFixed(4)})`;}
    const mr=monitor.getBoundingClientRect();if(mr.bottom>0&&mr.top<innerHeight){tilt.mx=lerp(tilt.mx,pointer.nx*4,k);tilt.my=lerp(tilt.my,-pointer.ny*3,k);monitor.style.transform=`perspective(2000px) rotateY(${tilt.mx.toFixed(3)}deg) rotateX(${tilt.my.toFixed(3)}deg)`;}
    rockMotion.forEach(st=>{const b=st.el.getBoundingClientRect();if(b.bottom<-200||b.top>innerHeight+200)return;const dx=pointer.x-(b.left+b.width/2),dy=pointer.y-(b.top+b.height/2),d=Math.hypot(dx,dy)||1,amount=.7*Math.sqrt(d);st.x=lerp(st.x,dx/d*amount,k*.65);st.y=lerp(st.y,dy/d*amount*.6,k*.65);st.el.style.transform=`translate3d(${st.x.toFixed(2)}px,${st.y.toFixed(2)}px,0) ${st.base}`;});
  });
  $$('.button:not(.button-outline)').forEach(button=>button.addEventListener('pointermove',e=>{const r=button.getBoundingClientRect();button.style.setProperty('--mx',`${e.clientX-r.left}px`);button.style.setProperty('--my',`${e.clientY-r.top}px`);}));
  function resetMotion() {
    configureScroll();
    if(reduced.matches){if(!introDone)finishImmediately();gs.set(revealMedia,{opacity:1,y:0,filter:'none'});ecosystem.style.removeProperty('--eco-x');ecoCards.forEach(el=>el.style.removeProperty('margin-top')); gs.set(glow,{opacity:0});tears.forEach(g=>g.chars.forEach(el=>{el.style.transform='';el.style.filter='';el.style.opacity='';}));gs.set(visual,{clearProps:'transform'});gs.set(monitor,{clearProps:'transform'});rockMotion.forEach(st=>{st.el.style.transform=st.base;});}
  }
  reduced.addEventListener('change',resetMotion);fine.addEventListener('change',resetMotion);
  addEventListener('pageshow',e=>{if(e.persisted){introDone=true;unlock();}});
})();

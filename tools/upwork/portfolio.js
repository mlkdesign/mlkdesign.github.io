import { CONFIG } from './portfolio-config.js?v=20261203-marketing';
export { CONFIG };
const params = new URLSearchParams(location.search);
const type = Object.hasOwn(CONFIG.types, params.get('type')) ? params.get('type') : 'default';
const variant = CONFIG.types[type];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const language = () => document.documentElement.lang === 'uk' ? 'uk' : 'en';
let activeFilter = variant?.filter || 'all';
let cards = [], localeSetter = (el,value) => { el.textContent = value; };
export function marketingCopy(code) {
  const copy = Object.fromEntries(Object.entries(CONFIG.copy).map(([key,value]) => [key,value[code]]));
  if (variant) { copy.heroTitle = variant.headline[code]; copy.heroDescription = variant.description[code]; }
  return copy;
}
export function marketingServices(code) {
  const order = variant?.services || CONFIG.services.map(item => item.id);
  return order.map(id => CONFIG.services.find(item => item.id === id)).map(item => ({ title:item.title[code], description:item.description[code], tools:'', tags:item.tags[code] }));
}
function tag(key,value) { try { window.clarity?.('set',key,String(value)); } catch {} }
function track(name,tags={}) {
  if (!CONFIG.events.includes(name)) return;
  try { Object.entries(tags).forEach(([key,value]) => tag(key,value)); window.clarity?.('event',name); } catch {}
}
function updateFilterStatus(code=language()) {
  const count=cards.filter(card=>!card.hidden).length;
  const status=document.querySelector('.upwork-filter-status');
  if(status) status.textContent=code==='uk'?`Проєктів: ${count}`:`${count} ${count===1?'project':'projects'}`;
}
function setFilter(filter,{animate=true,report=true}={}) {
  activeFilter=filter;
  const viewport=document.querySelector('#works .works-viewport');
  cards.forEach(card => {
    const visible=filter==='all'||CONFIG.projects[card.dataset.caseKey].categories.includes(filter);
    card.hidden=!visible;
    if(visible && animate && !reduced.matches) card.animate([{opacity:0,translate:'12px 0'},{opacity:1,translate:'0 0'}],{duration:280,easing:'cubic-bezier(.2,.8,.2,1)'});
  });
  document.querySelectorAll('[data-project-filter]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.projectFilter===filter)));
  viewport?.scrollTo({left:0,behavior:'instant'});
  updateFilterStatus();
  document.dispatchEvent(new CustomEvent('portfolio:filter'));
  if(report) track('project_filter_change',{project_category:filter});
}
export function applyPortfolioLanguage(code,setter) {
  if(setter)localeSetter=setter;
  const copy=marketingCopy(code);
  document.querySelectorAll('[data-upwork-copy]').forEach(el => {if(copy[el.dataset.upworkCopy]!==undefined)localeSetter(el,copy[el.dataset.upworkCopy]);});
  document.querySelectorAll('[data-upwork-label]').forEach(el => localeSetter(el,copy.upworkCta));
  document.querySelector('[data-upwork-filter-group]')?.setAttribute('aria-label',copy.filtersLabel);
  document.querySelector('[data-showreel-close]')?.setAttribute('aria-label',copy.closeShowreel);
  document.querySelectorAll('[data-upwork-cta]').forEach(el => {el.href=CONFIG.upworkUrl;el.setAttribute('aria-label',copy.upworkCta);});
  updateFilterStatus(code);
  tag('portfolio_language',code);
}
function setupShowreel() {
  const trigger=document.querySelector('[data-showreel-open]');
  if(!trigger||!CONFIG.showreel?.url) return;
  trigger.hidden=false;
  const modal=document.createElement('dialog');modal.className='upwork-video-modal';
  const close=document.createElement('button');close.type='button';close.className='upwork-modal-close';close.dataset.showreelClose='';close.textContent='×';
  const video=document.createElement('video');video.controls=true;video.preload='none';video.playsInline=true;
  if(CONFIG.showreel.poster)video.poster=CONFIG.showreel.poster;
  modal.append(close,video);document.body.append(modal);
  let loaded=false;
  trigger.addEventListener('click',()=>{if(!loaded){video.src=CONFIG.showreel.url;loaded=true;}modal.showModal();track('showreel_open');});
  close.addEventListener('click',()=>modal.close());
  modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close();}});
  modal.addEventListener('close',()=>{video.pause();trigger.focus();});
  video.addEventListener('ended',()=>track('showreel_complete'));
}
function setupTestimonials() {
  const section=document.querySelector('#testimonials');
  if(!section||!CONFIG.testimonials.length)return;
  const list=section.querySelector('[data-testimonials]');
  CONFIG.testimonials.forEach((item,index)=>{
    const block=document.createElement('figure');block.className='upwork-testimonial';
    const quote=document.createElement('blockquote');const key=`testimonial${index}`;
    CONFIG.copy[key]=item.quote;quote.dataset.upworkCopy=key;quote.textContent=item.quote.en;
    const caption=document.createElement('figcaption');caption.textContent=[item.name,item.role,item.company,item.project].filter(Boolean).join(' · ');
    block.append(quote,caption);
    if(item.photo){const img=document.createElement('img');img.src=item.photo;img.alt=item.name;img.loading='lazy';block.prepend(img);}
    if(item.sourceUrl){const a=document.createElement('a');a.href=item.sourceUrl;a.textContent=item.sourceLabel||new URL(item.sourceUrl).hostname;a.target='_blank';a.rel='noopener noreferrer';block.append(a);}
    list.append(block);
  });section.hidden=false;
}
export function initPortfolio() {
  document.querySelectorAll('.upwork-availability').forEach(el=>{el.hidden=!CONFIG.available;});
  cards=[...document.querySelectorAll('#works .work-card[data-case-key]')];
  const order=[...(variant?.order||[]),...CONFIG.order];
  const rank=id=>order.indexOf(id);
  cards.sort((a,b)=>rank(a.dataset.caseKey)-rank(b.dataset.caseKey));
  const trackEl=document.querySelector('#works .works-track');cards.forEach(card=>trackEl.append(card));
  setFilter(activeFilter,{animate:false,report:false});
  if(variant){
    const serviceEls=[...document.querySelectorAll('[data-service-key]')];
    const services=document.querySelector('.services');
    variant.services.forEach(id=>{const el=serviceEls.find(x=>x.dataset.serviceKey===id);if(el)services.append(el);});
    serviceEls.sort((a,b)=>variant.services.indexOf(a.dataset.serviceKey)-variant.services.indexOf(b.dataset.serviceKey)).forEach((el,i)=>{el.querySelector('.service-index').textContent=`[ 0${i+1} ]`;});
  }
  setupShowreel();setupTestimonials();
  tag('portfolio_type',type);tag('portfolio_source',document.referrer?new URL(document.referrer).hostname:'direct');
  // Only short campaign identifiers; never send arbitrary URLs, search terms or customer input.
  for(const key of ['utm_source','utm_medium','utm_campaign','utm_content']) {const value=params.get(key);if(value&&/^[a-z0-9_-]{1,64}$/i.test(value))tag(key,value);}
  document.addEventListener('click',event=>{
    const el=event.target.closest('a,button');if(!el)return;
    if(el.dataset.projectFilter){setFilter(el.dataset.projectFilter);return;}
    if(el.hasAttribute('data-upwork-cta'))track('upwork_cta_click',{cta_location:el.dataset.upworkCta});
    if(el.matches('[data-case-link], [data-page-transition]')&&el.closest('.work-card'))track('project_open',{project_category:CONFIG.projects[el.closest('.work-card').dataset.caseKey]?.categories[0]||'web'});
    if(el.matches('[data-tv-view]'))track('project_open',{project_category:activeFilter});
    if(el.matches('[data-case-visit],.banana-stores a'))track('live_project_click');
    if(el.matches('[data-cv-link]'))track('cv_open');
    if(el.matches('[data-language]'))track('language_change',{portfolio_language:el.dataset.language});
  },{capture:true});
  window.addEventListener('portfolio:game-start',()=>track('game_start'));
  window.addEventListener('portfolio:projects-mode',()=>track('projects_mode_open'));
  const final=document.querySelector('.contact-cta');if(final)new IntersectionObserver((entries,observer)=>{if(entries.some(e=>e.isIntersecting)){track('final_cta_view');observer.disconnect();}},{threshold:.35}).observe(final);
}

"""Upwork-only commercial layer; applied after the contact-free base generator."""
from pathlib import Path
import html,json,re
HERE=Path(__file__).resolve().parent
DATA=json.loads((HERE/'marketing.json').read_text())
VERSION='20261203-marketing'
def esc(x):return html.escape(str(x),quote=True)
def text(key):return esc(DATA['copy'][key]['en'])
def copy(key,tag='p',cls=''):
 return f'<{tag} class="{cls}" data-upwork-copy="{key}">{text(key)}</{tag}>'
def span(s,start,tag):
 depth=0
 for m in re.finditer(r'<(/?)'+tag+r'\b[^>]*>',s[start:]):
  depth+=-1 if m[1] else 1
  if depth==0:return start,start+m.end()
 raise ValueError(tag)
def replace_element(s,pattern,tag,fn):
 for m in reversed(list(re.finditer(pattern,s))):
  a,b=span(s,m.start(),tag);s=s[:a]+fn(s[a:b])+s[b:]
 return s
# Monochrome Upwork mark reused from the current site's social icon.
ICON='<svg class="upwork-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18.56 5.2c-2.27 0-4.03 1.48-4.76 3.91-1.11-1.67-1.94-3.68-2.42-5.31H8.9v8.24a2.8 2.8 0 0 1-5.6 0V3.8H.5v8.24a5.6 5.6 0 0 0 11.2 0v-1.4c.46.82.96 1.6 1.5 2.29l-1.84 8.67h2.86l1.33-6.28c.88.56 1.88.88 3.01.88 3.3 0 5.44-2.48 5.44-5.52s-2.14-5.48-5.44-5.48zm0 8.2c-.9 0-1.8-.4-2.66-1.1.52-2.87 1.3-4.4 2.66-4.4 1.53 0 2.64 1.17 2.64 2.78s-1.1 2.72-2.64 2.72z"/></svg>'
def button(location,cls='btn interactive',attrs=''):
 return f'<a class="{cls} upwork-cta" href="{esc(DATA["upworkUrl"])}" target="_blank" rel="noopener noreferrer" data-upwork-cta="{location}" {attrs}>{ICON}<span class="btn__mask"><span class="btn__line" data-upwork-label>{text("upworkCta")}</span><span class="btn__line" data-upwork-label aria-hidden="true">{text("upworkCta")}</span></span></a>'
def cta(location):return '<div class="upwork-section-cta">'+button(location)+'</div>'
def section(kind,title,intro,items):
 content=''
 for i,item in enumerate(items):
  for field in ('title','description'):DATA['copy'][f'{kind}{i}{field}']=item[field]
  content+=f'<article class="upwork-detail" data-reveal><span class="upwork-detail__index">0{i+1}</span>'+copy(f'{kind}{i}title','h3')+copy(f'{kind}{i}description')+'</article>'
 return f'<section class="upwork-section" id="{kind}" aria-labelledby="{kind}-title"><div class="works-inner upwork-section__grid">'+copy(intro,'p','upwork-section-intro')+f'<div><h2 class="upwork-section__title" id="{kind}-title" data-upwork-copy="{title}" data-reveal>{text(title)}</h2><div class="upwork-details upwork-details--{kind}">{content}</div></div></div></section>'
def extend_page(s,case=False):
 s=s.replace('</head>',f'<link rel="stylesheet" href="portfolio.css?v={VERSION}" />\n</head>')
 # Existing actions retain their placement, reveal hooks and click targets.
 def promote(a):
  opening=re.match(r'<a\b[^>]*>',a)[0]
  cls=re.search(r'class="([^"]*)"',opening)
  classes=cls[1] if cls else 'btn interactive'
  if 'tvh-hit' in classes:
   return f'<a class="{classes}" href="{esc(DATA["upworkUrl"])}" target="_blank" rel="noopener noreferrer" data-tv-action="contact" data-upwork-cta="tv"><span>UPWORK</span></a>'
  location = 'header' if 'book' in classes else 'case-intro' if 'case-start' in classes else 'case-offer' if 'case-offer' in classes else 'case-end' if case and 'contact-cta' in classes else 'mobile-menu' if 'mobile-menu-modal__label' in a else 'hero' if 'data-hero-cv' in opening else 'final'
  return button(location,classes,'data-fade' if 'data-fade' in opening else '')
 s=replace_element(s,r'<a\b[^>]*(?:data-upwork-cv|data-hero-cv)[^>]*>','a',lambda a:a if 'experience-cv' in a else promote(a))
 if '<button class="nav-toggle"' in s:
  s=s.replace('<button class="nav-toggle"',button('header-mobile','book upwork-mobile-header')+'<button class="nav-toggle"',1)
 # A visible CV is secondary, and only lives in About / Experience.
 s=s.replace('data-cv-link hidden','data-cv-link')
 if case:
  # Reuse the existing footer for the invitation instead of adding adjacent CTAs.
  s=s.replace('<div class="contact-cta__actions">',copy('caseInviteText','p','upwork-final-copy')+'<div class="contact-cta__actions">',1)
 return s

def home(s):
 s=extend_page(s)
 s=re.sub(r'<title>.*?</title>','<title>'+text('pageTitle')+'</title>',s,count=1)
 s=re.sub(r'(<meta name="description" content=")[^"]*',lambda m:m[1]+text('pageDescription'),s,count=1)
 for key,value in [('og:title','pageTitle'),('twitter:title','pageTitle'),('og:description','pageDescription'),('twitter:description','pageDescription')]:
  s=re.sub(r'(<meta (?:property|name)="'+key+r'" content=")[^"]*',lambda m:m[1]+text(value),s)
 s=s.replace('"jobTitle": "UI/UX & Digital Product Designer"','"jobTitle": "Senior Product Designer & Digital Product Builder"')
 # Keep the scene and existing bottom grid; add positioning beneath the existing title.
 h1=re.search(r'<h1\b[^>]*>.*?</h1>',s,re.S)[0]
 s=s.replace(h1,h1.split('>',1)[0]+'>'+text('heroTitle')+'</h1>'+'<div class="upwork-hero-copy">'+copy('heroSub','p','upwork-hero-sub')+copy('heroDescription')+'<a class="social-link" href="#works"><span class="social-link-mask"><span class="social-link-line" data-upwork-copy="exploreWork">'+text('exploreWork')+'</span><span class="social-link-line" data-upwork-copy="exploreWork" aria-hidden="true">'+text('exploreWork')+'</span></span><span aria-hidden="true">↓</span></a>'+copy('availability','p','upwork-availability')+'</div>',1)
 s=s.replace('data-count-to="8"','data-count-to="12"').replace('data-count-to="30"','data-count-to="7"')
 s=re.sub(r'<div class="stat availability">.*?</div>',copy('awardProof','div','stat upwork-award-proof'),s,flags=re.S)
 s=s.replace('<p class="stats-intro">','<p class="stats-intro">',1)
 m=re.search(r'<p class="stats-intro">.*?</p>',s,re.S);s=s[:m.end()]+copy('aboutCollaboration','p','upwork-about-copy')+s[m.end():]
 # Add filters and optional lazy showreel control next to the projects heading.
 filters='<div class="upwork-filters" role="group" data-upwork-filter-group aria-label="Filter projects">'+''.join(f'<button type="button" data-project-filter="{x["id"]}" aria-pressed="{str(x["id"]=="all").lower()}" data-upwork-copy="filter{x["id"]}">{esc(x["label"]["en"])}</button>' for x in DATA['filters'])+'</div>'
 for x in DATA['filters']:DATA['copy']['filter'+x['id']]=x['label']
 pos=re.search(r'<h2 class="works-title"[^>]*>.*?</h2>',s,re.S);s=s[:pos.end()]+filters+'<button class="social-link upwork-showreel" type="button" data-showreel-open hidden data-upwork-copy="watchShowreel">Watch Showreel</button><p class="upwork-filter-status sr-only" aria-live="polite"></p>'+s[pos.end():]
 # All home cards have compact verified contribution/status lines.
 for key,p in DATA['projects'].items():
  for field in ['role','status']:DATA['copy'][f'project{key}{field}']=p[field]
 def enrich(card):
  key=re.search(r'data-case-key="([^"]+)"',card)[1]
  line=copy('project'+key+'role','p','upwork-project-role')
  if DATA['projects'][key]['status']['en']:line+=copy('project'+key+'status','p','upwork-project-status')
  return card.replace('<span class="work-card__meta">',line+'<span class="work-card__meta">')
 s=replace_element(s,r'<article class="work-card" data-case-key="[^"]+">','article',enrich)
 # Existing service components and sticky motion, now phrased as customer outcomes.
 template=re.search(r'<article class="service">.*?</article>',s,re.S)[0]
 cards=''
 for i,item in enumerate(DATA['services']):
  c=template.replace('class="service"',f'class="service" data-service-key="{item["id"]}"',1)
  c=re.sub(r'\[ 01 \]',f'[ 0{i+1} ]',c)
  c=re.sub(r'(<h3 class="service-title">).*?(</h3>)',lambda m:m[1]+esc(item['title']['en'])+m[2],c,flags=re.S)
  c=re.sub(r'(<div class="service-desc">).*?(</div>)',lambda m:m[1]+'<p>'+esc(item['description']['en'])+'</p><p class="service-tools"></p>'+m[2],c,flags=re.S)
  c=re.sub(r'<div class="service-tags"[^>]*>.*?</div>','<div class="service-tags">'+''.join('<span class="tag">'+esc(x)+'</span>' for x in item['tags']['en'])+'</div>',c,flags=re.S)
  cards+=c
 s=replace_element(s,r'<div class="services">','div',lambda _: '<div class="services">'+cards+'</div>'+copy('supportSkills','p','upwork-support-skills')+cta('services'))
 # Pull sections without rewriting their internals, then assemble the specified order.
 blocks={}
 for key,pattern in [('works',r'<section class="works"'),('services',r'<section class="about"'),('stats',r'<section class="stats"'),('experience',r'<section class="experience"'),('awards',r'<section class="awards"')]:
  m=re.search(pattern,s);a,b=span(s,m.start(),'section');blocks[key]=s[a:b];s=s[:a]+s[b:]
 blocks['works']=blocks['works'].replace('</section>',cta('projects')+'</section>')
 why=section('why','whyTitle','whyIntro',DATA['why']);process=section('process','processTitle','processIntro',DATA['process'])
 testimonials='<section class="upwork-section" id="testimonials" hidden aria-labelledby="testimonials-title"><div class="works-inner"><h2 id="testimonials-title" data-upwork-copy="testimonialsTitle">What Clients Say</h2><div data-testimonials></div></div></section>'
 # Keep the pixel wordmark immediately before the final CTA.
 afterhero=s.index('</main>')+len('</main>')
 s=s[:afterhero]+blocks['works']+blocks['services']+why+testimonials+process+blocks['stats']+blocks['experience']+blocks['awards']+s[afterhero:]
 s=s.replace('<div class="contact-cta__actions">',copy('finalDescription','p','upwork-final-copy')+copy('collaboration','p','upwork-collaboration')+'<div class="contact-cta__actions">',1)
 for cls,key in [('works-title','worksTitle'),('works-intro','worksIntro'),('about-title','aboutTitle'),('about-sub','aboutSub'),('stats-title','statsTitle'),('stats-intro','statsIntro'),('awards-title','awardsTitle'),('contact-cta__title','finalTitle')]:
  s=re.sub(r'(<(?:h2|p) class="'+cls+r'"[^>]*>).*?(</(?:h2|p)>)',lambda m:m[1]+text(key)+m[2],s,flags=re.S)
 return s

def build(out,root):
 # Extend known case copy only with confirmed information. No invented outcomes or schedules.
 for f in out.glob('*.html'):
  s=f.read_text()
  if f.name=='index.html':s=home(s)
  else:
   s=extend_page(s,case=True)
   key=re.search(r'data-case-project="([^"]+)"',s)
   key=key[1] if key else 'banana-padel' if f.name=='banana-padel.html' else 'pandawin' if f.name=='pandawin.html' else '5'
   details=DATA['caseDetails'].get(key)
   if details:
    body=''
    for value in details:
     label=value.removesuffix('Text')+'Label'
     body+=f'<article class="upwork-case-detail"><h3 data-case-i18n="{label}">{text(label)}</h3><p data-case-i18n="{value}">{esc(details[value]["en"])}</p></article>'
    s=s.replace('<div class="case-actions">','<div class="upwork-case-details">'+body+'</div><div class="case-actions">',1)
   else:
    # Existing overview and tools/skills already state the evidenced scope of other cases.
    s=s.replace('<p class="case-description"',copy('overviewLabel','h3','upwork-overview-label')+'<p class="case-description"',1)
  # Navigation follows the new page order on homepage and internal pages.
  s=replace_element(s,r'<div class="nav-menu">','div',lambda block:reorder_menu(block))
  s=replace_element(s,r'<nav class="mobile-menu-modal__links"[^>]*>','nav',lambda block:reorder_menu(block))
  # Source JS continues to own all locale changes and animation state.
  s=s.replace('src="../milka-cv/tv-hero.js?v=20261202q6"',f'src="tv-hero.js?v={VERSION}"')
  s=re.sub(r'(src="(?:app|case)\.js)\?[^\"]*',rf'\1?v={VERSION}',s)
  f.write_text("\n".join(line.rstrip() for line in s.splitlines())+"\n")
 # Use the same translation setter / dictionaries rather than an independent locale observer.
 p=out/'app.js';s=p.read_text();s="import { CONFIG, marketingCopy, marketingServices, initPortfolio, applyPortfolioLanguage } from './portfolio.js?v="+VERSION+"';\n"+s
 marker='const I18N_TEXT_BINDINGS = {'
 setup="for (const code of ['en','uk']) { Object.assign(UI_TRANSLATIONS[code], marketingCopy(code)); SERVICE_TRANSLATIONS[code] = marketingServices(code); }\ninitPortfolio();\n"
 s=s.replace(marker,setup+marker,1)
 s=s.replace("  heroButton: '.hero .btn__line',","  heroButton: '.hero [data-upwork-cta] .btn__line',")
 s=s.replace('  document.documentElement.lang = nextLanguage;','  document.documentElement.lang = nextLanguage;\n  applyPortfolioLanguage(nextLanguage, setTranslatedContent);',1)
 # Count the first visible card after filtering; then refresh the existing arrow state.
 s=s.replace('const cardWidth = workCards[0].getBoundingClientRect().width;',"const cardWidth = workCards.find(card => !card.hidden)?.getBoundingClientRect().width || 0;")
 s=s.replace('const createPageTransition = () => {',"document.addEventListener('portfolio:filter', () => { measureWorks(); lenis?.resize(); });\n\nconst createPageTransition = () => {")
 p.write_text(s)
 p=out/'case.js';s=p.read_text();s="import { CONFIG, marketingCopy, initPortfolio, applyPortfolioLanguage } from './portfolio.js?v="+VERSION+"';\n"+s
 s=s.replace('// Standalone case pages declare',"for (const [key,details] of Object.entries(CONFIG.caseDetails)) { for (const code of ['en','uk']) Object.assign(CASE_PROJECTS[key].copy[code],Object.fromEntries(Object.entries(details).map(([k,v])=>[k,v[code]]))); }\n\n// Standalone case pages declare",1)
 s=s.replace('const applyCaseLanguage = () => {',"for(const code of ['en','uk']) { Object.assign(CASE_TRANSLATIONS[code],marketingCopy(code)); }\ninitPortfolio();\n\nconst applyCaseLanguage = () => {",1)
 s=s.replace('  document.documentElement.lang = activeLanguage;','  document.documentElement.lang = activeLanguage;\n  applyPortfolioLanguage(activeLanguage);',1)
 # Generic footer label follows the invitation on case pages only.
 s=s.replace('...CASE_TRANSLATIONS[activeLanguage],','...CASE_TRANSLATIONS[activeLanguage],',1)
 p.write_text(s)
 # Isolate commercial TV labels/default from both other editions; share the unchanged scene/model modules.
 tv=(root/'tv-hero.js').read_text().replace("'./assets/","'../milka-cv/assets/").replace('`./assets/','`../milka-cv/assets/')
 tv=tv.replace('new URL(path, import.meta.url)','new URL("../milka-cv/" + path, import.meta.url)')
 tv=tv.replace("contact: 'VIEW CV'","contact: 'UPWORK'").replace("contact: 'ВІДКРИТИ CV'","contact: 'UPWORK'")
 tv=tv.replace("app.mode = restored.mode === 'game' ? 'game' : 'cases';","app.mode = 'cases';")
 tv=tv.replace('  app.state = next;',"  app.state = next;\n  if(next === 'GAME_RUNNING') window.dispatchEvent(new CustomEvent('portfolio:game-start'));\n  if(prev === 'BOOT' && next.startsWith('CASES_')) window.dispatchEvent(new CustomEvent('portfolio:projects-mode'));",1)
 tv=tv.replace('  app.mode = nextMode;',"  app.mode = nextMode;\n  if(nextMode === 'cases') window.dispatchEvent(new CustomEvent('portfolio:projects-mode'));",1)
 tv=tv.replace("const STATE_KEY = 'mlk-tv-state';","const STATE_KEY = 'mlk-upwork-tv-state';")
 (out/'tv-hero.js').write_text(tv)
 (out/'portfolio-config.js').write_text('export const CONFIG = '+json.dumps(DATA,ensure_ascii=False,indent=2)+';\n')
 for name in ['portfolio.js','portfolio.css']: (out/name).write_text((HERE/name).read_text())

def reorder_menu(block):
 links=list(re.finditer(r'<a href="(?:index.html)?#(skills|about-me|works|experience|awards)">.*?</a>',block,re.S))
 order={'works':0,'skills':1,'about-me':2,'experience':3,'awards':4};items=iter(sorted((x[0] for x in links),key=lambda x:order[re.search(r'#([^\"]+)',x)[1]]))
 return re.sub(r'<a href="(?:index.html)?#(skills|about-me|works|experience|awards)">.*?</a>',lambda _:next(items),block,flags=re.S)

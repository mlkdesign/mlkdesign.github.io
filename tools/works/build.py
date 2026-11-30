#!/usr/bin/env python3
"""Sync portfolio cards, order and homepage section/menu order before building cases."""
from pathlib import Path
import html,re
ROOT=Path(__file__).resolve().parents[2]
PROJECTS=[
 ('scride','SCRIDE','iGaming SaaS','iGaming SaaS','case-scride.html','assets/scride/cover.jpg'),
 ('banana-padel','Banana Padel','iOS & Android app','Застосунок для iOS та Android','banana-padel.html','assets/banana-padel/cover.jpg'),
 ('6','Azerux','Cybersecurity website','Сайт компанії з кібербезпеки','case-azerux.html','assets/azerux/cover.jpg'),
 ('pandawin','PandaWin','iGaming platform','iGaming-платформа','pandawin.html','assets/pandawin/cover.jpg'),
 ('1','MR.BONE','Concept landing page','Концептуальний лендинг','case-mrbone.html','assets/work-case-1.jpg'),
 ('2','Storm Traffic','Company website','Корпоративний сайт','case-storm-traffic.html','assets/work-case-2.jpg'),
 ('3','Black Ring','Landing','Лендинг','case-black-ring.html','assets/work-case-3.jpg'),
 ('4','Serenity','Company website','Корпоративний сайт','case-serenity.html','assets/work-case-4.jpg'),
 ('5','Kowalski & Partners','Landing page','Лендинг','case-kowalski.html','assets/work-case-5.jpg'),
]
def span(text,start,tag):
 depth=0
 for m in re.finditer(r'<(/?)'+tag+r'\b[^>]*>',text[start:]):
  depth+=-1 if m[1] else 1
  if depth==0:return start,start+m.end()
 raise ValueError((start,tag))

def card(row,home):
 key,name,en,uk,url,img=row;esc=lambda x:html.escape(x,quote=True)
 action='data-case-link' if home else 'data-page-transition'
 return f'''<article class="work-card" data-case-key="{key}">
 <a class="work-card__link" href="{url}" {action} data-work-name="{esc(name)}" aria-label="View {esc(name)} case study">
  <span class="work-card__media"><img src="{img}" alt="" loading="lazy" decoding="async" /></span>
  <h3 class="work-card__title">{esc(name)}</h3>
  <span class="work-card__meta"><span class="work-card__kind" data-work-en="{esc(en)}" data-work-uk="{esc(uk)}">{esc(en)}</span>
   <span class="work-card__action social-link"><span class="social-link-mask"><span class="social-link-line" data-work-en="view case" data-work-uk="переглянути кейс">view case</span><span class="social-link-line" data-work-en="view case" data-work-uk="переглянути кейс" aria-hidden="true">view case</span></span><svg class="award-arrow" viewBox="0 0 10 16" fill="none" aria-hidden="true"><path d="m2 2 6 6-6 6"/></svg></span>
  </span>
 </a>
</article>'''

for name in ['index.html','case.html','pandawin.html','banana-padel.html']:
 f=ROOT/name;text=f.read_text();start=text.index('<div class="works-track">');a,b=span(text,start,'div');old=text[a:b]
 cta='<article class="work-card work-card--cta">\n <a class="work-card__link" href="#" data-open-form>\n  <span class="work-card__media work-card__placeholder"><span class="work-card__cta"><span data-work-en="your project could be here" data-work-uk="тут може бути ваш проєкт">your project could be here</span></span></span>\n  <h3 class="work-card__title" data-work-en="Your Project" data-work-uk="Ваш проєкт">Your Project</h3>\n  <span class="work-card__meta"><span class="work-card__kind" data-work-en="Could be here" data-work-uk="Може бути тут">Could be here</span>\n   <span class="work-card__action social-link"><span class="social-link-mask"><span class="social-link-line" data-work-en="get in touch" data-work-uk="зв’язатися">get in touch</span><span class="social-link-line" data-work-en="get in touch" data-work-uk="зв’язатися" aria-hidden="true">get in touch</span></span><svg class="award-arrow" viewBox="0 0 10 16" fill="none" aria-hidden="true"><path d="m2 2 6 6-6 6"/></svg></span>\n  </span>\n </a>\n</article>'
 body='\n'.join(card(row,name=='index.html') for row in PROJECTS)+'\n'+cta
 text=text[:a]+'<div class="works-track">\n'+body+'\n</div>'+text[b:]
 # Every menu follows the order of the homepage blocks.
 for cls,tag in [('nav-menu','div'),('mobile-menu-modal__links','nav')]:
  matches=list(re.finditer('<'+tag+r' class="'+cls+r'"[^>]*>',text))
  for m in reversed(matches):
   a,b=span(text,m.start(),tag);block=text[a:b]
   links=list(re.finditer(r'<a href="(?:index.html)?#(services|skills|about-us|about-me|works|team|experience|awards)">.*?</a>',block,re.S))
   bykey={x[1]:x[0] for x in links}
   order=[k for k in ['services','skills','about-us','about-me','works','team','experience','awards'] if k in bykey]
   if links:
    replacements=iter(bykey[k] for k in order)
    block=re.sub(r'<a href="(?:index.html)?#(services|skills|about-us|about-me|works|team|experience|awards)">.*?</a>',lambda _:next(replacements),block,flags=re.S)
    text=text[:a]+block+text[b:]
 if name=='index.html':
  sections={}
  for key,pattern in [('works',r'<section class="works"'),('awards',r'<section class="awards"')]:
   start=re.search(pattern,text).start();a,b=span(text,start,'section');sections[key]=text[a:b];text=text[:a]+text[b:]
  stats=re.search(r'<section class="stats"',text).start();a,b=span(text,stats,'section');text=text[:b]+'\n\n'+sections['works']+text[b:]
  team=re.search(r'<section class="(?:team|experience)"',text).start();a,b=span(text,team,'section');text=text[:b]+'\n\n'+sections['awards']+text[b:]
  text=re.sub(r'(<h2 class="works-title"[^>]*>)[^<]*',r'\1Our best works',text)
 if 'src="work-cards.js' not in text:text=text.replace('</body>','  <script src="work-cards.js?v=20261130-work-cards" defer></script>\n  </body>')
 f.write_text("\n".join(line.rstrip() for line in text.splitlines())+"\n")
print('Synced 9 project cards, homepage blocks and navigation')

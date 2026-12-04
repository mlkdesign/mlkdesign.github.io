"""Static deployment contracts; run with lxml and pypdf available."""
from pathlib import Path
import hashlib,json,re,subprocess
from lxml import html
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[2]
D=json.loads((ROOT/'tools/upwork/marketing.json').read_text())
def doc(name):return html.fromstring((ROOT/'upwork'/name).read_text())
def cls(c):return f'contains(concat(" ",normalize-space(@class)," ")," {c} ")'
home=doc('index.html')
sections=home.xpath('//*[contains(@class,"page-surface")]/*[self::main or self::section]')
order=[e.get('id') or e.get('class') for e in sections]
assert order[:8]==['top','works','stats','why','testimonials','skills','experience','awards'],order
assert home.xpath('//*[@id="testimonials" and @hidden]')
assert home.xpath('//*[@data-showreel-open and @hidden]')
assert not home.xpath('//*[@data-project-filter]')
assert not home.xpath('//*[@id="process"]')
assert not home.xpath('//*[contains(@class,"upwork-project-status")]')
assert not home.xpath('//*[contains(@class,"upwork-section-cta")]')
assert not home.xpath('//a[@data-cv-link]')
for p in (ROOT/'upwork').glob('*.html'):
 text=p.read_text();page=html.fromstring(text)
 assert len(re.findall(r'clarity.ms/tag/',text))==1,p
 assert not re.search(r'mailto:|t\.me/|wa\.me/|EugeneMilka|milka19051995|380738265354',text),p
 links=page.xpath('//a[@data-upwork-cta]');assert links,p
 for a in links:
  assert a.get('href')==D['upworkUrl'] and a.get('target')=='_blank'
  assert {'noopener','noreferrer'}<=set(a.get('rel','').split())
 assert not page.xpath('//a[@data-upwork-cv or @data-cv-link]'),p
 assert not page.xpath('//*[contains(@class,"upwork-case-detail")]'),p
 assert not page.xpath('//*[contains(@class,"upwork-final-copy") or contains(@class,"upwork-collaboration")]'),p
for name in ['Jack-Milka-CV.pdf','Jack-Milka-CV-UA.pdf']:
 pdf=PdfReader(ROOT/'upwork'/name);content='\n'.join(p.extract_text() for p in pdf.pages)
 uris=[str(a.get_object().get('/A',{}).get('/URI','')) for p in pdf.pages for a in p.get('/Annots',[])]
 assert not re.search(r'(?i)mailto:|t\.me/|wa\.me/|EugeneMilka|\+380|[\w.+-]+@[\w.-]+\.[A-Za-z]+',content+' '.join(uris)),name
# Rebuilding must preserve the accepted source edition and produce stable output.
sources=['index.html','app.js','style.css','case.js','tv-hero.js','tv-hero.css']
before={n:hashlib.sha256((ROOT/n).read_bytes()).hexdigest() for n in sources}
files=list((ROOT/'upwork').glob('*.html'))+list((ROOT/'upwork').glob('*.js'))
hashes={p:hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
subprocess.run(['python3',str(ROOT/'tools/upwork/build.py')],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
assert hashes=={p:hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
assert before=={n:hashlib.sha256((ROOT/n).read_bytes()).hexdigest() for n in sources}
print('PASS: section order, CTA URLs, hidden content, Clarity uniqueness, contact-free PDFs and repeatable isolated build')

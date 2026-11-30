#!/usr/bin/env python3
"""Build crawler-readable case URLs from case.js and the existing case.html shell.
Run after editing case data or shared case markup, then regenerate tools/upwork/build.py.
Social JPEGs live in assets/social/ and use the project's Selected works cover.
"""
from pathlib import Path
import html, json, re, shutil, subprocess
ROOT = Path(__file__).resolve().parents[2]
ROUTES = {'scride':'case-scride.html','1':'case-mrbone.html','2':'case-storm-traffic.html','3':'case-black-ring.html','4':'case-serenity.html','5':'case-kowalski.html','6':'case-azerux.html'}
NODE = shutil.which('node') or str(Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node')
source = (ROOT/'case.js').read_text()
start = source.index('const CASE_PROJECTS = ') + len('const CASE_PROJECTS = ')
end = source.index('\n};', start)+2
projects = json.loads(subprocess.check_output([NODE, '-e', 'process.stdout.write(JSON.stringify(require("vm").runInNewContext("("+process.argv[1]+")")))', source[start:end]], text=True))
base = re.search(r'<link rel="canonical" href="([^"]+)"', (ROOT/'index.html').read_text())[1]


def metadata(text, title, description, url, image, alt):
    text = re.sub(r"<title>.*?</title>", lambda _: "<title>"+html.escape(title)+"</title>", text, flags=re.S)
    def tag(selector, markup):
        nonlocal text
        pattern = r'<(?:meta|link)\b[^>]*'+selector+r'[^>]*>'
        text, count = re.subn(pattern, lambda _:markup, text)
        if not count: text = text.replace('</head>', '    '+markup+'\n  </head>', 1)
    esc = lambda x:html.escape(str(x), quote=True)
    text = re.sub(r'<title>.*?</title>', lambda _:'<title>'+esc(title)+'</title>',text,flags=re.S)
    for attr,key,value in [('name','description',description),('property','og:type','website'),('property','og:title',title),('property','og:description',description),('property','og:url',url),('property','og:image',image),('property','og:image:width','1200'),('property','og:image:height','630'),('property','og:image:alt',alt),('name','twitter:card','summary_large_image'),('name','twitter:title',title),('name','twitter:description',description),('name','twitter:image',image),('name','twitter:image:alt',alt)]:
        tag(r'\b'+attr+'="'+re.escape(key)+'"',f'<meta {attr}="{key}" content="{esc(value)}" />')
    tag(r'\brel="canonical"',f'<link rel="canonical" href="{esc(url)}" />')
    return text


def apply_copy(text, project):
    for key,value in project['copy']['en'].items():
        pattern = r'(<[^>]+data-case-i18n="'+re.escape(key)+r'"[^>]*>)[^<]*(</[^>]+>)'
        text = re.sub(pattern, lambda m:m[1]+html.escape(value)+m[2],text)
    text = re.sub(r'(<img\b[^>]*\bdata-case-image\b[^>]*>)',lambda m:re.sub(r'\bsrc="[^"]*"',lambda _:'src="'+html.escape(project['image'],quote=True)+'"',re.sub(r'\balt="[^"]*"',lambda _:'alt="'+html.escape(project['copy']['en']['imageAlt'],quote=True)+'"',m[0])),text)
    text = re.sub(r'(<a\b[^>]*\bdata-case-visit\b[^>]*>)',lambda m:re.sub(r'href="[^"]*"',lambda _:'href="'+html.escape(project['visitUrl'],quote=True)+'"',m[0]),text)
    return text


def decorate(text, key, filename):
    data = projects[key]['copy']['en']
    return metadata(text, data['pageTitle'], data['caseDescription'], base+filename, base+'assets/social/'+filename.removesuffix('.html')+'.jpg', data['caseTitle']+' — project preview')

shell = (ROOT/'case.html').read_text()
shell = re.sub(r'\s*<!-- Legacy case routes -->.*?<!-- End legacy case routes -->', '',shell,flags=re.S)
for key,filename in ROUTES.items():
    text = shell.replace('<body class="case-page">','<body class="case-page" data-case-project="'+key+'">')
    text = apply_copy(text,projects[key])
    (ROOT/filename).write_text(decorate(text,key,filename))
    print(filename)
for key,name in [('pandawin','pandawin.html'),('banana-padel','banana-padel.html')]:
    (ROOT/name).write_text(decorate((ROOT/name).read_text(),key,name))
# Legacy browser links resolve to the new address. Static hosts cannot vary OG metadata by query.
legacy = '<!-- Legacy case routes -->\n    <script>(() => { const routes = '+json.dumps(ROUTES)+'; const key = new URLSearchParams(location.search).get("project"); if (routes[key]) location.replace(new URL(routes[key] + location.hash, location.href).href); })();</script>\n    <!-- End legacy case routes -->\n'
(ROOT/'case.html').write_text(decorate(apply_copy(shell,projects['5']),'5',ROUTES['5']).replace('</head>',legacy+'  </head>',1))
# All visible portfolio links now point to a standalone HTML response.
for name in ['index.html','case.html','pandawin.html','banana-padel.html',*ROUTES.values()]:
    f = ROOT/name; text=f.read_text()
    for key,target in ROUTES.items(): text=text.replace('case.html?project='+key,target)
    f.write_text(text)
# Replace legacy URLs in the studio sitemap, or add a personal sitemap if absent.
p = ROOT/'sitemap.xml'
if p.exists():
    text=p.read_text()
    for key,target in ROUTES.items():text=text.replace('case.html?project='+key,target)
else:
    text='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>'+base+name+'</loc></url>\n' for name in ['',*ROUTES.values(),'pandawin.html','banana-padel.html'])+'</urlset>\n'
if base+'case-scride.html' not in text: text=text.replace('</urlset>','<url><loc>'+base+'case-scride.html</loc></url>\n</urlset>')
p.write_text(text)
# The live project demos also expose their own previews instead of borrowing the portfolio card.
from urllib.parse import quote
for key,directory in [('scride','scride'),('1','mrbone'),('2','storm-traffic'),('3','blackring'),('4','serenity'),('5','Kowalski & Partners'),('6','azerux')]:
    file=ROOT/directory/'index.html'
    if not file.exists(): continue
    text=file.read_text()
    title=html.unescape(re.search(r'<title>(.*?)</title>',text,re.S)[1])
    description=re.search(r'<meta name="description" content="([^"]*)"',text)
    description=html.unescape(description[1]) if description else projects[key]['copy']['en']['caseDescription']
    text=metadata(text,title,description,base+quote(directory)+'/',base+'assets/social/'+ROUTES[key].removesuffix('.html')+'.jpg',projects[key]['copy']['en']['caseTitle']+' — website preview')
    if 'property="og:type"' not in text:text=text.replace('</head>','    <meta property="og:type" content="website" />\n  </head>',1)
    file.write_text(text)

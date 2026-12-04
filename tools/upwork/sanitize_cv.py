"""Remove legacy direct contact routes from the Upwork-only English PDF.
Run with PyMuPDF available. Preserves the existing resume layout and professional content.
"""
from pathlib import Path
import json
import pymupdf as fitz
ROOT=Path(__file__).resolve().parents[2]
pdf=ROOT/'upwork/Jack-Milka-CV.pdf'
doc=fitz.open(pdf)
if 'milka19051995' not in ''.join(page.get_text() for page in doc):
 print('Upwork CV already has no legacy contact panel')
else:
 for page in doc:
  for link in page.get_links():page.delete_link(link)
 page=doc[0]
 page.add_redact_annot(fitz.Rect(216,171,550,234),fill=(1,1,1))
 page.add_redact_annot(fitz.Rect(44,218,180,232),fill=(1,1,1))
 page.apply_redactions()
 page.insert_text((222,181),'U P W O R K',fontname='helv',fontsize=6.2,color=(.45,.45,.45))
 page.insert_text((222,196),'Discuss projects on Upwork',fontname='helv',fontsize=8,color=(.08,.08,.08))
 page.insert_text((45,227),'mlkdesign.github.io/upwork/',fontname='helv',fontsize=8,color=(.08,.08,.08))
 url=json.loads((ROOT/'tools/upwork/marketing.json').read_text())['upworkUrl']
 page.insert_link({'kind':fitz.LINK_URI,'from':fitz.Rect(221,185,365,201),'uri':url})
 page.insert_link({'kind':fitz.LINK_URI,'from':fitz.Rect(44,217,180,233),'uri':'https://mlkdesign.github.io/upwork/'})
 tmp=pdf.with_suffix('.clean.pdf');doc.save(tmp,garbage=4,deflate=True,clean=True);doc.close();tmp.replace(pdf)
 print('Removed direct contacts from the Upwork English PDF only')

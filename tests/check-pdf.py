"""Run after the local Playwright suite with pdfplumber and pypdfium2."""
from pathlib import Path
import pdfplumber
import pypdfium2 as pdfium
from PIL import Image
renders=[]
for kind in ['single','annual']:
 for include in ['false','true']:
  name=Path('test-results')/(kind+'-'+include+'.pdf')
  with pdfplumber.open(name) as doc:
   text=' '.join(page.extract_text() for page in doc.pages)
   assert 'Финансовый компас' in text and '₽' in text and 'прогнозный' in text
   for number in ['223457','123456','523459']:
    assert (number in ''.join(text.split()))==(include=='true'),number
    assert number not in str(doc.metadata)
    assert number.encode() not in name.read_bytes()
   assert ('Исходные накопления' in text)==(include=='true')
   if kind=='annual':
    assert len(doc.pages)>1 and 'Мебель для комнаты 17' in text and 'Динамика накоплений' in text
   for page in doc.pages:
    assert all(0<c['x0']<c['x1']<page.width and 0<c['top']<c['bottom']<page.height for c in page.chars if c['text'].strip())
   print(name,len(doc.pages))
  doc=pdfium.PdfDocument(name)
  for page in doc:
   renders.append(page.render(scale=.64).to_pil().convert('RGB'))
w,h=renders[0].size
out=Image.new('RGB',(3*w,((len(renders)+2)//3)*h),'#eee')
for i,im in enumerate(renders):out.paste(im,((i%3)*w,(i//3)*h))
out.save('test-results/pdf-review.png')
with pdfplumber.open("test-results/empty.pdf") as doc:
 assert '523459' not in ''.join(doc.pages[0].extract_text().split())

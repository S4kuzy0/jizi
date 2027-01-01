"""Synthetic geometry and reviewed-evidence records; not historical glyphs."""
from PIL import Image,ImageDraw
import json
from artifact_gate import digest,sha_bytes
def fixture(root):
 cdir=root/'case';cdir.mkdir();(cdir/'raw').mkdir();(cdir/'masks').mkdir()
 gdir=root/'gold';gdir.mkdir();src=root/'native.png'
 alpha=Image.new('L',(120,220));draw=ImageDraw.Draw(alpha);draw.rectangle((50,12,76,32),fill=211);draw.rectangle((62,32,63,37),fill=120);draw.rectangle((42,60,73,83),fill=180);draw.line((71,77,71,89),fill=130,width=2);draw.rectangle((61,92,75,125),fill=233);draw.line((62,124,62,163),fill=200,width=2)
 rgb=Image.merge('RGB',(alpha.point(lambda n:255-n),)*3);rgb.save(src);alpha.save(cdir/'alpha.png')
 boxes=[[44,10,80,37],[39,57,80,78],[58,91,83,133],[58,133,83,165]];texts=['甲','乙','丙','丁'];slots=[];cells=[]
 for i,(b,reading) in enumerate(zip(boxes,texts),1):
  ident=f'P01-C01-R{i:02}';raw='raw/'+ident+'.png';mp='masks/'+ident+'.png';rgb.crop(b).save(cdir/raw);m=alpha.crop(b);m.save(cdir/mp)
  risk=['example'] if i>1 else []
  cells.append({'id':ident,'column':1,'row':i,'reading':reading,'sourceBox':b,'maskRegion':b,'maskPath':mp,'maskSHA256':sha_bytes(m.tobytes()),'analysisOnly':True,'held':bool(risk),'allowExpand':False})
  slots.append({'id':ident,'nativeBox':b,'raw':raw,'risk':risk,'semanticallyVerified':False,'labelDraft':reading})
 def w(file,v):file.write_text(json.dumps(v,ensure_ascii=False),'utf8')
 s=digest(src);case={'source':{'imagePath':str(src),'imageSHA256':s,'imageSize':[120,220],'alphaRegion':[0,0,120,220],'alphaPath':'alpha.png','alphaSHA256':sha_bytes(alpha.tobytes())},'cells':cells}
 w(cdir/'input.json',case);w(cdir/'receipt.json',{'sourceOnly':True,'admittedToFormalLibrary':0,'imageSHA256':s,'nativeSize':[120,220],'body':[0,0,120,220],'slots':slots,'columns':[{'col':1,'draftCount':4,'groupMode':'transcription-constrained'}],'riskCount':3,'candidateCount':4,'seconds':0.0})
 def origin(q,b):
  p=gdir/(q+'-raw.png');im=rgb.crop(b);im.save(p);return {'sourceBox':b,'rawSourceCropPath':str(p),'rawCropPNGSHA256':digest(p),'originalRGBRawSHA256':sha_bytes(im.tobytes())}
 gold=[]
 for i,b in enumerate(([48,10,79,40],[39,57,80,91]),1):
  q=f'old-{i}';x=origin(q,b);m=alpha.crop(b);p=gdir/(q+'-mask.png');m.save(p)
  x.update(id=q,column=1,row=i,reading=texts[i-1],status='accepted',maskRegion=b,maskPath=str(p),maskPNGSHA256=digest(p),maskSHA256=sha_bytes(m.tobytes()));gold.append(x)
 gr=origin('shared',[56,85,83,171]);gr.update(id='shared-group',column=1,rows=[3,4],state='shared',reading='丙丁',reason='SYNTHETIC continuous ink test')
 for i in (3,4):gold.append(dict(id=f'held-{i}',column=1,row=i,reading=texts[i-1],status='held',sharedGroupId='shared-group'))
 file=gdir/'archive.json';w(file,dict(work='Synthetic rectangle fixture',bodyImageSHA256=s,cells=gold,heldGroups=[gr]));return cdir,file

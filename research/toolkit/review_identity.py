"""A physical anchor is edition, source pixels, source coordinates and native-mask revision, not a serial row number."""
from hashlib import sha256
import json
def possha(case,c):
 b={'work':case['workKey'],'nativeImageSHA256':case['source']['imageSHA256'],'nativeBox':c['sourceBox'],'exactMaskSHA256':c['maskSHA256'],'nativeReading':c.get('reading'),'kind':c.get('kind'),'stableLedgerAnchor':c.get('stablePhysicalId') or None}
 return sha256(json.dumps(b,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()

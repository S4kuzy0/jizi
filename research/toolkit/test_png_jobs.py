"""Serial and bounded concurrent export with identical encoder options, failure propagation."""
import tempfile,threading,unittest
from pathlib import Path
from PIL import Image
from png_jobs import ExportQueue
class QueueTests(unittest.TestCase):
 def test_pixels_and_bytes(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp);im=Image.new('L',(160,270));im.putpixel((21,105),53);out=[]
   for n in (1,2):
    with ExportQueue(n) as q:
     paths=[]
     for i in range(7):
      f=root/f'{n}-{i}.png';paths.append(f);q.put(im.copy(),f)
     q.flush()
    out.append([p.read_bytes() for p in paths])
   self.assertEqual(out[0],out[1])
 def test_error(self):
  with tempfile.TemporaryDirectory() as tmp:
   for n in (1,2):
    with self.assertRaises(OSError):
     with ExportQueue(n) as q:q.put(Image.new('RGB',(4,4)),Path(tmp)/'uncreated'/'im.png');q.flush()
 def test_queue_bound(self):
  ready=threading.Event();reached=threading.Event();done=threading.Event()
  class Job:
   def save(self,*_a,**_k):ready.wait(timeout=2)
  with ExportQueue(2) as q:
   q.put(Job(),1);q.put(Job(),2)
   def third():reached.set();q.put(Job(),3);done.set()
   t=threading.Thread(target=third);t.start();self.assertTrue(reached.wait(1));self.assertFalse(done.wait(.05))
   ready.set();t.join(2);self.assertTrue(done.is_set());self.assertLessEqual(len(q.pending),2)
 def test_cap(self):
  for n in (0,3,11):
   with self.assertRaises(ValueError):ExportQueue(n)
if __name__=='__main__':unittest.main()

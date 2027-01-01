"""Bounded native PNG writer. Distinct ready-to-save crops; original filenames/options/codecs. No shared writer or global patch."""
from collections import deque
from concurrent.futures import ThreadPoolExecutor
class ExportQueue:
 def __init__(self,workers):
  if workers not in (1,2):raise ValueError('only 1 or 2 PNG workers allowed')
  self.workers=workers;self.pending=deque();self.pool=None
 def __enter__(self):
  if self.workers==2:self.pool=ThreadPoolExecutor(max_workers=2,thread_name_prefix='native-png')
  return self
 def put(self,im,path):
  if self.pool is None:im.save(path,compress_level=1);return
  if len(self.pending)>=2:self.pending.popleft().result()
  self.pending.append(self.pool.submit(im.save,path,compress_level=1))
 def flush(self):
  while self.pending:self.pending.popleft().result()
 def __exit__(self,etype,exc,tb):
  try:
   if etype is None:self.flush()
  finally:
   if self.pool:self.pool.shutdown(wait=True,cancel_futures=etype is not None)

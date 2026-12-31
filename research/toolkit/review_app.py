from pathlib import Path
import json,html,os
from review_identity import possha
def make(out,rec,cfg,src):
    script=(Path(__file__).parent/'editor.js').read_text('utf8')
    subset={k:rec[k] for k in ['input','version','imageSHA256','nativeSize','body','columns','slots','work']}
    subset.pop('input')
    try:subset['url']=os.path.relpath(src,out).replace('\\','/')
    except ValueError:subset['url']=Path(src).resolve().as_uri()
    subset['caseSHA']=__import__('hashlib').sha256((out/'input.json').read_bytes()).hexdigest()
    source_case=json.loads((out/'input.json').read_text('utf8'))
    indexed={c['id']:c for c in source_case['cells']}
    for s in subset['slots']:
        c=indexed[s['id']]
        s['positionSHA']=possha(source_case,c)
    subset['bindingSchema']='by-native-position-v2'
    base="""<!doctype html><html lang=zh><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>原图校框</title><style>*{box-sizing:border-box}body{margin:0;background:#efede5;color:#232a25;font:15px system-ui}header{padding:10px 16px;background:#23382e;color:white}header b{font-size:20px}main{display:grid;grid-template-columns:minmax(0,1fr) 300px;height:calc(100vh - 65px)}article{overflow:auto;background:#313532;position:relative}svg{display:block;width:100%;height:auto;touch-action:none;user-select:none}.box{stroke-width:4;fill:none;vector-effect:non-scaling-stroke;pointer-events:none}.pin{fill:none;stroke:#d64834;stroke-width:4;pointer-events:none}aside{overflow:auto;padding:12px}button,select,input{font:inherit;margin:3px 0;padding:5px}button{cursor:pointer}select{width:100%;height:210px}button:hover{background:#e7dfbe}.legend{font-size:13px;color:#5b5a50}#status{min-height:28px}#img{max-width:96%;height:110px;object-fit:contain;background:#393936}input[type=text]{width:96%}@media(max-width:750px){main{grid-template-columns:1fr;height:auto}article{max-height:55vh}aside{height:auto}}</style><header><b id=h></b><br><small>原像素试切 / 本地审阅。仅导出，不改原图或正式仓库。</small></header><main><article id=wrap><svg id=svg xmlns="http://www.w3.org/2000/svg"><image id="scan"></image><g id=boxes></g><rect class=pin id=rubber visibility=hidden /></svg></article><aside><a href="review.html">原始候选接触表</a><p id=status></p><label><input type=checkbox id=risk>只看优先核对</label><select id=list size=9></select><img id=img alt="所选原始候选"><div id=info></div><label>释字（未知留空）<input id=reading type=text maxlength=20></label><div><button id=prev>上一项</button> <button id=next>下一项</button></div><div><button id=redraw>在原图拖出新框</button> <button id=focus>放大此项</button><button id=showcontext>对照框外原墨</button><button id=all>全图</button></div><div><button id=ok>字形完整，确认</button> <button id=group>共墨/残损，留组</button><button id=hold>待核</button></div><div><button id=undo>撤销一步</button> <button id=reset>还原此框</button></div><button id=exp>导出本次审阅 JSON</button><label>导入已有审阅<input type=file id=imp accept='.json'></label><p class=legend>绿色是低风险候选，不等于验收；金色优先核对，蓝色已签认。共享笔画不拆，原始整列在下方。</p><div id=cols></div></aside></main><script id=model type=application/json>"""
    model=json.dumps(subset,ensure_ascii=False).replace('<','\\u003c')
    (out/'校框.html').write_text(base+model+'</script><script>'+script+'</script></html>','utf8')

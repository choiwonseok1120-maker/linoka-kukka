"""base.jpg の文字の濃さだけを変えた4パターンを作ります（写真・イラスト・線・余白は元のまま）。
使い方: python3 make_variants.py"""
import os, numpy as np
from PIL import Image
here=os.path.dirname(os.path.abspath(__file__))
src=np.asarray(Image.open(os.path.join(here,'base.jpg')).convert('RGB')).astype(np.float32)
h,w,_=src.shape
bg=np.array([253,250,245],np.float32); dark=np.array([40,30,26],np.float32)
# 文字だけを対象にする（写真・イラスト・区切り線・下の白い部分は触らない）
txt=np.ones((h,w),bool)
for x0,y0,x1,y1 in [(880,205,1115,455),(795,525,1200,712),(795,750,1168,1302),(172,1326,1174,1560),(0,1830,w,h),(1300,0,w,h)]:
    txt[y0:y1,x0:x1]=False
for y in (485,732):
    txt[y-4:y+5,:]=False
t=((bg-src).mean(2))/((bg-dark).mean())
t=np.clip((t-0.04)/0.96,0,1)
patterns={'1':(0.85,(54,40,34)),'2':(0.72,(47,34,28)),'3':(0.60,(41,29,24)),'4':(0.50,(35,24,20))}
for k,(g,target) in patterns.items():
    f=t**g
    out=bg+(np.array(target,np.float32)-bg)*f[...,None]
    res=np.where(txt[...,None]&(t[...,None]>0),np.minimum(out,src),src)
    Image.fromarray(np.clip(res,0,255).astype(np.uint8)).save(os.path.join(here,f'pet-guide-{k}.png'))
print('ok')

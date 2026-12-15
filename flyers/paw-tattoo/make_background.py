"""img/background.jpg (2048x3072) を作ります。
上半分（ロゴ・腕・カード）は original.png をそのまま使い、AIで2倍にします。
消すのは「施術詳細」の文字だけ（HTMLで描き直すため）。ロゴは消しません。
下半分は無地のベージュにします（写真と表はHTMLでのせます）。
使い方: python3 make_background.py EDSR_x4.pb"""
import sys, os, numpy as np, cv2
from PIL import Image, ImageFilter
here=os.path.dirname(os.path.abspath(__file__))
im=np.asarray(Image.open(os.path.join(here,'original.png')).convert('RGB')).astype(np.float32)
H,W=im.shape[:2]
L=im.mean(2)
med=cv2.medianBlur(L.astype(np.uint8),41).astype(np.float32)
bright=np.zeros((H,W),np.uint8); bright[250:660,430:]=(L[250:660,430:]>150)
n,lab=cv2.connectedComponents(bright)
card=cv2.dilate((lab==lab[420,600]).astype(np.uint8),np.ones((9,9),np.uint8)).astype(bool)
mask=np.zeros((H,W),bool); mask[290:585,55:550]=True   # 施術詳細の文字だけ
mask&=~card
r,b=im[...,0],im[...,2]
tm=(((L-med)>8)|((r-b)>45))&mask
tm=cv2.dilate(tm.astype(np.uint8)*255,np.ones((7,7),np.uint8)); tm[card]=0
bgr=cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_RGB2BGR)
inp=cv2.cvtColor(cv2.inpaint(bgr,tm,9,cv2.INPAINT_TELEA),cv2.COLOR_BGR2RGB).astype(np.float32)
cm=cv2.dilate(card.astype(np.uint8)*255,np.ones((9,9),np.uint8))
inp2=cv2.cvtColor(cv2.inpaint(cv2.cvtColor(inp.astype(np.uint8),cv2.COLOR_RGB2BGR),cm,15,cv2.INPAINT_TELEA),cv2.COLOR_BGR2RGB).astype(np.float32)
blur=cv2.GaussianBlur(inp2,(0,0),14)
soft=(cv2.GaussianBlur(mask.astype(np.float32),(0,0),8)*(~card))[...,None]
top=inp*(1-soft)+blur*soft
# 上半分をAIで4倍→2048幅に
TOP=720
sr=cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel(sys.argv[1]); sr.setModel('edsr',4)
up=sr.upsample(cv2.cvtColor(np.clip(top[:TOP],0,255).astype(np.uint8),cv2.COLOR_RGB2BGR))
up=cv2.cvtColor(cv2.resize(up,(2048,TOP*2),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype(np.float32)
out=np.zeros((3072,2048,3),np.float32)
out[:TOP*2]=up
# 下半分：左右の端の色からなめらかなベージュ
big=cv2.resize(im,(2048,3072),interpolation=cv2.INTER_CUBIC)
for y in range(1280,3072):
    a=np.median(big[max(0,y-6):y+7,0:16].reshape(-1,3),0); c=np.median(big[max(0,y-6):y+7,2032:].reshape(-1,3),0)
    row=np.stack([np.linspace(a[k],c[k],2048) for k in range(3)],1)
    base=out[y] if y<TOP*2 else row
    t=min(1,(y-1280)/50)
    out[y]=base*(1-t)+row*t
out[1330:]=cv2.GaussianBlur(out[1330:],(0,0),30)
Image.fromarray(np.clip(out,0,255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=1.5,percent=25,threshold=2)).save(os.path.join(here,'img/background.jpg'),quality=94)

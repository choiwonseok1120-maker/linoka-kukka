"""original.jpg の女性だけを切り抜き、無地の壁と床に合成して img/background.jpg（2048×3072）を作ります。
切り抜き: rembg の birefnet-portrait（後ろの男性は入りません）
使い方: python3 make_background.py"""
import os, numpy as np, cv2
from PIL import Image, ImageFilter
from rembg import remove, new_session
here=os.path.dirname(os.path.abspath(__file__))
pil=Image.open(os.path.join(here,'original.jpg')).convert('RGB')
mpath=os.path.join(here,'img/mask.png')
if not os.path.exists(mpath):
    remove(pil,session=new_session('birefnet-portrait'),only_mask=True).save(mpath)
im=np.asarray(pil).astype(np.float32)
alpha=np.asarray(Image.open(mpath)).astype(np.float32)/255
n,lab,st,_=cv2.connectedComponentsWithStats((alpha>0.5).astype(np.uint8))   # 小さなかけらは消す
keep=np.zeros_like(alpha); k=1+np.argmax(st[1:,4]); keep[lab==k]=1
alpha*=cv2.GaussianBlur(cv2.dilate(keep,np.ones((15,15),np.uint8)),(0,0),3)
X0,Y0,CW,CH=0,330,1450,2175                      # 切り取り範囲（2:3）
def hexc(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)
top,mid,base,fl1,fl2=hexc('#c8bbb2'),hexc('#a59891'),hexc('#948882'),hexc('#5a514c'),hexc('#665c56')
FLOOR=2300-Y0                                    # 床の線の高さ
bg=np.zeros((CH,CW,3),np.float32)
for y in range(CH):
    if y<FLOOR-18: t=y/(FLOOR-18); c=top*(1-t)+mid*t
    elif y<FLOOR: c=base
    else: t=(y-FLOOR)/(CH-FLOOR); c=fl1*(1-t)+fl2*t
    bg[y]=c
xx=np.linspace(-1,1,CW); bg*=(1-0.06*xx**2)[None,:,None]
bg=cv2.GaussianBlur(bg,(0,0),2)
sh=np.zeros((CH,CW),np.float32); cv2.ellipse(sh,(600,FLOOR+120),(520,75),0,0,360,1,-1)
bg*=(1-cv2.GaussianBlur(sh,(0,0),35)[...,None]*0.45)
a=alpha[Y0:Y0+CH,X0:X0+CW][...,None]
out=im[Y0:Y0+CH,X0:X0+CW]*a+bg*(1-a)
o=Image.fromarray(np.clip(out,0,255).astype(np.uint8))
o.resize((2048,3072),Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.5,percent=30,threshold=2)).save(os.path.join(here,'img/background.jpg'),quality=94)
o.save('/tmp/claude-0/s/148306245351/scratchpad/sg/composite.png')

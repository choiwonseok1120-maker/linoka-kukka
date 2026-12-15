"""Builds img/background.jpg (2x) and img/photo1-4.jpg from the original flyer.
Usage: python3 make_background.py ORIGINAL.png
Removes the old (blurry) text so the HTML can draw sharp text on top."""
import sys, os, numpy as np, cv2
from PIL import Image, ImageFilter
src=sys.argv[1]
here=os.path.dirname(os.path.abspath(__file__))
pil=Image.open(src).convert('RGB')
im=np.asarray(pil).astype(np.float32)
H,W=im.shape[:2]
L=im.mean(2)
med=cv2.medianBlur(L.astype(np.uint8),41).astype(np.float32)
# white card = bright blob connected to a point inside the card
bright=np.zeros((H,W),np.uint8); bright[250:660,430:]=(L[250:660,430:]>150)
n,lab=cv2.connectedComponents(bright)
card=(lab==lab[420,600])
card=cv2.dilate(card.astype(np.uint8),np.ones((9,9),np.uint8)).astype(bool)
mask=np.zeros((H,W),bool)
for x0,y0,x1,y1 in [(80,55,490,272),(55,295,550,582)]:
    mask[y0:y1,x0:x1]=True
mask&=~card
r,b=im[...,0],im[...,2]
txt=((L-med)>8)|((r-b)>45)
tm=(txt&mask).astype(np.uint8)*255
tm=cv2.dilate(tm,np.ones((7,7),np.uint8)); tm[card]=0
bgr=cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_RGB2BGR)
inp=cv2.cvtColor(cv2.inpaint(bgr,tm,9,cv2.INPAINT_TELEA),cv2.COLOR_BGR2RGB).astype(np.float32)
cm=cv2.dilate(card.astype(np.uint8)*255,np.ones((9,9),np.uint8))
inp2=cv2.cvtColor(cv2.inpaint(cv2.cvtColor(inp.astype(np.uint8),cv2.COLOR_RGB2BGR),cm,15,cv2.INPAINT_TELEA),cv2.COLOR_BGR2RGB).astype(np.float32)
blur=cv2.GaussianBlur(inp2,(0,0),14)
soft=(cv2.GaussianBlur(mask.astype(np.float32),(0,0),8)*(~card))[...,None]
top=inp*(1-soft)+blur*soft
out=top.copy()
for y in range(660,H):
    a=np.median(im[max(0,y-3):y+4,0:8].reshape(-1,3),0); c=np.median(im[max(0,y-3):y+4,1016:1024].reshape(-1,3),0)
    row=np.stack([np.linspace(a[k],c[k],W) for k in range(3)],1)
    t=np.clip((y-680)/30,0,1)
    out[y]=top[y]*(1-t)+row*t
out[700:]=cv2.GaussianBlur(out[700:],(0,0),20)
o=Image.fromarray(np.clip(out,0,255).astype(np.uint8))
o.resize((W*2,H*2),Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2,percent=40,threshold=2)).save(os.path.join(here,'img/background.jpg'),quality=93)
for i,(x0,x1) in enumerate([(66,280),(289,503),(522,734),(743,958)],1):
    p=pil.crop((x0,671,x1,873)).resize(((x1-x0)*2,404),Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.5,percent=50,threshold=2))
    p.save(os.path.join(here,f'img/photo{i}.jpg'),quality=93)
o.save('/tmp/claude-0/s/148306245351/scratchpad/paw/bg_check.png') if os.path.isdir('/tmp/claude-0/s/148306245351/scratchpad/paw') else None

"""original-size.png（サイズ比較）から白いラベルと「サイズ比較 SIZE GUIDE」の文字だけを消して
img/size-photo.png を作ります。ラベルは index.html で大きく描き直しています。
使い方: python3 make_photo.py"""
import os, numpy as np, cv2
here=os.path.dirname(os.path.abspath(__file__))
im=cv2.imread(os.path.join(here,'original-size.png')).astype(np.float32)
orig=im.copy()
def wallfill(y0,y1,x0,x1):
    """壁の部分：上下の壁の色をなめらかにつなぎ、壁の細かい粒子も足す"""
    top=im[y0-6:y0,x0:x1].mean(0); bot=im[y1:y1+6,x0:x1].mean(0)
    t=np.linspace(0,1,y1-y0)[:,None,None]
    fill=top[None]*(1-t)+bot[None]*t
    fill=cv2.GaussianBlur(fill,(0,0),3)
    src=np.tile(orig[300:300+(y1-y0),830:1080],(1,(x1-x0)//250+1,1))[:,:x1-x0]   # 文字のない壁から粒子を借りる
    noise=src-cv2.GaussianBlur(src,(0,0),3)
    im[y0:y1,x0:x1]=fill+noise
labels=[(540,514,550,656),(652,626,663,656),(750,725,762,656),(857,828,864,645),(955,929,965,633)]
m=np.zeros(im.shape[:2],np.uint8)
g=orig.mean(2)
for c,ya,yb,xd in labels:              # 点と線：まわりより明るい画素だけ
    band=g[c-14:c+15,xd-12:822]
    med=np.median(np.concatenate([band[:5],band[-5:]]),0)
    m[c-14:c+15,xd-12:822][band-med[None]>18]=255
    m[c-9:c+10,xd-12:xd+12]=255
m=cv2.dilate(m,np.ones((3,3),np.uint8))
for c,ya,yb,xd in labels:
    wallfill(ya-10,yb+14,818,985)      # 数字と cm
wallfill(108,262,615,1050)             # サイズ比較 / SIZE GUIDE
out=cv2.inpaint(np.clip(im,0,255).astype(np.uint8),m,4,cv2.INPAINT_TELEA)
cv2.imwrite(os.path.join(here,'img/size-photo.png'),out)

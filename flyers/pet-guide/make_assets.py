"""素材づくり: original-guide.jpg からイラスト・写真帯を切り出して EDSR x2 で拡大し、
../size-guide/original.jpg の女性（全身）をアイボリーの壁に合成して img/photo.jpg を作ります。
使い方: python3 make_assets.py"""
import os, numpy as np, cv2
from PIL import Image
here=os.path.dirname(os.path.abspath(__file__))
MODEL='/tmp/claude-0/s/148306245351/scratchpad/paw/EDSR_x2.pb'
sr=cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel(MODEL); sr.setModel('edsr',2)
g=cv2.imread(os.path.join(here,'original-guide.jpg'))
for name,(x0,x1,y0,y1) in {'body':(652,884,214,474),'faces':(305,750,600,794),'strip':(129,898,1183,1352)}.items():
    c=sr.upsample(g[y0:y1,x0:x1])
    if name=='faces':   # イラストの淡い灰色の地をページのアイボリーにそろえる
        f=c.astype(np.float32); b=np.median(np.concatenate([f[:6].reshape(-1,3),f[-6:].reshape(-1,3)]),0)
        page=np.array([245,250,253],np.float32)   # BGR
        c=np.clip(f*(page/np.maximum(b,1)),0,255).astype(np.uint8)
    cv2.imwrite(os.path.join(here,'img',name+'.png'),c)

# --- 全身写真 ---
sg=os.path.join(here,'../size-guide')
im=np.asarray(Image.open(os.path.join(sg,'original.jpg')).convert('RGB')).astype(np.float32)
a=np.asarray(Image.open(os.path.join(sg,'img/mask.png'))).astype(np.float32)/255
n,lab,st,_=cv2.connectedComponentsWithStats((a>0.5).astype(np.uint8))
keep=np.zeros_like(a); keep[lab==1+np.argmax(st[1:,4])]=1
a*=cv2.GaussianBlur(cv2.dilate(keep,np.ones((15,15),np.uint8)),(0,0),3)
a=np.clip((a-0.08)/0.92,0,1)
# 元の壁の色を推定して、髪のふちの灰色を取り除く
w=(a<0.05).astype(np.float32)
B=cv2.GaussianBlur(im*w[...,None],(0,0),25)/np.maximum(cv2.GaussianBlur(w,(0,0),25),1e-3)[...,None]
F=np.clip((im-(1-a[...,None])*B)/np.maximum(a,0.15)[...,None],0,255)
F=np.where(a[...,None]>0.95,im,F)
X0,Y0,CW,CH=130,370,1150,2160
# 壁はページと同じアイボリー（#fdfaf5）にして写真の四角が見えないようにし、足元に淡い影だけ置く
bg=np.ones((CH,CW,3),np.float32)*np.array([253,250,245],np.float32)
FLOOR=2300-Y0
sh=np.zeros((CH,CW),np.float32); cv2.ellipse(sh,(560,FLOOR+60),(360,45),0,0,360,1,-1)
sh=cv2.GaussianBlur(sh,(0,0),45)*np.clip((CH-1-np.arange(CH))/160,0,1)[:,None]   # 下端で影が切れないように
bg*=(1-sh[...,None]*0.16)
ac=a[Y0:Y0+CH,X0:X0+CW][...,None]
out=F[Y0:Y0+CH,X0:X0+CW]*ac+bg*(1-ac)
Image.fromarray(np.clip(out,0,255).astype(np.uint8)).resize((805,1512),Image.LANCZOS).save(os.path.join(here,'img/photo.jpg'),quality=95)
print('ok')

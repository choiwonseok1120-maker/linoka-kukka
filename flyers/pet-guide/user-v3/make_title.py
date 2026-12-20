"""pet-guide-4C.png のタイトル「ペットタトゥー確認事項」だけを大きくして pet-guide-final.png を作ります。
タイトルの中心（左右・上下）は元の位置のまま。ほかは変えません。
使い方: python3 make_title.py [倍率]"""
import os, sys, numpy as np
from PIL import Image, ImageFilter
here=os.path.dirname(os.path.abspath(__file__))
s=float(sys.argv[1]) if len(sys.argv)>1 else 1.35
base=Image.open(os.path.join(here,'pet-guide-4C.png')).convert('RGB')
box=(366,114,956,171)                       # タイトルの範囲（少し余白込み）
out=np.asarray(base).copy()
crop=base.crop(box); out[box[1]:box[3],box[0]:box[2]]=(253,250,245)
cw,ch=crop.size
big=np.asarray(crop.resize((round(cw*s),round(ch*s)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.0,40,2)))
cx,cy=(376+946)/2,(122+162)/2
px=round(cx-((cx-box[0])*s)); py=round(cy-((cy-box[1])*s))
out[py:py+big.shape[0],px:px+big.shape[1]]=np.minimum(out[py:py+big.shape[0],px:px+big.shape[1]],big)
Image.fromarray(out).save(os.path.join(here,'pet-guide-final.png'))

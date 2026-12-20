"""pet-guide-4.png（文字が一番濃い版）の見出し 01〜03 だけを大きくした4パターンを作ります。
見出しの左端と上下の中心は元の位置のまま。写真・イラスト・ほかの文字は変えません。
使い方: python3 make_headings.py"""
import os, numpy as np
from PIL import Image, ImageFilter
here=os.path.dirname(os.path.abspath(__file__))
base=Image.open(os.path.join(here,'pet-guide-4.png')).convert('RGB')
BG=(253,250,245)
heads=[(216,241),(526,551),(773,799)]      # 見出しの上端・下端（y）
X0,X1,SPLIT=108,392,160                     # 見出しの左右の範囲と、番号と文字の境目
lefts=[176,183,181]                         # 見出しの文字の書き出し位置
for k,s in {'A':1.12,'B':1.20,'C':1.28,'D':1.36}.items():
    out=np.asarray(base).copy()
    for (y0,y1),L in zip(heads,lefts):
        out[y0-6:y1+7,X0:X1]=BG                                   # 元の見出しを消す
        # 番号（01など）は左端、見出しの文字は書き出し位置をそのまま保って拡大
        for xa,xb,anchor,shift in [(X0,SPLIT,116,0),(SPLIT,X1,L,round((s-1)*33))]:   # 番号が大きくなった分だけ文字を右へ（間隔を保つ）
            crop=base.crop((xa,y0-6,xb,y1+7)); cw,ch=crop.size
            big=crop.resize((round(cw*s),round(ch*s)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.0,40,2))
            px=round(anchor-(anchor-xa)*s)+shift; py=round((y0+y1)/2-(ch*s)/2+0.5*s)
            b=np.asarray(big)
            out[py:py+b.shape[0],px:px+b.shape[1]]=np.minimum(out[py:py+b.shape[0],px:px+b.shape[1]],b)
    Image.fromarray(out).save(os.path.join(here,f'pet-guide-4{k}.png'))
print('ok')

# usage: mkpage.py <src 1024x1536 png> <out.webp> [top=120]  → 960x1200 (4:5). top: 0~240 (위에서 자를 픽셀)
import sys
from PIL import Image
t=int(sys.argv[3]) if len(sys.argv)>3 else 120
im=Image.open(sys.argv[1]).convert('RGB').resize((960,1440),Image.LANCZOS).crop((0,t,960,t+1200))
im.save(sys.argv[2],quality=86); print(sys.argv[2])

# 만화 그림을 2배로 선명하게 키운다（EDSR 모델, 컴퓨터에서만 돌림. 1536×1024 한 장에 약 7분）
#   pip install "opencv-contrib-python-headless<5"
#   curl -sL -o /tmp/EDSR_x2.pb https://raw.githubusercontent.com/Saafke/EDSR_Tensorflow/master/models/EDSR_x2.pb
#   python3 scripts/comic/upscale.py <그림.png> …  → <그림>-x2.png
import os
import sys
import cv2

sr = cv2.dnn_superres.DnnSuperResImpl_create()
sr.readModel(os.environ.get('EDSR', '/tmp/EDSR_x2.pb'))
sr.setModel('edsr', 2)
for src in sys.argv[1:]:
    cv2.imwrite(src.rsplit('.', 1)[0] + '-x2.png', sr.upsample(cv2.imread(src)))
    print(src)

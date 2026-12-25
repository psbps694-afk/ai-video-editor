import sys,cv2,numpy as np
t=sys.argv[1];R=[]
for s in('cinematic','teaching','viral','business','documentary'):
    im=[cv2.imread(f'/home/claude/shots/{t}_{s}_{i}.jpg') for i in range(8)];h=300;R.append(np.hstack([cv2.resize(x,(int(x.shape[1]*h/x.shape[0]),h)) for x in im]))
w=max(r.shape[1] for r in R);cv2.imwrite(f'/home/claude/shots/{t}_sheet.png',np.vstack([np.pad(r,((0,4),(0,w-r.shape[1]),(0,0))) for r in R]))

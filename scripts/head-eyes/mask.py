import cv2, numpy as np
SRC='/workspace/jack-3d-creator-portfolio/src/assets/hero/motionsites-jack-portrait.png'
im=cv2.imread(SRC, cv2.IMREAD_UNCHANGED)
bgr=im[:,:,:3]; lum=cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY)
eyes={'L':{'box':(460,900,760,1160),'seed':(540,1050)},'R':{'box':(840,900,1140,1160),'seed':(1060,1050)}}
for k,e in eyes.items():
    x0,y0,x1,y1=e['box']
    for T in (60,75,90):
        sub=(lum[y0:y1,x0:x1]>=T).astype(np.uint8)*255
        ff=sub.copy(); m=np.zeros((sub.shape[0]+2,sub.shape[1]+2),np.uint8)
        sx,sy=e['seed'][0]-x0,e['seed'][1]-y0
        cv2.floodFill(ff,m,(sx,sy),128)
        comp=(ff==128).astype(np.uint8)*255
        cnts,_=cv2.findContours(comp,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
        filled=np.zeros_like(comp); cv2.drawContours(filled,cnts,-1,255,-1)
        area=int((filled>0).sum()); bb=cv2.boundingRect(max(cnts,key=cv2.contourArea))
        print(k,T,'area',area,'bbox',bb, 'touches edge', bb[0]==0 or bb[1]==0 or bb[0]+bb[2]>=sub.shape[1] or bb[1]+bb[3]>=sub.shape[0])
        if T==75:
            vis=bgr[y0:y1,x0:x1].copy(); cv2.drawContours(vis,cnts,-1,(0,255,0),1)
            cv2.imwrite(f'vis_{k}.png',cv2.resize(vis,None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST))
            np.save(f'mask_{k}.npy',filled)

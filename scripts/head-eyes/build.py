import cv2, numpy as np, json
SRC='/workspace/jack-3d-creator-portfolio/src/assets/hero/motionsites-jack-portrait.png'
im=cv2.imread(SRC, cv2.IMREAD_UNCHANGED); bgr=im[:,:,:3]; lum=cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY)
eyes={'L':(460,900),'R':(840,900)}
out={}
for k,(x0,y0) in eyes.items():
    scl=np.load(f'mask_{k}.npy')>0
    crop=cv2.GaussianBlur(lum[y0:y0+260,x0:x0+300],(5,5),0)
    c=cv2.HoughCircles(crop,cv2.HOUGH_GRADIENT,dp=1,minDist=200,param1=60,param2=20,minRadius=50,maxRadius=68)
    cx,cy,r=[float(v) for v in c[0][0]]
    print(k,'iris',cx+x0,cy+y0,r)
    H,W=scl.shape
    xs=[];tops=[];bots=[]
    for x in range(W):
        col=np.where(scl[:,x])[0]
        if len(col)==0: continue
        # skip columns where iris disk dominates the boundary
        if abs(x-cx)<r*0.98: continue
        xs.append(x); tops.append(col.min()); bots.append(col.max())
    xs=np.array(xs); pt=np.polyfit(xs,tops,3); pb=np.polyfit(xs,bots,3)
    xmin,xmax=xs.min(),xs.max()
    yy,xx=np.mgrid[0:H,0:W]
    opening=(yy>=np.polyval(pt,xx)-1)&(yy<=np.polyval(pb,xx)+1)&(xx>=xmin)&(xx<=xmax)
    disk=(xx-cx)**2+(yy-cy)**2<=(r+2)**2
    union=scl|disk
    union=cv2.dilate(union.astype(np.uint8),np.ones((5,5),np.uint8))>0
    opening=(opening&union)|scl
    opening=cv2.morphologyEx(opening.astype(np.uint8)*255,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    cnts,_=cv2.findContours(opening,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    cnt=max(cnts,key=cv2.contourArea)
    approx=cv2.approxPolyDP(cnt,0.8,True)[:,0,:]
    out[k]={'cx':cx+x0,'cy':cy+y0,'r':r,'poly':[[int(p[0]+x0),int(p[1]+y0)] for p in approx],'bbox':[int(v) for v in cv2.boundingRect(cnt)]}
    np.save(f'open_{k}.npy',opening>0)
    vis=bgr[y0:y0+260,x0:x0+300].copy(); cv2.drawContours(vis,[cnt],-1,(0,255,0),1)
    cv2.circle(vis,(int(cx),int(cy)),int(r),(255,0,255),1)
    cv2.imwrite(f'open_vis_{k}.png',cv2.resize(vis,None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST))
json.dump(out,open('eyes.json','w'))
print({k:(len(v['poly']),v['bbox']) for k,v in out.items()})
a=cv2.imread('open_vis_L.png'); b=cv2.imread('open_vis_R.png'); cv2.imwrite('open_vis_LR.png',np.hstack([a,b]))

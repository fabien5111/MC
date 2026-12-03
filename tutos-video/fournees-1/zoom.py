import subprocess,sys
# clip: (W, X, Y, t_in, d_in, t_out, d_out)  region W x W*9/16 à partir de (X,Y)
Z={'LB':(1280,160,360,0.0,1.2,None,0),
   'LC':(1280,160,230,0.0,0.01,None,0),
   'LD':(1280,160,230,0.0,0.01,None,0),
   'LE':(1280,160,230,0.0,0.01,None,0),
   'LF':(1280,160,0,0.0,0.01,2.4,1.0),
   'LG':(1280,160,0,0.0,0.01,2.4,1.0)}
for c,(W,X,Y,ti,di,to,do) in Z.items():
    z0=1920/W
    s=f"clip((t-{ti})/{di},0,1)"
    if to is not None: s=f"({s}-clip((t-{to})/{do},0,1))"
    sm=f"({s}*{s}*(3-2*{s}))" if to is None else f"(st({s}); ld(0)*ld(0)*(3-2*ld(0)))"
    sm=f"(({s})*({s})*(3-2*({s})))"
    z=f"(1+{z0-1}*{sm})"
    vf=(f"scale=w='1920*{z}':h='1080*{z}':eval=frame:flags=bicubic,"
        f"crop=1920:1080:x='{X*z0}*{sm}':y='{Y*z0}*{sm}'")
    subprocess.run(['ffmpeg','-y','-v','error','-i',f'clips/{c}.mp4','-vf',vf,'-an','-c:v','libx264','-crf','18','-pix_fmt','yuv420p',f'clips_zoom/{c}.mp4'],check=True)
    print(c,'ok')

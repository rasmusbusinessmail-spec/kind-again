import json,subprocess,numpy as np,soundfile as sf
S=json.load(open('video/script.json')); L=json.load(open('video/out/len.json')); A=[];t=0;srt=[];n=0
f=lambda x:'%02d:%02d:%02d,%03d'%(x//3600,x//60%60,x%60,round(x%1*1000)%1000)
import re
for k,s in S:
    a,r=sf.read(f'video/out/{k}.wav'); A+=[a,np.zeros(int(.55*r))]
    parts=re.findall(r'[^.!?]+[.!?]+',s); c=t
    for q in parts: d=L[k]*len(q)/sum(map(len,parts)); n+=1; srt.append(f'{n}\n{f(c)} --> {f(c+d)}\n{q.strip()}\n'); c+=d
    t+=L[k]+.55
sf.write('video/out/voice.wav',np.concatenate(A),r); open('video/kind-again.srt','w').write('\n'.join(srt)); print(round(t,1),'s')
subprocess.run('ffmpeg -y -loglevel error -f concat -safe 0 -i video/out/frames.txt -i video/out/voice.wav -vf fps=25,format=yuv420p -c:v libx264 -preset veryfast -crf 19 -af loudnorm=I=-16:TP=-1.5 -ar 48000 -c:a aac -b:a 160k -shortest -movflags +faststart video/kind-again.mp4',shell=True,check=True)

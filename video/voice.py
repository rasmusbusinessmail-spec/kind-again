import json,sys,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro(sys.argv[1]+'/k.onnx',sys.argv[1]+'/v.bin'); T={}
for n,t in json.load(open('video/script.json')):
    a,r=k.create(t,voice='af_heart',speed=1.03,lang='en-us'); sf.write(f'video/out/{n}.wav',a,r); T[n]=len(a)/r
json.dump(T,open('video/out/len.json','w')); print(T,sum(T.values()))

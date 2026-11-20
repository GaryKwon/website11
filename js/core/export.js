import {download} from './util.js';

export function png(canvas,name='motion-lab.png'){
  return new Promise((resolve,reject)=>{
    try{canvas.toBlob(blob=>{
      if(!blob)return reject(new Error('Canvas export failed'));
      download(blob,name);resolve(blob);
    },'image/png')}
    catch(err){reject(err)}
  });
}
export function json(obj,name){download(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}),name)}

export async function record(canvas,seconds=5){
  if(!canvas.captureStream||!window.MediaRecorder)throw Error('Video recording is not supported in this browser');
  const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!type)throw Error('This browser does not support WebM recording');
  const stream=canvas.captureStream(30);
  try{
    const recorder=new MediaRecorder(stream,{mimeType:type});
    return await new Promise((resolve,reject)=>{
      const chunks=[];
      let finished=false;
      let timer;
      const cleanup=()=>{clearTimeout(timer);stream.getTracks().forEach(t=>t.stop())};
      const fail=err=>{
        if(finished)return;
        finished=true;cleanup();
        try{if(recorder.state!=='inactive')recorder.stop()}catch(e){}
        reject(err instanceof Error?err:Error('Recording failed'));
      };
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
      recorder.onerror=()=>fail(Error('Recording failed'));
      recorder.onstop=()=>{
        if(finished)return;
        finished=true;cleanup();
        const blob=new Blob(chunks,{type});
        if(!blob.size){reject(Error('Recording produced an empty video'));return}
        download(blob,'motion-lab-recording.webm');resolve(blob);
      };
      try{
        recorder.start(200);
        timer=setTimeout(()=>{try{if(recorder.state!=='inactive')recorder.stop()}catch(err){fail(err)}},seconds*1000);
      }catch(err){fail(err)}
    });
  }finally{stream.getTracks().forEach(t=>t.stop())}
}

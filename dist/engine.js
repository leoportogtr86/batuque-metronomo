export class Metronome {
  constructor(onTick, onError = () => {}) { this.onTick=onTick; this.onError=onError; this.bpm=100; this.meter=4; this.division=1; this.volume=.65; this.sound='wood'; this.running=false; this.queue=[]; this.sources=new Set(); }
  async start() {
    if(this.running) return;
    const Audio=globalThis.AudioContext || globalThis.webkitAudioContext;
    if(!Audio) throw new Error('Este navegador não oferece áudio compatível. Tente abrir no Safari ou Chrome.');
    this.ctx ||= new Audio(); await this.ctx.resume();
    if(this.ctx.state!=='running') throw new Error('O áudio não iniciou. Toque em Começar novamente.');
    this.master ||= this.ctx.createGain(); this.master.disconnect(); this.master.connect(this.ctx.destination); this.master.gain.value=this.volume;
    this.running=true; this.step=0; this.next=this.ctx.currentTime+.08; this.schedule();
    this.timer=setInterval(()=>{try{this.schedule();}catch(error){this.stop();this.onError(error);}},25);
    const draw=()=>{if(!this.running)return; const now=this.ctx.getOutputTimestamp?.(); const audioNow=now?.contextTime>0 ? now.contextTime+(performance.now()-now.performanceTime)/1000 : this.ctx.currentTime-(this.ctx.outputLatency || 0); let latest; while(this.queue.length && this.queue[0].time<=audioNow) latest=this.queue.shift(); if(latest)this.onTick(latest); this.frame=requestAnimationFrame(draw);};
    this.frame=requestAnimationFrame(draw);
  }
  schedule(){
    if(!this.running)return;
    // Skip stale work after a delayed timer instead of emitting a burst of clicks.
    if(this.next<this.ctx.currentTime-.1){const duration=60/this.bpm/this.division;const missed=Math.ceil((this.ctx.currentTime-this.next)/duration);this.step+=missed;this.next+=missed*duration;}
    while(this.next<this.ctx.currentTime+.1){const sub=this.step%this.division, beat=Math.floor(this.step/this.division)%this.meter; this.click(this.next,beat===0&&sub===0,sub>0); this.queue.push({time:this.next,beat,sub,step:this.step});this.step++;this.next+=60/this.bpm/this.division;}
  }
  click(time,accent,sub){
    const osc=this.ctx.createOscillator(),gain=this.ctx.createGain();
    const freq=this.sound==='wood'?(accent?1250:850):this.sound==='bell'?(accent?1568:1047):(accent?1500:1000);
    osc.type=this.sound==='digital'?'square':'sine';osc.frequency.setValueAtTime(sub?freq*.75:freq,time);
    if(this.sound==='wood')osc.frequency.exponentialRampToValueAtTime(freq*.45,time+.035);
    const length=this.sound==='bell'?.13:.045;
    gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime((sub?.13:accent?.42:.3)*(this.sound==='digital'?.45:1),time+.002);gain.gain.exponentialRampToValueAtTime(.0001,time+length);
    osc.connect(gain);gain.connect(this.master);osc.start(time);osc.stop(time+length+.01);this.sources.add(osc);osc.onended=()=>{this.sources.delete(osc);osc.disconnect();gain.disconnect();};
  }
  setVolume(value){this.volume=value;if(this.master)this.master.gain.setTargetAtTime(value,this.ctx.currentTime,.015);}
  configure(values){Object.assign(this,values);if(this.running){this.clear();this.step=0;this.next=this.ctx.currentTime+.06;this.schedule();}}
  clear(){this.queue=[];for(const osc of this.sources){try{osc.stop();}catch{}}this.sources.clear();}
  stop(){this.running=false;clearInterval(this.timer);cancelAnimationFrame(this.frame);this.clear();}
}

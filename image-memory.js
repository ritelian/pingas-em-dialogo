/* Duas vozes na composição. Cada frase conserva a posição da pincelada que a originou. */
(function(root){
  'use strict';
  class ImageMemoryState {
    constructor(){this.reset();}
    reset(){
      this.time=0;
      this.memoryWords=[];
      this._lastPointId=-1;
      this._lastStroke={human:null,machine:null};
      return this;
    }
    update(dt,points,imageWidth,imageHeight){
      if(Number.isFinite(dt)&&dt>0){this.time+=dt;}
      for(const word of this.memoryWords){
        word.age=this.time-word.born;
        word.alpha=.34+.56*Math.exp(-word.age/8);
      }
      if(!imageWidth||!imageHeight){return this;}
      for(const point of points){
        if(point.id<=this._lastPointId){continue;}
        this._lastPointId=point.id;
        if(point.kind!=='gesture'&&point.kind!=='reply'&&point.kind!=='echo'){continue;}
        if(this._lastStroke[point.source]===point.strokeId){continue;}
        this._lastStroke[point.source]=point.strokeId;
        this.memoryWords=this.memoryWords.filter(word=>word.source!==point.source);
        this.memoryWords.push({
          pointId:point.id,strokeId:point.strokeId,pairId:point.pairId,
          source:point.source,kind:point.kind,x:point.x,y:point.y,z:point.z,
          text:point.source==='human'?'deixo uma marca':point.kind==='echo'?'recordo o teu gesto':'respondo ao gesto',
          born:this.time,age:0,alpha:.9
        });
      }
      return this;
    }
  }
  root.ImageMemoryState=ImageMemoryState;
  if(typeof module!=='undefined'&&module.exports){module.exports=ImageMemoryState;}
})(globalThis);

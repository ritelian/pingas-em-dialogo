/*
 * O espaço da pintura. Variações visuais de água, vento, fogo e gelo.
 * São transformações reversíveis de apresentação, não simulações físicas.
 * As amostras guardadas no EncounterModel nunca são alteradas por este módulo.
 */
(function (root) {
  'use strict';
  const ELEMENTS=Object.freeze(['papel','agua','vento','fogo','gelo','terra']);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const fraction=n=>n-Math.floor(n);
  const noise=n=>fraction(Math.sin(n*12.9898+78.233)*43758.5453);
  const palette={
    papel:[[250,247,239],[233,229,219]],agua:[[231,242,242],[161,189,201]],
    vento:[[234,240,234],[180,198,193]],fogo:[[61,43,43],[127,75,48]],gelo:[[233,245,249],[168,199,221]],terra:[[241,230,207],[179,149,111]]
  };
  const colour=(rgb,alpha)=>`rgba(${rgb.map(n=>Math.round(n)).join(',')},${alpha})`;
  const vector=point=>({x:Number.isFinite(point?.x)?point.x:0,y:Number.isFinite(point?.y)?point.y:0,z:Number.isFinite(point?.z)?point.z:0});

  class EnvironmentModel {
    constructor() {this.reset();}
    reset() {
      this.images={};this.time=0;this.mode='papel';this.stage='papel';this.stageIndex=0;
      this.weights={papel:1,agua:0,vento:0,fogo:0,gelo:0,terra:0};
      return this;
    }
    setImages(images) {this.images={...images};return this;}
    setMode(mode) {
      if (mode!=='auto'&&!ELEMENTS.includes(mode)) return false;
      this.mode=mode;
      if(mode!=='auto') {this.stage=mode;this.stageIndex=ELEMENTS.indexOf(mode);}
      return true;
    }
    update(dt,context={}) {
      // A pausa conserva também a fase das ondas, do vento e das brasas.
      if(!Number.isFinite(dt)||dt<=0) return this;
      this.time+=dt;
      if(this.mode==='auto'&&!context.isDrawing) {
        const count=Number.isFinite(context.gestureCount)?context.gestureCount:
          Number.isFinite(context.pairCount)?context.pairCount:0;
        this.stageIndex=Math.floor(Math.max(0,count)/3)%ELEMENTS.length;
        this.stage=ELEMENTS[this.stageIndex];
      }
      const mix=1-Math.exp(-dt/1.15);
      let sum=0;
      for(const name of ELEMENTS) {
        const target=name===this.stage?1:0;
        this.weights[name]+=(target-this.weights[name])*mix;
        if(Math.abs(this.weights[name]-target)<0.00005) this.weights[name]=target;
        sum+=this.weights[name];
      }
      for(const name of ELEMENTS) {this.weights[name]/=sum;}
      return this;
    }
    get state() {
      return {time:this.time,mode:this.mode,stage:this.stage,stageIndex:this.stageIndex,weights:{...this.weights}};
    }
    get renderKey() {
      if(this.stage==='papel'&&this.weights.papel>0.9999) return 'papel';
      return `${this.stage}:${Math.floor(this.time*20)}:${ELEMENTS.map(n=>Math.round(this.weights[n]*1000)).join(',')}`;
    }
    deform(point,options={}) {
      const p=vector(point);
      if(options.active) return p;
      const w=this.weights,t=this.time,phase=(Number(options.pairId)||0)*0.63;
      const dx=w.agua*0.016*Math.sin(p.y*6+t*0.7+p.z*2)+
        w.vento*(0.05*Math.sin(t*0.7+p.y*1.3)+0.014*Math.cos(p.z*4+t*1.5))+
        w.fogo*0.008*Math.sin(p.y*27+t*8+phase)+
        w.gelo*(Math.round(p.x/0.055)*0.055-p.x)*0.6+w.terra*0.008*Math.sin(p.y*35+p.x*7);
      const dy=w.agua*(0.018*Math.sin(p.x*6-t*0.8)+0.007*Math.cos(p.z*2+t))+
        w.vento*0.012*Math.sin(p.x*3+t*0.8)+
        w.fogo*(-0.019*Math.pow(Math.sin(p.x*10+t*0.9),2)+0.006*Math.sin(p.y*29+t*9))+
        w.gelo*(Math.round(p.y/0.055)*0.055-p.y)*0.6+w.terra*0.008*Math.cos(p.x*31);
      const dz=w.agua*0.03*Math.sin(p.x*7+p.y*4-t*1.1)+
        w.vento*0.019*Math.sin(p.y*5-t*1.7)+w.fogo*0.014*Math.sin(p.y*23+t*7+phase)+
        w.gelo*((Math.round(p.z/0.055)*0.055-p.z)*0.6+0.006*Math.sin(t*0.2+p.x*9))+w.terra*0.024*Math.sin(p.x*13)*Math.cos(p.y*11);
      return {x:p.x+clamp(dx,-0.08,0.08),y:p.y+clamp(dy,-0.06,0.06),z:p.z+clamp(dz,-0.05,0.05)};
    }
    styleAt(point={},options={}) {
      if(options.active) return {alpha:1,tint:null,tintAmount:0,glow:0};
      const p=vector(point),w=this.weights;
      const flicker=0.5+0.5*Math.sin(p.x*21+p.y*16+this.time*3.4);
      const amount=w.agua*0.09+w.vento*0.025+w.fogo*0.34+w.gelo*0.3+w.terra*0.14;
      const colours={agua:[73,155,192],vento:[169,186,159],fogo:[255,123,48],gelo:[158,221,248],terra:[166,120,75]};
      const strengths={agua:w.agua*0.09,vento:w.vento*0.025,fogo:w.fogo*0.34,gelo:w.gelo*0.3,terra:w.terra*0.14};
      const tint=amount>0? [0,1,2].map(c=>Object.keys(colours).reduce((sum,k)=>sum+colours[k][c]*strengths[k],0)/amount):null;
      return {alpha:clamp(1-w.fogo*(0.22+0.22*flicker)-w.gelo*0.045,0.5,1),tint,
        tintAmount:amount,glow:w.fogo*(0.12+0.1*flicker)};
    }
    appearance(point,options) {return this.styleAt(point,options);}

    // A imagem é a superfície: cada triângulo acompanha a perspetiva e a deformação.
    renderSurface(ctx,view,project) {
      const nx=12,ny=8,center=Number(view.depthCenter)||0;
      const width=view.width||800,height=view.height||600;
      if(typeof OffscreenCanvas!=='undefined'&&(!this._surfaceCanvas||this._surfaceCanvas.width!==width||this._surfaceCanvas.height!==height))this._surfaceCanvas=new OffscreenCanvas(width,height);
      const surface=this._surfaceCanvas,paint=surface?surface.getContext('2d'):ctx;
      const vertices=[];
      for(let j=0;j<=ny;j++){
        for(let i=0;i<=nx;i++){
          const u=i/nx,v=j/ny;
          vertices.push({u,v,p:project(this.deform({x:(u-.5)*3.9,y:(v-.5)*2.65,z:center-.30}))});
        }
      }
      const triangle=(image,a,b,c,alpha)=>{
        if(!a.p||!b.p||!c.p)return;
        const iw=image.width,ih=image.height;
        const x0=a.u*iw,y0=a.v*ih,x1=b.u*iw,y1=b.v*ih,x2=c.u*iw,y2=c.v*ih;
        const det=x0*(y1-y2)+x1*(y2-y0)+x2*(y0-y1);if(Math.abs(det)<.001)return;
        const px=[a.p.x,b.p.x,c.p.x],py=[a.p.y,b.p.y,c.p.y];
        const coefficients=q=>[(q[0]*(y1-y2)+q[1]*(y2-y0)+q[2]*(y0-y1))/det,
          (q[0]*(x2-x1)+q[1]*(x0-x2)+q[2]*(x1-x0))/det,
          (q[0]*(x1*y2-x2*y1)+q[1]*(x2*y0-x0*y2)+q[2]*(x0*y1-x1*y0))/det];
        const tx=coefficients(px),ty=coefficients(py);
        paint.save();paint.globalAlpha=alpha;paint.beginPath();
        // Uma margem subpixel evita fissuras entre triângulos adjacentes.
        const cx=(px[0]+px[1]+px[2])/3,cy=(py[0]+py[1]+py[2])/3;
        for(let k=0;k<3;k++){const dx=px[k]-cx,dy=py[k]-cy,l=Math.hypot(dx,dy)||1;
          const x=px[k]+dx/l*.55,y=py[k]+dy/l*.55;if(k)paint.lineTo(x,y);else paint.moveTo(x,y);}
        paint.closePath();paint.clip();paint.transform(tx[0],ty[0],tx[1],ty[1],tx[2],ty[2]);
        paint.drawImage(image,0,0);paint.restore();
      };
      for(const name of ELEMENTS){
        const image=this.images[name],weight=this.weights[name];
        if(!image||!image.width||weight<.005)continue;
        if(surface)paint.clearRect(0,0,width,height);
        for(let j=0;j<ny;j++){
          for(let i=0;i<nx;i++){
            const a=vertices[j*(nx+1)+i],b=vertices[j*(nx+1)+i+1],c=vertices[(j+1)*(nx+1)+i+1],d=vertices[(j+1)*(nx+1)+i];
            triangle(image,a,b,c,surface?1:.63*weight);triangle(image,a,c,d,surface?1:.63*weight);
          }
        }
        if(surface){ctx.save();ctx.globalAlpha=.63*weight;ctx.drawImage(surface,0,0);ctx.restore();}
      }
    }

    renderBackground(ctx,view={}) {
      if(!ctx) return;
      const width=Number.isFinite(view.width)?view.width:800,height=Number.isFinite(view.height)?view.height:600;
      if(width<=0||height<=0) return;
      const yaw=Number.isFinite(view.yaw)?view.yaw:0,pitch=Number.isFinite(view.pitch)?view.pitch:0;
      const scale=(Number.isFinite(view.scale)?view.scale:180)*(Number.isFinite(view.zoom)?view.zoom:1);
      const center=Number.isFinite(view.depthCenter)?view.depthCenter:0;
      const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),camera=height/2/Math.tan(Math.PI/6);
      const project=point=>{
        const z=point.z-center,x=point.x*cy+z*sy,rz=-point.x*sy+z*cy;
        const y=(point.y*cx-rz*sx)*scale-8,depth=(point.y*sx+rz*cx)*scale;
        if(depth>camera*0.88) return null;
        const k=camera/(camera-depth),p={x:width/2+x*scale*k,y:height/2+y*k};
        return Math.abs(p.x)<width*5&&Math.abs(p.y)<height*5?p:null;
      };
      const line=(points,stroke,alpha,lineWidth=1)=>{
        ctx.strokeStyle=colour(stroke,alpha);ctx.lineWidth=lineWidth;ctx.beginPath();let drawing=false;
        for(const point of points){const p=project(point);if(!p){drawing=false;continue;}
          if(drawing)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);drawing=true;}
        ctx.stroke();
      };
      const colours=[0,1].map(side=>[0,1,2].map(c=>ELEMENTS.reduce((sum,n)=>sum+palette[n][side][c]*this.weights[n],0)));
      const w=this.weights,t=this.time;
      ctx.save();
      try {
        ctx.globalAlpha=1;
        const gradient=ctx.createRadialGradient(width*(0.47+0.045*Math.sin(yaw)),height*(0.42+pitch*0.035),10,width/2,height/2,Math.max(width,height)*0.8);
        gradient.addColorStop(0,colour(colours[0],1));gradient.addColorStop(1,colour(colours[1],1));
        ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
        this.renderSurface(ctx,view,project);
        // Um chão discreto dá referência à rotação, sem cercar a pintura numa caixa.
        for(let i=-6;i<=6;i++) {
          line([{x:i*0.55,y:1.55,z:center-4},{x:i*0.55,y:1.55,z:center+4}],[86,100,107],0.055);
          line([{x:-4,y:1.55,z:center+i*0.55},{x:4,y:1.55,z:center+i*0.55}],[86,100,107],0.055);
        }
        if(w.papel>0.01) {
          ctx.fillStyle=colour([93,77,57],0.06*w.papel);
          for(let i=0;i<220;i++){ctx.fillRect(noise(i+1)*width,noise(i+431)*height,0.7,1);}
        }
        if(w.agua>0.01) {
          for(let row=-8;row<=8;row++) {
            const points=[];
            for(let i=0;i<=28;i++) {
              const x=-3.6+i*7.2/28;
              points.push({x,y:row*0.22+0.045*Math.sin(x*3.3-t*0.65+row*0.7),z:center-0.18+0.06*Math.sin(x*2.7+t*0.55+row)});
            }
            line(points,[74,139,164],0.15*w.agua,1.3);
          }
        }
        if(w.vento>0.01) {
          for(let row=0;row<14;row++) {
            const points=[],offset=fraction(t*0.07+row*0.217)*1.3;
            for(let i=0;i<=18;i++) {
              const x=-4+i*8/18+offset;
              points.push({x,y:-1.6+row*0.25+0.12*Math.sin(x*1.5+t*0.5+row),z:center-0.35+0.1*Math.sin(x+row)});
            }
            line(points,[100,139,129],0.13*w.vento,0.8);
          }
        }
        if(w.fogo>0.01) {
          for(let i=0;i<36;i++) {
            const life=fraction(t*(0.06+noise(i)*0.04)+noise(i+51));
            const x=(noise(i+111)-0.5)*5+0.09*Math.sin(t*0.8+i),y=1.5-life*3.6;
            const p=project({x,y,z:center-0.4+noise(i+92)*0.6});if(!p)continue;
            ctx.globalAlpha=w.fogo*Math.sin(Math.PI*life)*0.7;
            ctx.fillStyle=i%3?'#edb372':'#f6d5aa';ctx.beginPath();ctx.arc(p.x,p.y,0.8+noise(i+21)*1.4,0,Math.PI*2);ctx.fill();
          }
          ctx.globalAlpha=1;
          for(let row=0;row<7;row++) {
            const points=[];
            for(let i=0;i<=22;i++) {
              const x=-3.5+i*7/22;
              points.push({x,y:1.3-row*0.1+0.035*Math.sin(x*4+t*1.1+row),z:center-0.3});
            }
            line(points,[225,136,82],0.045*w.fogo);
          }
        }
        if(w.gelo>0.01) {
          for(let row=-4;row<=4;row++){
            for(let col=-5;col<=5;col++) {
              const x=col*0.48+(row%2)*0.24,y=row*0.36,z=center-0.21+noise(row*33+col)*0.05;
              const points=[{x,y,z},{x:x+0.48,y,z},{x:x+0.24,y:y+0.36,z}];
              const projected=points.map(project);if(projected.some(p=>!p))continue;
              const shimmer=0.65+0.35*Math.sin(t*0.25+row+col);
              ctx.fillStyle=colour([232,250,255],0.045*w.gelo*shimmer);
              ctx.beginPath();ctx.moveTo(projected[0].x,projected[0].y);
              ctx.lineTo(projected[1].x,projected[1].y);ctx.lineTo(projected[2].x,projected[2].y);ctx.closePath();ctx.fill();
              line([...points,points[0]],[108,160,193],0.11*w.gelo,0.8);
            }
          }
        }
      } finally {ctx.restore();}
    }
  }
  EnvironmentModel.MODES=Object.freeze(['papel','auto','agua','vento','fogo','gelo','terra']);
  EnvironmentModel.ELEMENTS=ELEMENTS;
  root.EnvironmentModel=EnvironmentModel;
  if(typeof module!=='undefined'&&module.exports)module.exports=EnvironmentModel;
})(typeof globalThis!=='undefined'?globalThis:this);

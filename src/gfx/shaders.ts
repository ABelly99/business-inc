/** All GLSL. One material shader draws every surface; patterns are filtered analytically so nothing shimmers. */

const COMMON = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2DShadow;
`;

const LIGHT = /* glsl */ `
uniform vec3 uSun;
uniform vec3 uSunCol;
uniform vec3 uSky;
uniform vec3 uSide;
uniform vec3 uGnd;
uniform float uNight;
uniform float uTime;
uniform float uSnow;
uniform float uWet;
uniform float uShadowOn;
uniform float uCloud;
uniform sampler2DShadow uShadow;
uniform vec2 uShTexel;

float hash1(float n){ return fract(sin(n*12.9898)*43758.5453); }
float hash2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);
}
float sunShadow(vec3 s){
  if(uShadowOn<.5) return 1.;
  if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
  float v=texture(uShadow,vec3(s.xy+uShTexel*vec2(-.75,-.25),s.z));
  v+=texture(uShadow,vec3(s.xy+uShTexel*vec2(.25,-.75),s.z));
  v+=texture(uShadow,vec3(s.xy+uShTexel*vec2(.75,.25),s.z));
  v+=texture(uShadow,vec3(s.xy+uShTexel*vec2(-.25,.75),s.z));
  return v*.25;
}
vec3 lightAt(vec3 n, vec3 sp, vec3 wp){
  float d=max(dot(n,uSun),0.);
  float sh=d>0.?sunShadow(sp):0.;
  if(uCloud>0.){
    float c=vnoise(wp.xz*.0042+vec2(uTime*.012,uTime*.005))*.65+vnoise(wp.xz*.011+vec2(uTime*.02,0.))*.35;
    sh*=1.-uCloud*smoothstep(.5,.72,c);
  }
  vec3 amb=n.y>0.?mix(uSide,uSky,n.y*n.y):mix(uSide,uGnd,n.y*n.y);
  // the wall turned away from the sun gets a slightly cooler, darker ambient
  amb*=mix(1.,.84,max(n.x,0.)*(1.-max(n.y,0.)));
  return amb+uSunCol*d*sh;
}
`;

export const STATIC_VS =
  COMMON +
  /* glsl */ `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNrm;
layout(location=2) in vec2 aUv;
layout(location=3) in vec4 aCol;
layout(location=4) in vec4 aCol2;
layout(location=5) in vec4 aPar;
layout(location=6) in vec2 aCell;
layout(location=7) in vec2 aBld;
uniform mat4 uVP;
uniform mat4 uSVP;
uniform sampler2D uBld;
uniform float uBias;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec4 vCol; out vec4 vCol2; out vec4 vPar; out vec2 vCell; out vec3 vS; out vec4 vB;
void main(){
  int id=int(aBld.x+.5);
  vec4 b=texelFetch(uBld,ivec2(id&63,id>>6),0);
  vec3 p=aPos;
  p.y=p.y>.4?.4+(p.y-.4)*b.x:p.y;
  vW=p; vN=aNrm.xyz; vUv=aUv; vCol=aCol; vCol2=aCol2; vPar=aPar; vCell=aCell/256.; vB=b;
  if(b.x!=1.&&abs(aNrm.y)<.5) vUv.y*=b.x;
  vec4 s=uSVP*vec4(p+aNrm.xyz*uBias,1.);
  vS=s.xyz*.5+.5;
  gl_Position=uVP*vec4(p,1.);
}`;

export const STATIC_FS =
  COMMON +
  LIGHT +
  /* glsl */ `
in vec3 vW; in vec3 vN; in vec2 vUv; in vec4 vCol; in vec4 vCol2; in vec4 vPar; in vec2 vCell; in vec3 vS; in vec4 vB;
uniform vec3 uGrassA;
uniform vec3 uGrassB;
uniform vec3 uWaterA;
uniform vec3 uWaterB;
uniform vec3 uBrand;
uniform float uIndoor;
uniform float uAlpha;
uniform sampler2D uTex;
uniform vec4 uRects[26];
out vec4 o;

float ptrain(float x,float a,float b,float w){
  w=max(w,1e-4);
  float x0=x-.5*w,x1=x+.5*w,l=b-a;
  float i0=l*floor(x0)+clamp(fract(x0)-a,0.,l);
  float i1=l*floor(x1)+clamp(fract(x1)-a,0.,l);
  return clamp((i1-i0)/w,0.,1.);
}
float line1(float x,float t,float w){ return ptrain(x+t*.5,0.,t,w); }

void main(){
  int pat=int(vPar.x+.5);
  float seed=floor(vPar.y+.5);
  float fx=vPar.z/255., fy=vPar.w/255.;
  vec3 c=vCol.rgb, c2=vCol2.rgb;
  vec3 N=normalize(vN);
  vec2 cell=max(vCell,vec2(.004));
  vec2 p=vUv/cell;
  vec2 fw=vec2(length(vec2(dFdx(p.x),dFdy(p.x))),length(vec2(dFdx(p.y),dFdy(p.y))));
  float far=smoothstep(.3,.85,max(fw.x,fw.y));
  vec2 id=floor(p), q=fract(p);
  vec3 alb=c; vec3 emi=vec3(0.); float glass=0.;

  if(pat==1||pat==5||pat==17){ // punched windows, arched windows, balconies
    float ax=.5-fx*.5,bx=.5+fx*.5,ay=.5-fy*.5,by=.5+fy*.5;
    float r=hash2(id+seed*17.13), r2=hash2(id*1.37+seed*3.7+9.);
    float w=ptrain(p.x,ax,bx,fw.x)*ptrain(p.y,ay,by,fw.y);
    if(pat==5){
      vec2 e=vec2((q.x-.5)/(fx*.5),(q.y-(by-fx*.5*cell.x/cell.y))/(fx*.5*cell.x/cell.y));
      if(e.y>0.) w*=1.-smoothstep(1.-fw.x*3.,1.+fw.x*3.,length(e))*(1.-far);
    }
    float vy=clamp((q.y-ay)/(by-ay),0.,1.);
    vec3 g=c2*mix(.86+.3*r,1.,far);
    g*=mix(1.12-.34*vy,.95,far);
    float blind=step(.62,r2)*step(1.-(.25+.45*r),vy);
    g=mix(g,mix(c2,vec3(.93,.91,.86),.62),blind*(1.-far));
    float mull=line1((q.x-.5)*1.,.075,fw.x)*(1.-smoothstep(.02,.09,fw.x));
    g=mix(g,c*.92,mull*step(.42,fx)*.85);
    float on=mix(step(r2*.999+.001,vCol2.a*uNight),vCol2.a*uNight,far);
    vec3 warm=mix(vec3(1.,.72,.36),vec3(1.,.9,.68),r);
    alb=mix(c,g,w);
    float sill=ptrain(p.x,ax-.05,bx+.05,fw.x)*ptrain(p.y,ay-.075,ay,fw.y);
    float head=ptrain(p.x,ax-.03,bx+.03,fw.x)*ptrain(p.y,by,by+.05,fw.y);
    alb=mix(alb,min(c*1.2+.03,vec3(1.)),sill*(1.-far)*.9);
    alb=mix(alb,c*.78,head*(1.-far)*.7);
    if(pat==17){
      float slab=ptrain(p.y,0.,.1,fw.y);
      float rail=ptrain(p.y,.1,.36,fw.y)*ptrain(p.x,.08,.92,fw.x);
      alb=mix(alb,min(c*1.12+.04,vec3(1.)),slab);
      alb=mix(alb,mix(c2,vec3(.8,.88,.9),.45),rail*.75);
    }
    emi=warm*w*on*(1.05-.35*vy)*1.15; glass=w;
  } else if(pat==2){ // ribbon windows
    float ay=.5-fy*.5,by=.5+fy*.5;
    float r=hash2(vec2(id.x,id.y)+seed*7.7);
    float w=ptrain(p.y,ay,by,fw.y);
    float vy=clamp((q.y-ay)/(by-ay),0.,1.);
    vec3 g=c2*mix(.9+.2*r,1.,far)*(1.08-.22*vy*(1.-far));
    float mull=line1(p.x,.1,fw.x)*(1.-smoothstep(.2,.6,fw.x));
    g=mix(g,c*.8,mull*.8);
    alb=mix(c,g,w);
    alb=mix(alb,c*.82,ptrain(p.y,by,by+.06,fw.y)*(1.-far)*.7);
    float on=mix(step(r*.999+.001,vCol2.a*uNight),vCol2.a*uNight,far);
    emi=mix(vec3(1.,.86,.6),vec3(.86,.94,1.),step(.7,r))*w*on*(1.-mull)*.95; glass=w;
  } else if(pat==3){ // glass curtain wall
    float r=hash2(id+seed*5.1);
    float lx=line1(p.x,fx*.5,fw.x), ly=line1(p.y,fy*.5,fw.y);
    float ln=1.-(1.-lx)*(1.-ly);
    vec3 g=c*mix(.93+.14*r,1.,far);
    float band=vUv.x*.55+vUv.y*.35+seed*7.;
    float refl=smoothstep(.35,.5,fract(band*.021))*(1.-smoothstep(.62,.8,fract(band*.021)));
    g=mix(g,g*1.0+uSky*.16,refl*.6);
    g*=.9+.22*smoothstep(0.,150.,vW.y);
    alb=mix(g,c2,ln*mix(1.,.55,far));
    float on=mix(step(r*.999+.001,vCol2.a*uNight),vCol2.a*uNight,far);
    emi=mix(vec3(1.,.84,.56),vec3(.8,.9,1.),step(.6,hash2(id.yx+seed)))*(1.-ln)*on*.92; glass=1.-ln;
  } else if(pat==4){ // vertical piers with spandrels
    float ax=.5-fx*.5,bx=.5+fx*.5;
    float r=hash2(id+seed*9.2);
    float w=ptrain(p.x,ax,bx,fw.x);
    float sp=ptrain(p.y,0.,1.-fy,fw.y);
    vec3 g=c2*mix(.86+.28*r,1.,far);
    alb=mix(c,mix(g,mix(c,c2,.45)*.86,sp),w);
    float on=mix(step(r*.999+.001,vCol2.a*uNight),vCol2.a*uNight,far);
    emi=mix(vec3(1.,.78,.44),vec3(1.,.92,.72),r)*w*(1.-sp)*on; glass=w*(1.-sp);
  } else if(pat==6){ // street-level shops
    float r=hash1(id.x*3.17+seed*1.91);
    float r2=hash1(id.x*7.31+seed*4.7+2.);
    vec3 aw=r<.17?vec3(.72,.25,.2):r<.34?vec3(.2,.45,.4):r<.5?vec3(.86,.66,.3):r<.66?vec3(.24,.34,.52):r<.8?vec3(.5,.52,.5):vec3(.36,.22,.26);
    aw=mix(aw,c,.12);
    float side=ptrain(p.x,.05,.95,fw.x);
    float gl=side*ptrain(p.y,.1,.62,fw.y);
    float sign=side*ptrain(p.y,.64,.86,fw.y);
    float mull=line1(p.x*3.,.12,fw.x*3.)*(1.-smoothstep(.1,.35,fw.x));
    float door=ptrain(p.x+r2*.5,.36,.62,fw.x)*ptrain(p.y,0.,.56,fw.y);
    vec3 g=c2*(.9+.3*q.y);
    vec3 inside=mix(g,vec3(.95,.8,.55),.22*(1.-far));
    alb=mix(c,inside,gl); alb=mix(alb,c*.7,gl*mull*.8);
    alb=mix(alb,mix(g*.75,aw*.6,.4),door*(1.-far));
    alb=mix(alb,aw,sign);
    float txt=ptrain(p.x*9.+r*9.,.2,.78,fw.x*9.)*ptrain(p.x,.22,.78,fw.x)*ptrain(p.y,.7,.8,fw.y)*step(.1,hash1(floor(p.x*9.)+seed));
    alb=mix(alb,mix(aw,vec3(1.),.8),txt*(1.-smoothstep(.05,.2,fw.x)));
    emi=(vec3(1.,.8,.5)*gl*(1.-mull*.7)*(.85+.2*r)+aw*sign*.5)*uNight*step(.18,r2); glass=gl;
  } else if(pat==7){ // brick
    float row=floor(p.y);
    vec2 bp=vec2(p.x+.5*mod(row,2.),p.y);
    vec2 bf=vec2(fw.x,fw.y);
    float m=max(line1(bp.x,.09*cell.y/cell.x*2.,bf.x),line1(bp.y,.16,bf.y));
    float r=hash2(vec2(floor(bp.x),row)+seed);
    vec3 b=mix(c*(.86+.28*r),mix(c,c2,.35),step(.86,r)*.6);
    alb=mix(b,c2,m*mix(.85,.32,smoothstep(.25,.8,max(bf.x,bf.y))));
  } else if(pat==8){ // planks
    float row=floor(p.y);
    float off=hash1(row*1.7+seed)*3.;
    float r=hash2(vec2(floor(p.x+off),row)+seed);
    float gap=max(line1(p.y,.05,fw.y),line1(p.x+off,.012,fw.x));
    float grain=vnoise(vec2(p.x*2.+r*30.,p.y*14.))*.09*(1.-smoothstep(.02,.2,fw.y));
    alb=mix(c,c2,r*.75)*(1.-grain);
    alb=mix(alb,alb*.72,gap*(1.-smoothstep(.3,.9,fw.y)));
  } else if(pat==9){ // tiles, checker when c2 differs
    float chk=mod(id.x+id.y,2.);
    float ln=max(line1(p.x,.04,fw.x),line1(p.y,.04,fw.y));
    vec3 a=mix(c,c2,chk*fx*2.);
    a=mix(a,mix(c,c2,.5*fx*2.),far);
    alb=mix(a*(.97+.06*hash2(id+seed)),a*.84,ln*(1.-far)*.8);
  } else if(pat==10){ // road: uv.x along, uv.y across; cell.x dash period, cell.y road width; fx style
    float w=cell.y, y=vUv.y;
    float fy1=length(vec2(dFdx(y),dFdy(y)));
    float n=vnoise(vW.xz*.35)*.04+vnoise(vW.xz*2.1)*.025*(1.-smoothstep(.2,1.,fy1));
    alb=c*(1.-.02+n);
    #define BAR(y0,t) (clamp((t*.5+fy1*.5-abs(y-(y0)))/fy1,0.,1.)*min(1.,t/fy1))
    float dash=ptrain(p.x,.1,.52,fw.x);
    float marks;
    if(fx>.75){ // avenue: solid yellow centre pair, white lane dashes
      float yl=BAR(w*.5-.22,.2)+BAR(w*.5+.22,.2);
      alb=mix(alb,vec3(.93,.76,.3),min(1.,yl)*.9);
      marks=(BAR(w*.27,.2)+BAR(w*.73,.2))*dash;
    } else {
      marks=BAR(w*.5,.22)*dash;
    }
    alb=mix(alb,c2,min(1.,marks)*.92);
    alb*=1.-.05*(BAR(w*.18,1.)+BAR(w*.36,1.)+BAR(w*.64,1.)+BAR(w*.82,1.));
    if(uWet>0.) alb*=1.-.3*uWet;
  } else if(pat==11){ // zebra crossing
    float m=ptrain(p.x,.22,.78,fw.x);
    alb=mix(c,c2,m*.9);
    if(uWet>0.) alb*=1.-.22*uWet;
  } else if(pat==12){ // grass, coloured by season
    float n=vnoise(vW.xz*.09+seed)*.6+vnoise(vW.xz*.31)*.4;
    float t=smoothstep(.46,.54,n);
    vec3 g=mix(uGrassA,uGrassB,t);
    float mow=mix(.0,.05,step(.5,fract((vW.x+vW.z)*.055)))*step(.5,fx);
    alb=mix(g,c,vCol2.a)*(1.+mow);
  } else if(pat==13){ // water
    vec2 s=vec2((vW.x-vW.z),(vW.x+vW.z));
    float fz=length(vec2(dFdx(s.y),dFdy(s.y)));
    float near=1.-smoothstep(1.2,4.5,fz);
    float a=vnoise(vec2(s.x*.03+uTime*.22,s.y*.11+uTime*.1));
    float b2=vnoise(vec2(s.x*.046-uTime*.16,s.y*.17-uTime*.09)+31.);
    float hi=smoothstep(.6,.66,a*.55+b2*.55)*near;
    float lo=smoothstep(.6,.66,vnoise(vec2(s.x*.034+uTime*.1+80.,s.y*.12)))*near;
    float big=vnoise(s*.0045+uTime*.01);
    alb=mix(uWaterA,uWaterB,big*.3+.04);
    alb=mix(alb,uWaterB,hi*.2);
    alb=mix(alb,uWaterA*.94,lo*.3);
    alb=mix(alb,uWaterB*1.05,fx);
    float gl=smoothstep(.9,.95,vnoise(vec2(s.x*.12+uTime*.5,s.y*.5-uTime*.2)))*(1.-smoothstep(.4,1.4,fz));
    emi=vec3(1.)*gl*.16*(1.-uNight);
  } else if(pat==14){ // pavement
    float ln=max(line1(p.x,.035,fw.x),line1(p.y,.035,fw.y));
    alb=c*(.985+.03*hash2(id+seed)*(1.-far));
    alb=mix(alb,c*.9,ln*(1.-far));
  } else if(pat==15){ // roof membrane
    float n=vnoise(vW.xz*.8+seed)*.05+vnoise(vW.xz*3.)*.04*(1.-far);
    float ln=line1(p.x,.03,fw.x);
    alb=c*(.97+n); alb=mix(alb,c*.93,ln*(1.-far));
  } else if(pat==16){ // awning stripes
    alb=mix(c,c2,ptrain(p.x,0.,.5,fw.x));
  } else if(pat==18){ // animated advertising screen
    float t=uTime*.35+seed*1.7; float k=floor(t), f=smoothstep(0.,.12,fract(t));
    vec2 u=vUv/max(cell,vec2(.1));
    float h=hash1(k+seed*3.), h0=hash1(k-1.+seed*3.);
    #define PAL(h) (.5+.5*cos(6.2831*(h+vec3(.0,.33,.67))))
    vec3 a=PAL(h), b=PAL(h0);
    float wipe=step(u.y,f*1.02);
    vec3 base=mix(b,a,wipe);
    float ring=smoothstep(.02,.0,abs(length((u-vec2(.5,.52))*vec2(1.,cell.y/cell.x))-.26-.05*sin(uTime*2.+seed))-.05);
    float bars=step(.5,fract(u.x*4.+u.y*2.+uTime*.3+h));
    vec3 pic=mix(base,mix(vec3(1.),base,.15),h>.5?ring:bars*.55*step(.3,u.y));
    pic=mix(pic,vec3(1.),step(.08,u.x)*step(u.x,.92)*step(.08,u.y)*step(u.y,.2)*step(.35,fract(u.x*11.+h*5.)));
    alb=pic*.75; emi=pic*(.35+.65*uNight);
  } else if(pat==19){ // construction hoarding
    float d=fract((vUv.x+vUv.y)/cell.x);
    float ww=length(vec2(dFdx(vUv.x+vUv.y),dFdy(vUv.x+vUv.y)))/cell.x;
    alb=mix(c,c2,ptrain((vUv.x+vUv.y)/cell.x,0.,.5,ww));
  } else if(pat==20){ // corrugated metal
    float s=ptrain(p.x,.0,.5,fw.x);
    alb=c*mix(.9,1.06,s);
  } else if(pat==21){ // stone blocks
    float row=floor(p.y);
    vec2 bp=vec2(p.x+.5*mod(row,2.),p.y);
    float m=max(line1(bp.x,.05,fw.x),line1(bp.y,.07,fw.y));
    alb=c*(.96+.08*hash2(vec2(floor(bp.x),row)+seed)*(1.-far));
    alb=mix(alb,c*.8,m*(1.-far)*.7);
  } else if(pat==22){ // computer screen
    float row=ptrain(p.y,.2,.75,fw.y)*step(q.x,.25+.7*hash1(id.y+seed));
    alb=mix(c,c2,row*step(.12,hash1(id.y*3.+seed))); emi=alb*.55;
  } else if(pat==23){ // herringbone
    vec2 r=vec2(p.x+p.y,p.x-p.y)*.5; vec2 k=floor(r);
    float z=mod(k.x+k.y,2.);
    vec2 t=z<.5?vec2(p.x*1.,p.y*3.):vec2(p.y*1.,p.x*3.);
    float r1=hash2(floor(t)+z*17.);
    alb=mix(c,c2,mix(r1,.5,far)); 
  } else if(pat==24){ // terrazzo
    float a=vnoise(vUv*9.),b=vnoise(vUv*9.+40.),d=vnoise(vUv*14.+80.);
    float k=1.-smoothstep(.02,.09,length(vec2(dFdx(vUv.x),dFdy(vUv.x))));
    alb=mix(c,c2,step(.74,a)*k); alb=mix(alb,c*.8,step(.77,b)*k); alb=mix(alb,vec3(.93),step(.8,d)*k);
    float ln=max(line1(p.x,.015,fw.x),line1(p.y,.015,fw.y)); alb=mix(alb,c*.86,ln*(1.-far));
  } else if(pat==25){ // wallpaper: thin repeating motif
    float s=ptrain(p.x,.46,.54,fw.x);
    float d=1.-smoothstep(.12,.16,length((q-vec2(.0,.5)-vec2(step(.5,q.x),0.))*vec2(cell.x/cell.y,1.)));
    alb=mix(c,c2,clamp(s*.6+d*fx*(1.-far),0.,1.));
  } else if(pat==26){ // roof fan
    float r=length(vUv)/cell.x; float a=atan(vUv.y,vUv.x);
    float bl=step(.5,fract(a*.6366+uTime*1.6));
    alb=mix(c2*(.8+.35*bl),c,smoothstep(.78,.84,r)); alb=mix(alb,c,1.-smoothstep(.16,.22,r));
  } else if(pat==27){ // runway
    float w=cell.y,y=vUv.y; float fy1=length(vec2(dFdx(y),dFdy(y)));
    alb=c*(.98+.05*vnoise(vW.xz*vec2(.06,.5)));
    float ctr=clamp((.55+fy1*.5-abs(y-w*.5))/fy1,0.,1.)*ptrain(p.x,.15,.7,fw.x);
    float ed=clamp((.35+fy1*.5-abs(abs(y-w*.5)-w*.5+1.6))/fy1,0.,1.);
    alb=mix(alb,c2,max(ctr,ed)*.9);
  } else if(pat==28){ // company logo from the sprite atlas, white shape tinted with c2
    vec4 r=uRects[int(seed)]; vec2 u=clamp(p,0.,1.);
    float a=texture(uTex,mix(r.xy,r.zw,vec2(u.x,1.-u.y))).a;
    alb=mix(c,c2,a); emi=alb*(.28+.3*a)*uNight;
  }

  if(uIndoor<.5){
    if(N.y>.55&&pat!=13&&pat!=18){
      float k=pat==10||pat==11||pat==27?.22:.94;
      float n=vnoise(vW.xz*.22+7.)*.5+.62;
      alb=mix(alb,vec3(.95,.97,1.),clamp(uSnow*k*n*1.25,0.,1.));
    } else if(abs(N.y)<.3&&uSnow>0.&&vW.y<1.2&&pat!=13){
      alb=mix(alb,vec3(.95,.97,1.),uSnow*.5*(1.-smoothstep(.2,1.1,vW.y)));
    }
  }
  vec3 L=lightAt(N,vS,vW);
  if(uIndoor<.5&&abs(N.y)<.5) L*=mix(.8,1.,smoothstep(0.,16.,vW.y));
  vec3 col=alb*L;
  col+=glass*uSky*.055*(1.-uNight);
  col=mix(col,alb*1.05,vCol.a);
  col+=emi+vCol.rgb*vCol.a*uNight*.25;
  col=mix(col,uBrand,vB.y*(.55+.15*sin(uTime*5.)));
  o=vec4(col,uAlpha);
}`;

export const SHADOW_VS =
  COMMON +
  /* glsl */ `
layout(location=0) in vec3 aPos;
layout(location=7) in vec2 aBld;
uniform mat4 uSVP;
uniform sampler2D uBld;
void main(){
  int id=int(aBld.x+.5);
  vec4 b=texelFetch(uBld,ivec2(id&63,id>>6),0);
  vec3 p=aPos; p.y=p.y>.4?.4+(p.y-.4)*b.x:p.y;
  gl_Position=uSVP*vec4(p,1.);
}`;
export const SHADOW_FS = `${COMMON}void main(){}`;

/** Instanced models: cars (rigid), trees (sway, seasonal colour), people (procedural skeleton). */
const INST_COMMON = /* glsl */ `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNrm;
layout(location=3) in vec4 aCol;
layout(location=7) in vec4 aSlot; // slot, bone, group, mask
layout(location=8) in vec4 iPos;   // xyz, yaw
layout(location=9) in vec4 iAnim;  // phase, amplitude, pose, scale
layout(location=10) in vec4 iC0;
layout(location=11) in vec4 iC1;
layout(location=12) in vec4 iC2;
layout(location=13) in vec4 iC3;
layout(location=14) in vec4 iC4;
layout(location=15) in vec4 iVar;  // hair, outfit, item, flags
uniform int uKind;
uniform float uTime;

vec3 rx(vec3 p,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z)+o; }
vec3 rz(vec3 p,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z)+o; }

void pose(inout vec3 p, inout vec3 n){
  int bone=int(aSlot.y+.5);
  if(aSlot.z>.5){
    float v=aSlot.z<1.5?iVar.x:aSlot.z<2.5?iVar.y:iVar.z;
    if((int(aSlot.w+.5)&(1<<int(v+.5)))==0){ p=vec3(0.); return; }
  }
  if(uKind==1){
    float ph=iAnim.x, am=iAnim.y; int ps=int(iAnim.z+.5);
    float sw=sin(ph)*am, bob=abs(cos(ph))*am*.05;
    vec3 z=vec3(0.);
    float thL=sw*.55, thR=-sw*.55, knL=max(0.,-sin(ph+.9))*am*.9, knR=max(0.,sin(ph+.9))*am*.9;
    float arL=-sw*.5, arR=sw*.5, elL=-.18-am*.25, elR=-.18-am*.25, lean=0., drop=0., hd=0.;
    if(ps==1||ps==3){ thL=-1.5; thR=-1.5; knL=1.5; knR=1.5; drop=-.42; arL=-.35; arR=-.35; elL=-.9; elR=-.9; hd=sin(ph*.35)*.08; }
    if(ps==3){ arL=-.75+sin(ph*3.)*.04; arR=-.75+cos(ph*3.3)*.04; elL=-.85; elR=-.85; }
    if(ps==2){ arL=-.7+sin(ph*1.3)*.22; arR=-.8+cos(ph*1.7)*.24; elL=-.75; elR=-.7; hd=.12; }
    if(ps==4){ arL=-2.7+sin(ph*2.)*.25; arR=-2.7+cos(ph*2.)*.25; elL=-.2; elR=-.2; bob=abs(sin(ph))*.12; }
    if(ps==6){ arR=-1.0+sin(ph*.5)*.12; elR=-1.35; }
    if(ps==7){ arR=-.5; elR=-1.9+sin(ph*.4)*.05; hd=.14; }
    float s=bone==2||bone==4||bone==6||bone==8?1.:-1.;
    vec3 hip=vec3(.095*s,.9,0.), knee=vec3(.095*s,.49,0.), sho=vec3(.215*s,1.4,0.), elb=vec3(.235*s,1.12,0.);
    if(bone==4||bone==5){ float k=bone==4?knL:knR; p=rx(p,knee,k); n=rx(n,z,k); }
    if(bone>=2&&bone<=5){ float a=(bone==2||bone==4)?thL:thR; p=rx(p,hip,a); n=rx(n,z,a); }
    if(bone==8||bone==9){ float k=bone==8?elL:elR; p=rx(p,elb,k); n=rx(n,z,k); }
    if(bone>=6&&bone<=9){ float a=(bone==6||bone==8)?arL:arR; p=rx(p,sho,a); n=rx(n,z,a); }
    if(bone==1) { p=rx(p,vec3(0.,1.5,0.),hd); n=rx(n,z,hd); }
    p.y+=drop+bob;
    if(ps==5){ p=vec3(p.x,p.z+.16,-p.y+.9); n=vec3(n.x,n.z,-n.y); }
  } else if(uKind==2){
    float h=max(0.,p.y-1.2);
    float a=sin(uTime*1.3+iPos.x*.21+iPos.z*.17)*.012+sin(uTime*2.9+iPos.x)*.004;
    p.x+=h*a*2.; p.z+=h*a;
  }
}
vec3 place(vec3 p){
  float c=cos(iPos.w),s=sin(iPos.w);
  p*=iAnim.w; if(uKind==2) p.y*=1.; 
  return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)+iPos.xyz;
}
`;

export const INST_VS =
  COMMON +
  INST_COMMON +
  /* glsl */ `
uniform mat4 uVP; uniform mat4 uSVP; uniform float uBias;
uniform vec3 uLeafA; uniform vec3 uLeafB;
out vec3 vN; out vec3 vC; out vec3 vS; out vec3 vW; out vec2 vE;
void main(){
  vec3 p=aPos,n=aNrm.xyz; pose(p,n);
  vec3 w=place(p);
  float c=cos(iPos.w),s=sin(iPos.w);
  vN=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
  int sl=int(aSlot.x+.5);
  vec3 col=aCol.rgb;
  if(sl==1) col=iC0.rgb*aCol.rgb; else if(sl==2) col=iC1.rgb*aCol.rgb; else if(sl==3) col=iC2.rgb*aCol.rgb;
  else if(sl==4) col=iC3.rgb*aCol.rgb; else if(sl==5) col=iC4.rgb*aCol.rgb;
  else if(sl==6) col=mix(uLeafA,uLeafB,iC0.r)*aCol.rgb*(.88+.24*iC0.g);
  vC=col; vW=w; vE=vec2(aCol.a,iVar.w);
  vec4 sp=uSVP*vec4(w+vN*uBias,1.); vS=sp.xyz*.5+.5;
  gl_Position=uVP*vec4(w,1.);
}`;

export const INST_FS =
  COMMON +
  LIGHT +
  /* glsl */ `
in vec3 vN; in vec3 vC; in vec3 vS; in vec3 vW; in vec2 vE;
uniform int uKind2; uniform float uIndoor;
out vec4 o;
void main(){
  vec3 N=normalize(vN); vec3 c=vC;
  if(uKind2==2&&N.y>.15) c=mix(c,vec3(.95,.97,1.),uSnow*smoothstep(.15,.6,N.y)*.9);
  if(uKind2==0&&N.y>.7) c=mix(c,vec3(.95,.97,1.),uSnow*.55*(1.-uIndoor));
  vec3 L=lightAt(N,vS,vW);
  vec3 col=c*L;
  float e=vE.x; // emissive parts: lamps
  col=mix(col,c*1.1,e*max(uNight,.35));
  col+=c*e*uNight*.8;
  o=vec4(col,1.);
}`;

export const INST_SHADOW_VS =
  COMMON +
  INST_COMMON +
  /* glsl */ `
uniform mat4 uSVP;
void main(){ vec3 p=aPos,n=aNrm.xyz; pose(p,n); gl_Position=uSVP*vec4(place(p),1.); }`;

/** Screen-space sprites: pins, badges, numbers. Positions are given in CSS pixels. */
export const SPRITE_VS =
  COMMON +
  /* glsl */ `
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 iRect; // x,y,w,h in css px
layout(location=2) in vec4 iUv;
layout(location=3) in vec4 iCol;
layout(location=4) in vec2 iRot;
uniform vec2 uView;
out vec2 vUv; out vec4 vC;
void main(){
  vec2 c=iRect.xy+iRect.zw*.5, d=(aQ-.5)*iRect.zw;
  d=vec2(d.x*iRot.y-d.y*iRot.x,d.x*iRot.x+d.y*iRot.y);
  vec2 p=c+d;
  vUv=mix(iUv.xy,iUv.zw,aQ); vC=iCol;
  gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);
}`;
export const SPRITE_FS =
  COMMON +
  /* glsl */ `
in vec2 vUv; in vec4 vC; uniform sampler2D uTex; out vec4 o;
void main(){ vec4 t=texture(uTex,vUv); o=vec4(t.rgb*vC.rgb,t.a)*vC.a; }`;

/** Soft round world-space particles: smoke, snow, rain streaks, glows. */
export const PART_VS =
  COMMON +
  /* glsl */ `
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 iP; // xyz, size
layout(location=2) in vec4 iC;
layout(location=3) in vec2 iS; // stretch, kind
uniform mat4 uVP; uniform vec2 uPx; // clip units per world unit on screen x,y
out vec2 vQ; out vec4 vC; out float vK;
void main(){
  vec4 c=uVP*vec4(iP.xyz,1.); vec2 d=aQ-.5;
  c.x+=d.x*iP.w*uPx.x; c.y+=d.y*iP.w*uPx.y*iS.x;
  vQ=d*2.; vC=iC; vK=iS.y; gl_Position=c;
}`;
export const PART_FS =
  COMMON +
  /* glsl */ `
in vec2 vQ; in vec4 vC; in float vK; out vec4 o;
void main(){
  float r=length(vQ), a;
  if(vK<.5||vK>2.5) a=1.-smoothstep(.0,1.,r); else if(vK<1.5) a=1.-smoothstep(.8,1.,r); else a=(1.-smoothstep(.4,1.,abs(vQ.x)))*(1.-smoothstep(.6,1.,abs(vQ.y)));
  o=vec4(vC.rgb,1.)*vC.a*a; if(vK>2.5) o.a=0.;
}`;

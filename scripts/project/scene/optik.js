// Cam kabın optiği (kaynak paketteki optik.js; oyunun modül düzenine taşındı).
// Kap hacmi WebGL 2 ile analitik olarak çizilir: her pikselde ışın cam, su ve hava sınırlarında Snell yasasına ve
// Fresnel katsayılarına göre en çok dokuz kez kırılır ya da yansır. Termometre de aynı ışın hesabının içindedir.
// Pakete göre değişenler (hepsi tekdüzen değişkenlerle):
//   offX    düzeneğin sıra üzerindeki yatay yeri (pakette kapalı kapta 0,26; burada her durumda aynı)
//   sealed  kapak kabın ağzında mı (0 / 1)       tilt  termometre kabın kenarına yaslı mı (0: dik, 1: yaslı)
//   level   sıvı yüzeyinin yüksekliği; kabın tabanına inince kapta sıvı kalmaz
//   bgLo, bgHi, amb, deskGain, envGain: sahnenin görünümü (açık mavi stüdyo ya da koyu stüdyo)
export function vesselOptics(T,assets){
 const uniforms={studioHDR:{value:assets.hdr},oak:{value:assets.color},hasWood:{value:assets.color?1:0},
   sealed:{value:1},tilt:{value:0},offX:{value:.26},level:{value:.874},columnTop:{value:1.65},
   bgLo:{value:new T.Color(.048,.159,.277)},bgHi:{value:new T.Color(.324,.517,.719)},
   amb:{value:1},deskGain:{value:1},envGain:{value:1}};
 const vertexShader=`
 varying vec3 pos,norm;
 uniform float offX;
 void main(){
   pos=(modelMatrix*vec4(position,1.)).xyz-vec3(offX,0.,0.);
   norm=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
 const common=`
// Directions and all distances are in vessel local space, Y up.
// Radiance in linear RGB. The renderer applies the final tone and sRGB transform.
uniform sampler2D studioHDR;
uniform sampler2D oak;
uniform float hasWood,level,sealed,tilt,offX,columnTop,amb,deskGain,envGain;
uniform vec3 bgLo,bgHi;
varying vec3 pos, norm;
const float EPS=.00018, INF=500.;
const float TOP=2.222,BOTTOM=.104,RI=.966,NG=1.474,NW=1.333;
const vec3 up=vec3(0.,1.,0.);
float sat(float v){return clamp(v,0.,1.);}
float gaussian(float x,float width){float q=x/width;return exp(-q*q);}
vec3 localEye(){return cameraPosition-vec3(offX,0.,0.);}
vec3 panel(vec3 v){
  vec2 uv=vec2(.5+atan(v.z,v.x)*.1591549431,.5+asin(clamp(v.y,-1.,1.))*.318309886);
  vec3 light=textureLod(studioHDR,uv,0.).rgb;
  return light/(1.+.042*light);
}
vec3 env(vec3 p,vec3 dir){
  vec3 c=panel(dir)*.49*envGain;
  // Two strip lights in the same fixed studio as the desk, behind black flags.
  float horizon=1.-smoothstep(.35,.66,abs(dir.y-.08));
  float a=dot(dir.xz,vec2(-.236,.972)),b=dot(dir.xz,vec2(-.286,-.958));
  float strip=(1.-smoothstep(.061,.122,abs(a-.053*p.y)))*step(dir.x,0.);
  float rim=(1.-smoothstep(.050,.067,abs(b+.039*p.y)))*step(0.,dir.x);
  c+=(vec3(4.4,5.3,6.1)*strip+vec3(9.2,9.,8.4)*rim)*horizon*
       (.24+.605*smoothstep(.0,1.88,p.y));
  float edge=abs(dot(dir.xz,vec2(.858,-.514))-.045*p.y);
  c+=vec3(3.4,4.1,4.6)*gaussian(edge,.073)*horizon*step(dir.x,0.);
  c+=vec3(1.55,1.8,2.5)*gaussian(a,.39)*horizon*step(dir.x,0.);
  c+=vec3(.54,.79,1.2)*gaussian(b,.13)*horizon;
  vec2 aim=dir.xz-vec2(-.492,.838);
  float boxX=1.-smoothstep(.084,.152,abs(aim.x-.024*(p.y-1.)));
  float boxY=1.-smoothstep(.15,.19,abs(dir.y+.28-.145*(p.y-1.)));
  c+=vec3(1.71,2.36,2.53)*boxX*boxY*step(-.28,aim.y);
  float card=1.-smoothstep(.044,.066,abs(dir.z+.502+p.y*.042));
  c+=vec3(6.17,7.11,8.39)*card*step(.01,dir.x)*(1.-smoothstep(.18,.31,abs(dir.y+.23)));
  c+=vec3(1.7,2.1,2.2)*gaussian(dir.x+.96,.048)*gaussian(dir.y+.20,.164);
  if(dir.y<-.001){
    vec2 q=p.xz-dir.xz*p.y/dir.y;
    float f=1.-smoothstep(1.9,2.55,max(abs(q.y),abs(q.x)*.63));
    c=mix(c,vec3(.525,.359,.203)*deskGain,f*.8);
  }
  return c;
}
float fres(float n1,float n2,float cosi,float cost){
  float p=(n1*cosi-n2*cost)/(n1*cosi+n2*cost+.00001);
  float s=(n2*cosi-n1*cost)/(n2*cosi+n1*cost+.00001);
  return .5*(p*p+s*s);
}
vec3 deskAt(vec2 q){
  vec2 uv=vec2(.5+q.x/7.18,.5-q.y/4.26);
  vec3 color=hasWood>.5?textureLod(oak,clamp(uv,vec2(.0),vec2(.999)),2.7).rgb:vec3(.60,.38,.20);
  vec2 v=q-vec2(offX,0.);
  float r=length(v);
  float lid=sealed*(1.-smoothstep(.62,1.6,length(v-vec2(1.15,-.56))));
  float shade=(1.-.29*lid)*(1.-.54*gaussian(r-.956,.088)-.16*gaussian(r,.72));
  color*=vec3(.967,.859,.484)*shade;
  float caustic=gaussian(r-.823-.082*sin(atan(v.y,v.x)*3.),.072);
  color+=vec3(.047,.086,.104)*caustic*(.38+.62*sat(-v.y*2.+v.x));
  return color*deskGain;
}
vec3 outside(vec3 p,vec3 d){
  // The visible environment stays blue. Only specular rays see the HDRI.
  vec3 bg=mix(bgLo,bgHi,sat(.54-d.y*.566-.643*p.x));
  if(d.y<-.0001){
    vec2 q=p.xz+vec2(offX,0.)-d.xz*(p.y/d.y);
    float dist=max(abs(q.x)/3.59,abs(q.y)/2.13);
    bg*=.86+.14*smoothstep(1.,2.,dist);
    if(dist<1.03)bg=mix(deskAt(q),bg,smoothstep(.97,1.024,dist));
  }
  return bg;
}
`;
 const shell=`
// Intersection of a ray with a vertical circular cylinder, plus the bulb ellipsoid.
float tubeHit(vec2 p,vec2 d,float r){
 float a=dot(d,d),b=dot(p,d),c=dot(p,p)-r*r;
 float disc=b*b-a*c;
 if(disc<0.||a<.000001)return INF;
 float root=sqrt(disc);
 float nearT=(-b-root)/a;
 float farT=(-b+root)/a;
 return nearT>EPS?nearT:(farT>EPS?farT:INF);
}
bool probe(vec3 ray,vec3 dir,float limit,out vec3 result){
 float a=tilt*.479;
 mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
 vec3 o=ray-vec3(-.15*tilt,.211,0.),d=dir;
 o.xy=rot*o.xy;d.xy=rot*d.xy;
 float t=tubeHit(o.xz,d.xz,.055);
 vec3 q=o+d*t;
 if(q.y<.052||q.y>3.034)t=INF;
 vec3 O=o*vec3(1.,.72,1.),D=d*vec3(1.,.72,1.);
 float b=dot(O,D),k=dot(D,D),det=b*b-k*(dot(O,O)-.073*.073);
 float t2=det<0.?INF:(-b-sqrt(max(0.,det)))/k;
 if(t2<EPS)t2=INF;
 if(min(t,t2)>=limit)return false;
 bool bulb=t2<t;
 q=o+d*min(t,t2);
 vec3 n=bulb?normalize(q*vec3(1.,.52,1.)):normalize(vec3(q.x,0.,q.z));
 float diffuse=.53+.4*dot(n,normalize(vec3(-.72,.31,.64)));
 float f=pow(1.-sat(dot(n,-d)),3.);
 vec3 tint=mix(vec3(.255,.29,.31),vec3(.828,.833,.751),diffuse);
 float cell=(q.y-.19)/.044;
 float ticks=abs(fract(cell+.5)-.5);
 float lng=step(abs(fract(cell*.2+.5)-.5),.044);
 if(q.z>0.&&q.x<mix(-.029,-.013,lng)&&q.y>.18&&q.y<2.95)
  tint=mix(tint,vec3(.008,.018,.025),.93*(1.-smoothstep(.045,.105,ticks)));
 if(bulb||(q.z>.0&&abs(q.x)<.013&&q.y<columnTop)){
  tint=vec3(.468,.001,.002)*(.13+.72*diffuse);
  tint+=vec3(.27,.013,.013)*pow(sat(n.x*.78+n.z*.56),7.);
 }
 n.xy=transpose(rot)*n.xy;
 vec3 ref=reflect(dir,n);
 vec3 high=env(ray+dir*min(t,t2),ref);
 float shine=pow(sat(dot(ref,normalize(vec3(-.49,.53,.67)))),52.);
 result=mix(tint,high,.042+.67*f)+vec3(shine*.88)+vec3(.47,.61,.64)*gaussian(dot(n,vec3(.755,.0,.656))-.984,.017);
 return true;
}

// Secondary hits on the gauge are reprojected using its real geometry in the
// framebuffer. Use the closest point on a tube centreline, including the bend.
uniform sampler2D gaugeFrame;
uniform mat4 viewProj;
uniform vec2 viewport,clipOffset,clipSize;
uniform float useGauge;
float segmentDistance(vec3 p,vec3 d,vec3 a,vec3 b,inout float t){
 vec3 u=b-a,w=p-a;
 float f=dot(d,u),c=dot(u,u);
 float k=sat((dot(u,w)-dot(d,w)*f)/max(.00001,c-f*f));
 vec3 l=a+k*u-p;float s=dot(l,d);
 float dist=length(l-d*s);
 if(s>-.05&&dist<.106)t=max(.0,s);
 return s>-.05?dist:3.;
}
vec3 throughGauge(vec3 p,vec3 d,vec3 bg){
 if(useGauge<.5||p.x>-.26||d.x>-.07)return bg;
 vec3 l=vec3(-1.92,.44,0.),r=vec3(-1.48,.44,0.);
 float t=0.;
 float h=segmentDistance(p,d,l,vec3(-1.92,2.045,0.),t);
 h=min(h,segmentDistance(p,d,r,vec3(-1.48,1.54,0.),t));
 h=min(h,segmentDistance(p,d,vec3(-1.48,1.54,0.),vec3(-1.33,1.682,0.),t));
 h=min(h,segmentDistance(p,d,vec3(-1.33,1.682,0.),vec3(-1.,1.682,0.),t));
 vec3 a=l;
 for(int j=1;j<=6;j++){
   float theta=float(j)*.52359877;
   vec3 b=vec3(-1.70-.22*cos(theta),.44-.22*sin(theta),0.);
   h=min(h,segmentDistance(p,d,a,b,t));
   a=b;
 }
 if(h>.101)return bg;
 vec4 px=viewProj*vec4(p+d*t+vec3(offX,0.,0.),1.);
 vec2 uv=((px.xy/px.w*.5+.5)*viewport-clipOffset)/clipSize;
 if(min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)return bg;
 vec3 f=textureLod(gaugeFrame,uv,0.).rgb;
 return mix(bg,pow(f,vec3(2.2)),1.-smoothstep(.079,.102,h));
}

// Track the nearest positive event of an enclosed, finite cylinder.
// Media 0 = air, 1 = water, 2 = glass, 3 = exit, 4 = opaque stopper.
float ior(int m){return m==1?NW:(m==2?NG:1.);}
float planeHit(float y,float dy,float height){
 if(abs(dy)<.000001)return INF;
 float t=(height-y)/dy;
 return t>EPS?t:INF;
}
vec3 traceVessel(vec3 p,vec3 v){
 vec3 rgb=vec3(0.),atten=vec3(1.);
 bool hole=p.y>TOP-.00005&&length(p.xz)<RI;
 int medium=hole?0:2;
 bool waterSeen=false,fromAbove=false;
 float pathLength=0.;
 if(!hole){
   vec3 face=p.y>TOP-.00005?up:normalize(vec3(p.x,0.,p.z));
   if(p.y<.058){
      vec3 foot=vec3(face.x,-(1.-smoothstep(.001,.058,p.y))*1.52,face.z);
      face=normalize(foot);
   }
   vec3 r=refract(v,face,1./NG);
   float F=fres(1.,NG,sat(-dot(face,v)),sat(-dot(face,r)));
   rgb=F*env(p,reflect(v,face));atten=vec3(1.-F);
   v=r;
 }
 p+=v*.00032;
 for(int k=0;k<9;k++){
    float side=tubeHit(p.xz,v.xz,RI);
    float outsideT=tubeHit(p.xz,v.xz,1.);
    float capT=planeHit(p.y,v.y,TOP);
    float toeT=planeHit(p.y,v.y,.002);
    float baseT=planeHit(p.y,v.y,BOTTOM);
    float surfaceT=planeHit(p.y,v.y,level);
    float t=INF;
    int nextMedium=3;
    vec3 n=up;
    bool radial=false;
    bool interfaceWater=false;
    if(medium==2){
      if(outsideT<t){t=outsideT;radial=true;}
      if(side<t && p.y+side*v.y>BOTTOM && p.y+side*v.y<TOP){
        t=side;nextMedium=p.y+side*v.y>level?0:1;radial=true;
      }
      if(baseT<t&&p.y<BOTTOM&&length(p.xz+v.xz*baseT)<RI){
        t=baseT;nextMedium=level>BOTTOM+.004?1:0;radial=false;
      }
      if(toeT<t){t=toeT;nextMedium=3;radial=false;}
      if(capT<t){t=capT;nextMedium=sealed>.5?4:3;radial=false;}
    }else{
      if(side<t){t=side;nextMedium=2;radial=true;}
      if(baseT<t){t=baseT;nextMedium=2;radial=false;}
      if(capT<t){t=capT;nextMedium=sealed>.5?4:3;radial=false;}
      if(surfaceT<t){
        t=surfaceT;nextMedium=medium==1?0:1;radial=false;interfaceWater=true;
      }
      vec3 toolColor=vec3(0.);
      if(probe(p,v,t,toolColor)){
        return rgb+atten*toolColor;
      }
    }
    if(t>20.)return rgb+atten*outside(p,v);
    p+=v*t;
    if(medium==1){
      pathLength+=t;waterSeen=true;
      atten*=exp(-t*vec3(.092,.017,.006));
    }
    if(medium==2){
      atten*=exp(-t*vec3(.54,.205,.237));
      if(p.y<.106){atten*=vec3(.86,.96,.987);}
    }
    if(nextMedium==4)return rgb+atten*vec3(.022,.029,.039)*amb;
    if(radial){
      n=normalize(vec3(p.x,0.,p.z));
      if(p.y<.136&&abs(length(p.xz)-RI)<.004)n=normalize(n-up*(1.-smoothstep(.104,.136,p.y))*.53);
    }
    if(radial){
      // Small radial manufacturing variations are fixed to the glass, never to the camera.
      float wave=sin(p.y*5.+p.x*16.)*cos(p.z*17.-p.y*4.);
      n=normalize(n+vec3(.0016*wave,.002*wave,.0014*cos(21.*p.x+5.*p.y)));
    }
    if(interfaceWater){
      float edge=smoothstep(.922,RI,length(p.xz));
      n=normalize(up-vec3(p.x,0.,p.z)*(edge*edge*.445));
    }
    if(dot(n,v)>0.)n=-n;
    float n1=ior(medium),n2=ior(nextMedium);
    vec3 r=refract(v,n,n1/n2);
    vec3 bounce=reflect(v,n);
    if(dot(r,r)<.001){
      v=bounce;atten*=vec3(.771,.841,.868);
      rgb+=atten*vec3(.012,.037,.066)*amb;
    }else{
      float F=fres(n1,n2,sat(-dot(n,v)),sat(-dot(n,r)));
      vec3 reflected=env(p,bounce);
      if(interfaceWater){
        if(sealed>.5&&bounce.y>0.&&length(p.xz+bounce.xz*(TOP-p.y)/bounce.y)<1.)
          reflected=vec3(.024,.035,.057)*amb;
        else reflected=mix(reflected,vec3(.27,.565,.88)*amb,.36);
      }
      if(interfaceWater&&medium==0){
        fromAbove=true;
        vec3 sky=vec3(.035,.107,.16)*amb;
        reflected+=sky*.92;
        float gloss=gaussian((p.x+.22*p.z)-.42,.071)+.56*gaussian((p.x+.22*p.z)-.51,.2);
        reflected+=vec3(.114,.149,.21)*gloss*amb;
        reflected+=vec3(.13,.23,.38)*amb*smoothstep(.805,.97,length(p.xz));
      }
      if(nextMedium==3&&p.y<.004)reflected*=.34;
      if(radial&&medium==1)reflected*=.68;
      if(radial&&medium==2&&nextMedium==3&&waterSeen&&p.y<.18)reflected*=.36;
      rgb+=atten*F*reflected;
      atten*=1.-F;
      v=r;
      if(nextMedium==3){
        vec3 transmitted=throughGauge(p,v,outside(p,v));
        if(waterSeen){
          float sky=mix(.08,.165,smoothstep(.18,1.9,pathLength));
          transmitted=mix(transmitted,vec3(.175,.428,.569)*amb,sky);
          if(!fromAbove)transmitted+=vec3(.026,.052,.095)*amb*smoothstep(.04,.75,pos.y);
        }
        if(p.y<.011)transmitted*=vec3(.826,1.05,1.114);
        if(fromAbove){
           transmitted*=vec3(.582,.788,.98);
           float ring=gaussian(length(p.xz)-.925,.021);
           float lateral=dot(p.xz,normalize(v.xz+vec2(.0001)));
           transmitted+=vec3(.64,1.11,1.45)*amb*ring*(.215+.53*smoothstep(-.4,.56,lateral));
        }
        if(waterSeen&&p.y>.01&&p.y<level){
          transmitted+=vec3(.067,.117,.167)*amb*gaussian(p.y-.158,.076);
        }
        if(sealed>.5)transmitted*=1.-.29*smoothstep(1.8,2.219,pos.y);
        return rgb+atten*transmitted;
      }
      medium=nextMedium;
    }
    p+=v*.0004;
 }
 return rgb+atten*vec3(.024,.055,.077)*amb;
}
void main(){
 vec3 dir=normalize(pos-localEye());
 vec3 hit=pos;
 if(abs(norm.y)<.5)hit.xz=normalize(hit.xz);
 vec3 color=traceVessel(hit,dir);
 float sidelight=dot(dir,normalize(vec3(hit.x,.0001,hit.z)));
 if(abs(norm.y)<.5){
    float falloff=smoothstep(.08,.83,-sidelight);
    float glint=gaussian(sidelight+.325,.056);
    color*=.455+.545*falloff;
    color*=1.-.44*sealed*smoothstep(1.945,2.216,pos.y);
    color+=vec3(.042,.05,.055)*gaussian(pos.y-2.116,.036);
    color+=vec3(.18,.236,.274)*glint*sat(1.4*pos.y);
    color*=1.-.72*(1.-smoothstep(.0,.145,pos.y));
    color+=vec3(.31,.35,.35)*gaussian(pos.y-.042,.011);
    color+=vec3(.16,.20,.215)*gaussian(pos.y-.092,.014);
    color+=vec3(.062,.104,.164)*amb*gaussian(pos.y-level+.012,.011)*step(BOTTOM+.004,level);
    color*=1.-.44*gaussian(pos.y-level-.008,.011)*step(BOTTOM+.004,level);
    float y=pos.y+.016*sin(pos.z*19.+pos.x*7.);
    float a=dot(normalize(vec3(hit.x,.0001,hit.z)),vec3(.889,0.,.458));
    color+=vec3(.72,.79,.86)*gaussian(y-.19,.0107)*gaussian(a-.81,.126);
    color+=vec3(.15,.176,.206)*gaussian(y-.207,.017)*gaussian(a-.78,.17);
    color*=1.-.24*gaussian(y-.116,.014);
    color+=vec3(.067,.106,.152)*amb*gaussian(y-.294,.175)*smoothstep(.07,.9,-sidelight);
    color*=1.-.22*smoothstep(.89,.983,abs(sidelight))*gaussian(pos.y-.112,.086);
    color+=vec3(.066,.076,.093)*gaussian(a-.14,.041)*smoothstep(.2,1.1,pos.y)*smoothstep(1.86,2.1,2.8-pos.y);

 }

 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
 const tiny=`
void main(){
 vec3 v=normalize(pos-localEye()),n=normalize(norm);
 if(dot(n,v)>0.)n=-n;
 float ct=sat(-dot(n,v));
 vec3 r=refract(v,n,1./NG);
 float f=fres(1.,NG,ct,sat(-dot(n,r)));
 float rim=1.-ct;
 vec3 c=env(pos,reflect(v,n));
 float alpha=clamp(.078+f*1.12+rim*rim*.61,.075,.99);
 vec3 color=mix(vec3(.06,.135,.155)*amb,c,clamp(f/alpha,.05,1.));
 color+=vec3(.38,.48,.55)*gaussian(rim-.542,.064);
 float strip=gaussian(rim-.27,.082)+.73*gaussian(rim-.527,.087);
 float vLight=gaussian(n.x+.698,.15)*.59+gaussian(n.x-.633,.134)*.41;
 float g=sat(strip*vLight*.77+gaussian(n.y-.74,.10)*.83);
 color+=vec3(1.54,1.63,1.68)*g;
 alpha=sat(alpha+g);
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
 const opticalMaterial=(fragment,side=T.FrontSide)=>new T.ShaderMaterial({
   vertexShader,fragmentShader:common+fragment,uniforms,transparent:true,
   side,depthWrite:false,toneMapped:true
 });
 return {uniforms,shell:opticalMaterial(shell),tube:opticalMaterial(tiny),back:opticalMaterial(tiny,T.BackSide)};
}
precision highp float;
varying vec2 uv;
uniform sampler2D grain,paper;
uniform vec3 crop;
uniform float aspect,seconds;

// Smooth, stationary pigment noise sampled at different physical scales.
vec2 n(vec2 p){
  vec2 f=fract(p);
  return texture2D(grain,(floor(p)+f*f*(3.0-2.0*f)+.5)/256.0).rg-.5;
}
vec2 wash(vec2 p){
  mat2 oct=mat2(1.79,1.03,-1.03,1.79);
  vec2 v=n(p)*.60;
  p=oct*p; v+=n(p)*.30;
  p=oct*p; v+=n(p)*.15;
  p=oct*p; v+=n(p)*.075;
  p=oct*p; v+=n(p)*.037;
  return v;
}
// Local rotation decays with radius so neighbouring currents slide past.
vec2 eddy(vec2 p,vec2 c,float a){
  vec2 r=p-c;
  float theta=a*exp(-dot(r,r)*3.8);
  return c+mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*r;
}
float edge(float v,float w){
  return 1.0-smoothstep(.0,w,abs(v));
}
void main(){
  float t=seconds*.54+.3;
  vec2 p=(uv-.5)*vec2(aspect,1.0);
  // Fully open pixels contribute transparent black. Bound the maximum
  // distortion before sampling noise (each wash component is <= .581).
  vec2 plane=uv-.5;
  float release=smoothstep(1.18,2.70,seconds);
  float aperture=release*1.21-.23;
  vec2 radial=plane*vec2(1.10,.92);
  float clearRadius=aperture-.37; // .105 feather + .149 displacement + .110 turbulence
  if(clearRadius>0. && dot(radial,radial)<clearRadius*clearRadius){
    gl_FragColor=vec4(0.);
    return;
  }
  float spread=clamp(aspect*.31,.25,.74);
  p=eddy(p,vec2(-spread,-.14+.12*sin(t)),.52+.36*sin(t*.83));
  p=eddy(p,vec2(spread,.06+.15*cos(t*.72)),-.64+.42*cos(t*.91));
  // Advect two independent pigment layers with slightly different velocities.
  vec2 a=wash(p*vec2(1.75,2.95)-vec2(.67*t,.18*t));
  vec2 q=p+vec2(.26,.33)*a;
  vec2 b=wash(q*vec2(3.1,4.8)+1.35*a-vec2(.98*t,.37*t)+12.5);
  vec2 fine=wash((q+b*.064)*vec2(7.0,12.0)-vec2(1.12*t,.42*t));
  vec2 eddies=(a*.58+b*.30+fine*.12);
  vec2 edgePos=plane+(.124*eddies+.04*fine)*vec2(1.,1.2);
  float radius=length(edgePos*vec2(1.10,.92));
  float turbulence=(.095*a.y+.063*b.x+.031*fine.x)*smoothstep(.0,.17,release);
  float delta=radius+turbulence-aperture;
  if(delta<=-.105){
    gl_FragColor=vec4(0.);
    return;
  }
  vec2 wisps=wash(7.5*(plane*vec2(aspect,1.0))+vec2(-.43*t,.29*t));
  float y=q.y-.21*q.x+.09*sin(4.1*q.x-.81*t)+.105*b.y+.019*fine.y;
  float ridge=y+.11*sin(t+.4)+.047*b.x;
  float rim=y+.16+.07*cos(2.9*q.x-1.28*t)+.065*b.y;
  vec3 deep=vec3(.006,.050,.134);
  vec3 marine=vec3(.010,.280,.565);
  vec3 teal=vec3(.035,.525,.575);
  float pool=smoothstep(-.22,.28,q.x*.42+.38*b.x+.23*sin(t*.6));
  vec3 blue=mix(marine,teal,pool);
  float mass=exp(-ridge*ridge*10.0);
  float water=mass*(.47+.50*b.x+.33*a.y+.18*fine.x);
  water+=.21*edge(ridge,.12)+.23*edge(rim,.075);
  water+=.088*edge(ridge+.046,.021)+.065*edge(rim-.036,.018);
  water-=.115*edge(rim+.014,.024)+.12*edge(ridge-.12,.036);
  vec3 color=mix(deep,blue,clamp(water,.0,1.0));
  float amount=clamp(.16+.60*mass+.13*b.x+.14*edge(rim,.15),.05,.9);
  vec2 st=uv*crop.xy+(1.0-crop.xy)*vec2(crop.z,.5);
  // Carry the footer's two pigment currents through the frame, revealing
  // the portrait through a soft opening where the currents pull apart.
  float draw=smoothstep(.0,.94,seconds);
  float swell=smoothstep(.57,1.34,seconds);
  vec2 samplePos=st;
  samplePos+=eddies*vec2(.105,.124)*sin(seconds*1.36)*crop.xy;
  samplePos.x+=(.115*swell-.21*release)*crop.x*plane.x;
  samplePos.y+=.05*crop.y*(draw-.4);
  vec3 ink=texture2D(paper,vec2(samplePos.x,1.-samplePos.y)).rgb;
  vec3 washColor=mix(ink,color,amount*.91);
  float bank=abs(edgePos.x)*1.3-.42*edgePos.y+.14*b.y+.07*wisps.x;
  float buildup=smoothstep(.5-draw*.95,1.03-draw*.95,bank);
  float band=exp(-ridge*ridge*6.2);
  float rimLight=1.-smoothstep(.0,.25,abs(bank-(.78-draw*.95)));
  vec3 tint=mix(vec3(.06,.29,.97),vec3(.06,.83,.95),pool);
  washColor+=tint*(.055*rimLight+.074*band*edge(rim,.12))*draw;
  washColor*=.77+.38*draw+.27*swell;
  // Deepen the upper and lower edges, as in the contact panel.
  float vignette=smoothstep(.15,.55,abs(plane.y));
  float shade=.32*exp(-dot(plane*vec2(4.,6.),plane*vec2(4.,6.)))*(1.-swell);
  vec3 night=vec3(.011,.019,.032);
  vec3 rgb=mix(night,washColor,(.115+.885*buildup)*(1.-vignette*.83-shade));
  float op=smoothstep(-.105,.125,delta);
  rgb+=tint*.093*edge(delta-.052,.131)*band;
  gl_FragColor=vec4(rgb*op,op);
}

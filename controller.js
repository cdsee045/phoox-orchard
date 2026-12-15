// Circuit Orchard | autonomous objective controller for battle.training
// Only game observations are used. Each garden has its own reverse distance field.
globalThis.controller = (() => {
  const FP = 65536;
  const tile = v => Math.floor(v / FP);
  const turn = (x, y) => Math.round(Math.atan2(y,x) * 2048 / Math.PI);
  const diff = (a,b) => ((a - b + 6144) & 4095) - 2048;
  const dist2 = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2;
  let w,h,area,legal,rules,zones,flows,roles,motions,terrain;
  function flood(goal) {
    const d = new Int32Array(area), queue = new Int32Array(area);
    d.fill(99999);
    let first=0, last=0;
    const cx=tile(goal.x), cy=tile(goal.y);
    // Seeding several nearby tiles avoids depending on one accessible centre tile.
    for(let y=cy-2;y<=cy+2;y++) for(let x=cx-2;x<=cx+2;x++){
      const key=y*w+x;
      if (legal[key]) { queue[last++]=key; d[key]=0; }
    }
    function push(b,m){
      if(legal[b] && d[b]>m){d[b]=m;queue[last++]=b;}
    }
    while(first<last){
      const k=queue[first++], m=d[k]+1;
      if(k%w)push(k-1,m);
      if(k%w!==w-1)push(k+1,m);
      if(k>=w)push(k-w,m);
      if(k+w<area)push(k+w,m);
    }
    return d;
  }
  function hello(info){
    rules=info.rules;
    w=info.map.width; h=info.map.height; area=w*h;
    terrain=info.map.terrain;
    legal=new Uint8Array(area);
    for(let k=0;k<area;k++)legal[k]=rules.terrainSpeed[terrain[k]]>0?1:0;
    zones=info.objectives;
    flows=zones.map(flood);
    roles={}; motions={};
  }
  const keyOf=u=>tile(u.y)*w+tile(u.x);
  function assign(team,o){
    // Pick unique carriers first. Additional carriers favour valuable, contested circles.
    const count=zones.map(()=>0), rest=team.slice();
    while(rest.length){
      let ix=0, iz=0, best=-Infinity;
      for(let i=0;i<rest.length;i++)for(let z=0;z<zones.length;z++){
        const u=rest[i], point=o.objectives[z], n=count[z];
        const cost=flows[z][keyOf(u)];
        const value=(n===0?280:0)+point.weight*72/(1+n*1.7)
                    +(point.state==='contested'?20:0)-n*38-cost
                    +(roles[u.id]===z?46:0);
        if(value>best){best=value;ix=i;iz=z;}
      }
      const u=rest.splice(ix,1)[0]; roles[u.id]=iz;count[iz]++;
    }
  }
  function step(u,z,o){
    const state=motions[u.id]||(motions[u.id]={block:0,reverse:0});
    const out={id:u.id}, circle=zones[z];
    const held=dist2(u,circle) < (circle.radius*0.77)**2;
    if(!held){
      const d=flows[z];
      let pos=keyOf(u), px=tile(u.x),py=tile(u.y);
      let tx=circle.x,ty=circle.y;
      if(d[pos]>0 && d[pos]<99999){
        // Short lookahead, diagonal hops require both adjacent cardinal tiles.
        for(let j=0;j<4;j++){
          let next=pos,best=d[pos],bx=px,by=py;
          for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
            if((a===0&&b===0)||px+a<0||px+a>=w||py+b<0||py+b>=h)continue;
            const k=pos+a+w*b;
            if(d[k]>=d[pos] || !legal[pos+a] || !legal[pos+w*b])continue;
            const v=d[k]-0.38*rules.terrainSpeed[terrain[k]]/FP;
            if(v<best){best=v;next=k;bx=px+a;by=py+b;}
          }
          if(next===pos)break;
          pos=next;px=bx;py=by;
          tx=(px+.5)*FP;ty=(py+.5)*FP;
          if(u.blocked || d[pos]===0)break;
        }
      }
      let delta=diff(turn(tx-u.x,ty-u.y),u.heading);
      state.block=u.blocked?state.block+1:0;
      if(state.block>8){state.reverse=10;state.block=0;}
      if(state.reverse>0){
        state.reverse--;
        out.throttle=-FP;
        out.steer=((u.id+Math.floor(o.tick/50))%2?FP:-FP);
      } else {
        const rate=rules.units[u.kind].turnRate;
        out.steer=Math.max(-FP,Math.min(FP,Math.round(delta*FP/rate)));
        out.throttle=Math.abs(delta)<400?FP:Math.abs(delta)<850?22000:0;
      }
    }
    // Request the built-in contact action only for visible game pieces.
    let contact=null,closest=Infinity;
    for(const c of o.contacts){
      const cost=dist2(c,u);
      if(cost<closest){closest=cost;contact=c;}
    }
    if(contact){
      out.aimAt=[contact.x,contact.y];
      if(!u.reload && closest<(13.8*FP)**2 &&
         Math.abs(diff(turn(contact.x-u.x,contact.y-u.y),u.turret))<45)
        out.fire=true;
    }
    return out;
  }
  let live=0;
  return {
    draft(){return ['apc','apc','apc','apc'];},
    hello(info){live=0;hello(info);},
    tick(o){
      if(!o.canMove)return {units:[]};
      const team=o.units.filter(u=>u.alive);
      if(team.length!==live||o.tick%160===0){assign(team,o);live=team.length;}
      return {units:team.map(u=>step(u,roles[u.id],o))};
    }
  };
})();

/* The player editor crops existing GameMaker atlas frames. No images are
 * generated or stored. The athlete save contains only indexes and item IDs. */
(function(root){
  'use strict';
  var B=root?.RBC27CareerBuilder, G=root?.RBC27CareerGear, H=root?.RBC27Journey;
  var C=root?.RBC27Career, R=root?.RBC27, UI=root?.RBC27UI;
  var outfits=['HOME','AWAY','RIVALRY','COLD WEATHER','BOWL','SPECIAL'];
  var appearances=[
    ['skin','SKIN',['DARK','MEDIUM','LIGHT']],
    ['face','HEAD',8],['set','STYLE',['CLASSIC','COLLEGE','ALTERNATE']],
    ['cut','HAIRSTYLE',9],['eyes','EYES + BROWS',9],['beard','JAW + MOUTH',9],
    ['hair','HAIR COLOR',['NATURAL','DARK','BROWN','COPPER']]
  ]; // LTB: eye black and mouthguards are gear now (js/ltb-gear.js)
  function cycle(value,n){return ((Math.floor(Number(value)||0)%n)+n)%n;}
  function defaults(s,p){
    var b=B.build(s);
    if(!b.look) {
      function get(k){return p!=null?C.get(p,k):null;}
      b.look={skin:s.skin??get('skin')??1,face:s.faceX??get('face_x')??0,
        row:s.faceY??get('face_y')??0,set:get('face_set')??0};
    }
    var a=b.look;
    if(a.eyes==null||(!a.eyes&&a.brows))a.eyes=a.brows||0;
    delete a.brows;
    a.skin=cycle(a.skin,3);a.face=cycle(a.face,8);a.set=cycle(a.set,3);
    a.row=cycle(a.row,[9,1,3][a.skin]);
    appearances.forEach(function(row){
      var options=row[2]||5;
      if(a[row[0]]!=null)a[row[0]]=cycle(a[row[0]],options.length||options);
    });
    s.skin=a.skin;s.faceX=a.face;s.faceY=a.row;
    return a;
  }
  function profile(s,index,write){
    if(!Number.isInteger(index)||index<0||index>=outfits.length)return false;
    var b=B.build(s),profiles=b.profiles||(b.profiles={}),g=G.wardrobe(s);
    if(write) {
      defaults(s);
      profiles[index]={equipped:g.equipped,tint:{...g.tint}};return true;
    }
    var data=profiles[index];if(!data)return false;
    s.gear=G.wardrobe({gear:{owned:g.owned,equipped:data.equipped,tint:data.tint}});
    return true;
  }
  function faceName(a){
    var row=a.skin===0?[1,2,3,4,5,6,6,7,8][a.row]:a.row+1;
    return 'spr_'+['dark','mix','light'][a.skin]+'_00'+row+['','_co','_co_s'][a.set];
  }
  // Brows move with the eyes across each eight-frame atlas family. Copy
  // the whole expression at once. The alternate light row has a lower eye
  // line (13). In every other row the lips may start at that same pixel.
  function strips(a,fn){
    var jaw=faceName(a)==='spr_light_003_co_s'?14:13;
    if(a.cut)fn(a.cut-1,7,0,19,8);
    if(a.eyes||a.brows)fn((a.eyes||a.brows)-1,12,8,9,jaw-8);
    if(a.beard)fn(a.beard-1,12,jaw,9,19-jaw);
  }
  // GameMaker omits default sprite dimensions, notably the 16px width
  // of spr_run and spr_spike. Prefer the frame's original size, not its crop.
  function dimensions(sp,e){
    return [Math.max(e.ow||sp.width||0,(e.XOffset||0)+e.w),
      Math.max(e.oh||sp.height||0,(e.YOffset||0)+e.h)];
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={faceName:faceName,strips:strips,cycle:cycle,dimensions:dimensions,armBand:armBand,gearRegions:gearRegions};
  if(!B||!G||!H||!C||!R||!UI)return;
  var pages={},serial=0;
  function sprite(name){return root.JSON_game?.Sprites?.find(function(v){return v?.pName===name;});}
  function frame(sp,i){
    var e=root.JSON_game?.TPageEntries?.[sp?.TPEntryIndex?.[i]];
    return e?.w>0&&e.h>0?e:null;
  }
  function page(e,redraw) {
    if(!e)return;
    if(e.texture?.naturalWidth)return e.texture;
    var file=root.JSON_game.Textures?.[e.tp];
    if(!file)return;
    if(!pages[file]){
      var hit=root.performance?.getEntriesByType('resource').find(function(r){return r.name.split('?')[0].endsWith('/'+file);});
      var img=new Image();
      img.src=hit?.name||new URL('html5game/'+file,document.baseURI).href;
      pages[file]=img;
    }
    var tex=pages[file];
    if(!tex.complete&&redraw)tex.addEventListener('load',redraw,{once:true});
    return tex.naturalWidth?tex:null;
  }
  function drawFrame(ctx,e,redraw){
    var image=page(e,redraw);
    if(image)ctx.drawImage(image,e.x,e.y,e.w,e.h,e.XOffset||0,e.YOffset||0,e.w,e.h);
  }
  // The blue channel marks exposed skin both above and below the collar.
  // Locate the arm rows between shoulder trim and pants for each frame.
  function armBand(pixels,w,h){
    var shoulder=-1,pants=-1,top=h,end=0;
    for(var i=0;i<pixels.length;i+=4){
      if(!pixels[i+3])continue;
      var y=Math.floor(i/(4*w)),r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      if(shoulder<0&&r===128&&g===128&&b===128)shoulder=y;
      if(pants<0&&r===255&&g===0&&b===255)pants=y;
      if(shoulder>=0&&y>shoulder&&y<=shoulder+5&&(pants<0||y<=pants+1)&&r===0&&g===0&&b===255){
        top=Math.min(top,y);end=y+1;
      }
    }
    return top<end&&pants>shoulder?{top:top,end:end,width:w}:null;
  }
  // Blue is shared by the face, hands, arms and legs. Split the original
  // frame into small clips that the preview and the field shader can share.
  // LTB: where long hair leaves the helmet and where a towel hangs. Every
  // player sprite faces right, so the back is the left edge. Each entry
  // copies one skin pixel (the shader colours it) to a new place.
  function ltbRegions(pixels,w,h,parts){
    const is=(x,y,r,g,b)=>{const i=(y*w+x)*4;return pixels[i+3]&&pixels[i]===r&&pixels[i+1]===g&&pixels[i+2]===b;};
    let skin=null,neck=null,hip=null;
    for(let y=0;y<h;y++){
      let first=-1,helmet=0;
      for(let x=0;x<w;x++){
        if(!skin&&is(x,y,0,0,255))skin=[x,y];
        if(is(x,y,255,0,0)||is(x,y,128,0,0)){helmet++;if(first<0)first=x;}
        if(!hip&&is(x,y,255,0,255))hip=[x,y];
      }
      if(helmet>1)neck=[first,y];
    }
    if(!skin)return;
    const put=(slot,list,at)=>list.forEach(([dx,dy])=>{
      const x=at[0]+dx,y=at[1]+dy;
      if(x>=0&&y>=0&&x<w&&y<h)parts[slot].push([skin[0],skin[1],1,1,x,y]);
    });
    if(neck){
      put('hair1',[[-1,0],[-1,1]],neck);
      put('hair2',[[-1,0],[-1,1],[0,1],[-1,2]],neck);
      put('hair3',[[-1,0],[-1,1],[0,1],[-1,2],[-2,2],[-1,3],[-2,3]],neck);
    }
    if(hip)put('towel',[[0,0],[0,1],[-1,1],[0,2],[-1,2]],hip);
  }
  function gearRegions(pixels,w,h){
    const parts={mask:[],sleeves:[],gloves:[],hair1:[],hair2:[],hair3:[],towel:[],tat:[],tatFull:[],shell:[],bars:[],arm:[],hand:[],leg:[],sock:[],shoe:[],visor:[],chin:null,nape:null,hip:null},arms=armBand(pixels,w,h);
    // LTB: the helmet's own pixels, for the different shells.
    for(let i=0;i<pixels.length;i+=4){
      if(!pixels[i+3]||pixels[i+1]!==pixels[i+2])continue;
      const at=[i/4%w,Math.floor(i/4/w)];
      if(!pixels[i+1]&&(pixels[i]===255||pixels[i]===128))parts.shell.push(at);
      else if(pixels[i]===158&&pixels[i+1]===158)parts.bars.push(at);
    }
    // Socks, shoes, hip and the bare part of the legs, top to bottom.
    let lowPants=-1,beltY=h;
    const sockTop={};
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,code=pixels[i+3]?pixels[i]+','+pixels[i+1]+','+pixels[i+2]:'';
      if(code==='255,0,255'||code==='128,0,128'){lowPants=y;if(beltY===h){beltY=y;parts.hip=[x,y];}}
      if(code==='0,255,0'||code==='0,128,0'||code==='0,127,0')parts.sock.push([x,y,0]);
      if(code==='255,255,0')parts.shoe.push([x,y]);
    }
    // The row of sock that touches a shoe is what a high-top covers.
    parts.sock.forEach(p=>{if(parts.shoe.some(q=>q[1]===p[1]+1&&Math.abs(q[0]-p[0])<=1))p[2]=1;});
    if(parts.shell.length)parts.nape=parts.shell.reduce((a,b)=>b[1]>a[1]||(b[1]===a[1]&&b[0]<a[0])?b:a);
    if(parts.bars.length){const low=parts.bars.reduce((a,b)=>b[1]>a[1]||(b[1]===a[1]&&b[0]>a[0])?b:a);parts.chin=low;}
    function blue(x,y){
      const i=(y*w+x)*4;
      return pixels[i+3]&&pixels[i]===0&&pixels[i+1]===0&&pixels[i+2]===255;
    }
    ltbRegions(pixels,w,h,parts);
    // There are two eye pixels above the gray mask joint and one in
    // front of it. Never include the cheek below the joint or the bars.
    for(let y=1;y<h&&!parts.mask.length;y++)for(let x=0;x<w-1;x++){
      const i=(y*w+x)*4;
      if(pixels[i+3]&&pixels[i]===158&&pixels[i+1]===158&&pixels[i+2]===158&&
          blue(x,y-1)&&blue(x+1,y-1)&&blue(x+1,y)){
        parts.mask.push([x,y-1,2,1],[x+1,y,1,1]);
        parts.visor.push([x,y-1],[x+1,y-1],[x+1,y]);
        break;
      }
    }
    const bodyEnd=arms?arms.end:beltY+2;
    for(let y=bodyEnd;y<h;y++)for(let x=0;x<w;x++)if(blue(x,y)&&y>beltY+1)parts.leg.push([x,y,x<(parts.hip?parts.hip[0]+3:w/2)?0:1]);
    if(!arms)return parts;
    // Read each arm from its fingertips up. A full-size hand is two
    // pixels wide and two rows high. Short poses retain an upper arm.
    let previous=[];
    const chains=[];
    for(let y=arms.end-1;y>=arms.top;y--){
      const row=[];
      for(let x=0;x<w;){
        if(!blue(x,y)){x++;continue;}
        let right=x+1;
        while(right<w&&blue(right,y))right++;
        const below=previous.find(a=>a.left<right&&a.right>x);
        const hand=below?below.hand:Math.max(x,right-2);
        const age=below?below.age+1:0;
        const chain=below?below.chain:{px:[],left:x};
        row.push({left:x,right,hand,age,chain});
        if(!below)chains.push(chain);
        for(let u=x;u<right;u++)chain.px.push([u,y,age,u>=hand&&u<hand+2]);
        for(let u=x;u<right;u++){
          const glove=age<2&&y>arms.top&&u>=hand&&u<hand+2;
          const clips=glove?parts.gloves:parts.sleeves;
          const last=clips.at(-1);
          if(last&&last[1]===y&&last[0]+last[2]===u)last[2]++;
          else clips.push([u,y,1,1]);
        }
        x=right;
      }
      previous=row;
    }
    // LTB: each arm from the shoulder down. k is the row, n how many rows are
    // sleeve before the hand, side 0 for the arm nearer the player's back.
    chains.sort((a,b)=>a.left-b.left).forEach((chain,side)=>{
      const last=Math.max(...chain.px.map(p=>p[2])),n=Math.max(1,last-1);
      chain.px.forEach(([x,y,age,palm])=>{
        if(age<2&&palm&&last>0&&!(last===1&&age===1))parts.hand.push([x,y]);
        else parts.arm.push({x,y,u:x-chain.left&1,k:Math.min(n-1,last-age),n,side:side?1:0});
      });
    });
    // LTB: arm ink covers part of the skin a sleeve would.
    for(const [u,v,n] of parts.sleeves)for(let x=u;x<u+n;x++){
      if((x+v)%2===0)parts.tat.push([x,v,1,1]);
      if((x+v)%3)parts.tatFull.push([x,v,1,1]);
    }
    return parts;
  }
  var gearCache=new WeakMap();
  function spriteRegions(id,index){
    var sp=root.JSON_game?.Sprites?.[Number(id)&0xffffff];
    var e=frame(sp,cycle(index,sp?.TPEntryIndex?.length||1));
    if(!e)return null;
    if(gearCache.has(e))return gearCache.get(e);
    var size=dimensions(sp,e);
    if(!size.every(v=>v>0&&v<=64)||!page(e,null))return null;
    var canvas=document.createElement('canvas');
    canvas.width=size[0];canvas.height=size[1];
    var ctx=canvas.getContext('2d');
    if(!ctx)return null;
    drawFrame(ctx,e,null);
    var parts=gearRegions(ctx.getImageData(0,0,...size).data,...size);
    gearCache.set(e,parts);
    return parts;
  }
  var palette=G.palette;
  // Read the same home row as the native profile, without spawning a
  // GameMaker uniform instance or changing the next matchup's selection.
  var collegeKits=new Map();
  function homeRow(row){
    if(!row)return {};
    var kit={};
    row.keys.forEach(function(key,i){
      if(key.startsWith('home_'))kit[key.slice(5)]=row.values[i];
    });
    return kit;
  }
  function collegeHome(m,uid){
    if(!m||!(uid>=32)||!root.rb_uni_find_team||!root.gml_Script_s_uniforms_default_file)return {};
    var file=root.gml_Script_s_uniforms_default_file(m,m);
    if(!root.global?.gmlbrowser&&!root.global?.gmlexhibition&&m.gmlmap_options!=null){
      var slot=C.get(m.gmlmap_options,'saveslot');
      var custom='uniforms_custom_'+slot+'.txt';
      if(slot!=null&&root.file_exists?.(custom)){
        var row=root.rb_uni_find_team(m,m,custom,uid);
        if(row)return homeRow(row);
      }
    }
    // Only packaged data is immutable. Read a saved custom kit afresh.
    var key=file+':'+uid;
    if(!collegeKits.has(key)){
      var found=root.rb_uni_find_team(m,m,file,uid);
      if(found)collegeKits.set(key,homeRow(found));
    }
    return collegeKits.get(key)||{};
  }
  function colours(x){
    var team=x.m?.gmlmyteam, valid=!x.setup&&!x.pro&&team!=null&&C.exists(team);
    var p=x.teamColors||{},kit={};
    if(!x.teamColors&&x.pro){
      p=x.pro.club>=0&&root.RBC27Franchise?.club?.(x.pro.club)||{};
      if(p.code)kit=root.RBC27FranchiseUniforms?.kit(p,0,true)||{};
    }else if(!x.teamColors&&x.setup){
      if(x.s.start==='nfl'&&x.s.club>=0){
        p=root.RBC27Franchise?.club?.(x.s.club)||{};
        if(p.code)kit=root.RBC27FranchiseUniforms?.kit(p,0,true)||{};
      }else if(x.s.start&&x.s.start!=='hs'&&x.s.college)kit=collegeHome(x.m,x.s.college.uid);
      else{
      p=x.s.school||{};
      if(p.name)kit=homeRow(root.RBC27HighSchools?.uniform?.(p));
      }
    }else if(!x.teamColors)kit=collegeHome(x.m,x.m?.gmlmyteam_id??x.s.school);
    function read(value,fallback){
      // The native data may store leading zeroes implicitly.
      var hex=String(value??'').trim().replace(/^[$#]/,'');
      return /^[0-9a-f]{1,6}$/i.test(hex)?hex.padStart(6,'0').match(/../g).map(function(c){return parseInt(c,16);}):fallback;
    }
    var shirt=read(kit.shirt||p.primary||(valid&&C.get(team,'colshirt')),[76,96,158]);
    var trim=read(kit.helmet||p.helmet||p.secondary||(valid&&C.get(team,'colhelmet')),[241,185,50]);
    var pants=read(kit.pants||p.pants||(valid&&C.get(team,'colpants')),[221,224,235]);
    return {shirt:shirt,trim:trim,pants:pants,mask:read(kit.mask,trim),logo:read(kit.logo,shirt),
      sleeve:read(kit.sleeve,shirt),stripe:read(kit.stripe,shirt),
      socks1:read(kit.socks1||kit.socks,shirt),socks2:read(kit.socks2||kit.socks,pants)};
  }
  // These are throwaway copies. A teammate card must never initialize a
  // career, change face fields on a map, or equip a preview in the save.
  function copy(x){
    var s=x.s||{},source=s.journey?.build, a=source?.look;
    return {...s,journey:{...s.journey,build:{...source,look:a&&{...a}}}};
  }
  var SKIN=[[93,51,36],[217,160,102],[238,195,154]];
  // LTB: the finished picture of a player. pose is a field sprite's name, or
  // 'card' (the 32 x 36 portrait), 'head' (the same, cropped by portrait) or
  // 'doll' (the portrait with legs, 32 x 60). kit overrides the team colours.
  function compose(x,pose,redraw,kit0){
    var card=!pose||pose==='card'||pose==='head'||pose==='doll';
    var s=copy(x),a=defaults(s,x.p),sp=sprite(card?faceName(a):pose);
    var entry=frame(sp,card?a.face:sp?.TPEntryIndex?.length-1);
    if(!entry)return null;
    var size=dimensions(sp,entry);
    if(!size.every(function(n){return n>0&&n<=128;})||!page(entry,redraw))return null;
    var source=document.createElement('canvas');
    source.width=size[0];source.height=pose==='doll'?60:size[1];
    var c=source.getContext('2d',{willReadFrequently:true});
    if(!c)return null;
    drawFrame(c,entry,redraw);
    if(card)strips(a,function(i,left,top,w,h){
      c.save();c.beginPath();c.rect(left,top,w,h);c.clip();
      if(!top)c.clearRect(left,top,w,h);
      drawFrame(c,frame(sp,i),redraw);c.restore();
    });
    var gear=G.wardrobe(s),worn=gear.equipped,LG=root.LTBGear,colors={...colours(x),...kit0},w=source.width;
    var ink=slot=>worn[slot]&&LG?LG.inkOf(worn[slot],gear.tint[slot],colors)[0]:null;
    var shirt=colors.shirt,pants=colors.pants,trim=colors.trim,skin=SKIN[a.skin];
    var kit={
      '255,0,0':trim,'128,0,0':colors.logo,'158,158,158':colors.mask,'128,128,255':shirt,
      '128,128,128':colors.sleeve,'255,0,255':pants,'128,0,128':pants,'0,0,128':colors.stripe,
      '0,255,0':colors.socks1,'0,128,0':colors.socks2,'0,127,0':colors.socks2,
      '0,0,255':skin,'255,255,0':ink('cleats')||[35,35,40]};
    var image=c.getImageData(0,0,w,source.height),pixels=image.data;
    if(!card){
      var parts=gearRegions(pixels,w,source.height);
      for(var i=0;i<pixels.length;i+=4){
        var to=pixels[i+3]&&kit[pixels[i]+','+pixels[i+1]+','+pixels[i+2]];
        if(to)pixels.set(to,i);
      }
      const inks={},long=root.LTB?.fieldHair(s),tat=root.LTB?.style?.fieldTat(s);
      if(tat)inks[tat.part]=tat.rgb;
      if(long)inks[long.part]=long.rgb;
      for(const slot of Object.keys(inks))for(const [x0,y0,n,,du=x0,dv=y0] of parts[slot])
        for(let u=du;u<du+n;u++)pixels.set([...inks[slot],255],(dv*w+u)*4);
      c.putImageData(image,0,0);
      // Gear has half-pixel detail: four screen pixels to a sprite pixel.
      var fine=document.createElement('canvas'),q=fine.getContext('2d');
      fine.width=w*4;fine.height=source.height*4;
      q.imageSmoothingEnabled=false;q.drawImage(source,0,0,fine.width,fine.height);
      if(LG)LG.paintField(parts,gear,colors).forEach(([u,v,rgb,pw,ph])=>{q.fillStyle='rgb('+rgb.join()+')';q.fillRect(Math.round(u*4),Math.round(v*4),Math.max(1,Math.round(pw*4)),Math.max(1,Math.round(ph*4)));});
      return fine;
    }
    var arms=[],lips=[],shape=root.LTB?.headShape(pixels,w);
    for(var k=0;k<pixels.length;k+=4){
      if(!pixels[k+3])continue;
      var u=k/4%w,v=Math.floor(k/4/w),r=pixels[k],g=pixels[k+1],b=pixels[k+2],now=null;
      if(r===158&&g===158&&b===158)now=colors.mask;
      else if(r===255&&g===0&&b===0)now=trim;
      else if(r===0&&g===255&&b===0)now=shirt;
      else if(r===255&&g===0&&b===255)now=pants;
      else if(v>=23&&(u<9||u>23))arms.push([u,v]);
      else if(v<8&&a.hair&&r<90&&g<90&&b<90)now=[null,[31,28,28],[87,54,38],[139,68,32]][a.hair];
      else if(v>=13&&v<18&&Math.abs(u-16)<=2&&r>135&&b>90&&b>g+10&&!lips.includes(v))lips.push(v);
      if(now)pixels.set(now,k);
    }
    const jaw=root.LTBBeard?.before(pixels,w,a,shape);
    root.LTB?.style?.paintTats(pixels,w,a,skin);
    root.LTB?.paintHair(pixels,w,a,shape);
    root.LTBBeard?.after(pixels,w,a,jaw,root.LTB?.beardDye(a));
    LG?.paintDoll(pixels,{h:source.height,arms:arms,lips:lips,face:shape,skin:shape?.skin||skin,kit:colors,gear:gear});
    c.putImageData(image,0,0);
    return source;
  }
  function render(x,pose,canvas,crop){
    if(!canvas?.isConnected)return;
    var source=compose(x,pose,function(){render(x,pose,canvas,crop);}),ctx=canvas.getContext('2d');
    if(!source||!ctx)return;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=false;
    if(crop)ctx.drawImage(source,-crop[0],-crop[1]);
    else ctx.drawImage(source,Math.round((canvas.width-source.width)/2),pose&&pose!=='head'&&pose!=='doll'?canvas.height-source.height:0);
  }
  function picture(x,pose,left,y,w,h,pw,ph,crop){
    var id='career-portrait-'+(++serial);
    root.requestAnimationFrame(function(){render(x,pose,document.getElementById(id),crop);});
    return '<canvas id="'+id+'" width="'+pw+'" height="'+ph+'" style="pointer-events:none;image-rendering:pixelated;'+UI.at(left,y,w,h)+'"></canvas>';
  }
  function portrait(x,left,y,size,pose){
    var side=pose&&pose!=='head'&&pose!=='card'?80:pose?20:32;
    return picture(x,pose,left,y,size,size,side,side);
  }
  // The whole player, or one part of them: crop is [x, y, width, height] on the doll.
  function doll(x,left,y,h,crop){
    var c=crop||[2,0,28,60];
    return picture(x,'doll',left,y,h*c[2]/c[3],h,c[2],c[3],c);
  }

  var gold='#ffda76',mint='#77e0b1',dim='#cbc4df';
  function tabs(names,x,y,w,state){
    var width=Math.floor((w+3)/names.length);
    return names.map(function(name,i){
      return H.button(name,x+i*width,y,width-3,27,function(){state.tab=i;},state.tab===i?'j-selected':'j-tab');
    }).join('');
  }
  function stage(x,pose,caption){
    var ui=H.ui;
    return ui.box(10,34,161,197)+ui.text(caption,14,39,153,19,8,gold,'center')+
      portrait(x,18,60,144,pose)+ui.box(10,205,161,26,'#403059')+
      ui.text('#'+B.profile(x.s).number+'  '+x.pos+'   '+B.grade(copy(x))+' OVR',14,206,153,23,8,'#fff','center');
  }
  function editor(x,title,names,groups){
    var ui=H.ui,entry=H.frame();
    // A draft belongs to the current navigation entry only. Back, cancel,
    // closing the menu or switching saves all discard it.
    var draft=entry.draft||(entry.draft={s:copy(x),tab:0});
    var a=defaults(draft.s,x.p),preview={...x,s:draft.s},pose,caption='PORTRAIT PREVIEW';
    if(title==='APPEARANCE')pose='head';
    var out=stage(preview,pose,caption);
    if(names)out+=tabs(names,180,34,290,draft);
    else out+=ui.text('ON THE FIELD',180,34,290,24,10,gold);
    groups[draft.tab].forEach(function(row,i){
      var k=row[0],opts=row[2]||['TEAM','WHITE','BLACK','GOLD','RED'],n=typeof opts==='number'?opts:opts.length;
      var pick=a[k]||0;
      var values=Array.from({length:n},function(_,i){return i;});
      if(k==='row'&&a.skin===0){
        // Native rows 5 and 6 share a sprite. Keep old saves valid but skip
        // the duplicate when cycling the eight distinct dark head families.
        values.splice(6,1);
        if(pick===6)pick=5;
      }
      if(k==='set'){
        // College and Classic often reference exactly the same texture.
        var seen=new Map();
        values=values.filter(function(set){
          var e=frame(sprite(faceName({...a,set:set})),a.face);
          if(!e)return true;
          var id=[e.tp,e.x,e.y,e.w,e.h].join(',');
          if(seen.has(id)){
            if(pick===set)pick=seen.get(id);
            return false;
          }
          seen.set(id,set);return true;
        });
      }
      if(['cut','eyes','beard'].includes(k)){
        // BASE is the selected head. Skip that same donor frame.
        values.splice(a.face+1,1);
        if(pick===a.face+1)pick=0;
      }
      n=values.length;
      function change(d){
        a[k]=values[cycle(values.indexOf(pick)+d,n)];
        if(k==='skin')a.row=0;
        if(k==='face'||k==='set'||k==='row'||k==='skin')a.eyes=a.cut=a.beard=0;
      }
      var index=values.indexOf(pick);
      var value=typeof opts==='number'?(k==='face'||k==='row'?(index+1)+' / '+n:index||'BASE'):opts[pick];
      var y=66+i*34;
      out+=ui.box(180,y,290,31)+ui.text(row[1],188,y,115,31,8,dim)+
        H.button('-',305,y,32,31,n>1?function(){change(-1);}:null)+
        ui.text(String(value),338,y,98,31,8,'#fff','center')+
        H.button('+',438,y,32,31,n>1?function(){change(1);}:null);
    });
    var tip=['Changing heads resets facial features.','Eyes and brows move as a pair.'][draft.tab];
    if(title==='APPEARANCE'&&draft.tab===1)out+=H.button('BARBER SHOP: HAIRSTYLES AND COLORS',180,140,290,34,function(){H.open('barber');},'j-primary');
    out+=ui.text(tip,181,204,289,26,8,dim);
    function confirm(){
      // The barber shop may have changed the hair since this draft began.
      var kept=B.build(x.s).look||{};
      B.build(x.s).look={...a,ltbHair:kept.ltbHair,ltbDye:kept.ltbDye,ltbBeard:kept.ltbBeard,ltbBeardDye:kept.ltbBeardDye};
      defaults(x.s,x.p);
      if(x.p!=null)B.sync(x.s,x.m,x.p);
      H.save();H.back();
    }
    return {title:title,extra:out,footer:H.button('CANCEL',225,237,107,29,H.back,'j-flat')+
      H.button('CONFIRM',337,237,133,29,confirm,'j-primary')};
  }
  H.page('appearance',function(x){
    var a=defaults(H.frame().draft?.s||copy(x),x.p);
    var rows=[9,1,3][a.skin];
    return editor(x,'APPEARANCE',['HEAD','FEATURES'],[
      [appearances[0],appearances[2],['row','FACE SET',rows],appearances[1]],appearances.slice(4,6)]);
  });
  H.page('profiles',function(x){
    var b=B.build(x.s),ui=H.ui,state=H.frame(),slot=state.slot||0,s=copy(x),saved=profile(s,slot,false);
    var out=stage({...x,s:s},'spr_player_edit_co',saved?'SAVED OUTFIT':'CURRENT OUTFIT');
    outfits.forEach(function(name,i){
      var l=181+146*(i%2),y=35+50*Math.floor(i/2);
      out+=ui.box(l,y,142,47)+H.button(name,l,y,142,28,function(){state.slot=i;},slot===i?'j-selected':'j-tab')+
        ui.text(b.profiles?.[i]?'SAVED':'EMPTY',l,y+28,142,18,8,b.profiles?.[i]?mint:dim,'center');
    });
    out+=ui.text('Stores field gear and card accessories.',181,191,289,30,8,dim);
    return {title:'UNIFORM PRESETS',extra:out,footer:H.button(saved?'REPLACE':'SAVE OUTFIT',172,237,143,29,function(){
      profile(x.s,slot,true);H.toast(outfits[slot]+' SAVED');
    })+H.button('EQUIP',320,237,150,29,saved?function(){profile(x.s,slot,false);H.toast(outfits[slot]+' EQUIPPED');}:null,'j-primary')};
  });

  // LTB: roster cards and headshots in the game show the same picture as the
  // career pages (hair, ink, gear). It is baked into a sprite once per look.
  var baked={key:'',id:-1,old:[]};
  function bake(x,kit){
    var s=x.s,b=s.journey?.build,key=JSON.stringify([b?.look,s.gear?.equipped,s.gear?.tint,kit]);
    if(baked.key!==key){
      var pic=compose(x,'card',null,kit);
      if(!pic)return -1;
      if(baked.id>=0)baked.old.push(baked.id);
      baked.key=key;baked.id=root.sprite_add(pic.toDataURL('image/png'),1,false,false,0,0);
      while(baked.old.length>2){var gone=baked.old.shift();if(root.sprite_exists(gone))root.sprite_delete(gone);}
    }
    var id=baked.id;
    if(id>=0&&root.sprite_exists(id)&&root.sprite_get_width(id)>1)return id;
    // Still loading: keep the last one up instead of flashing another head.
    for(var i=baked.old.length-1;i>=0;i--)if(root.sprite_exists(baked.old[i])&&root.sprite_get_width(baked.old[i])>1)return baked.old[i];
    return -1;
  }
  // The sprite every roster card, profile and headshot should use for your
  // player (js/pbd1cf27f... asks for it), or -1 for the game's own face.
  function faceSprite(inst,map,base){
    if(!C.fullAllowed()||!C.exists(map)||C.get(map,'rb_career')==null)return -1;
    var s=C.state();
    if(!s?.journey?.build?.look||!inst?.gmlshirt||!inst.gmlpants||!inst.gmlhelmet||inst.gmlhelmet[2]===-1)return -1;
    var rgb=function(c){return [c[2],c[1],c[0]].map(function(v){return Math.max(0,Math.min(255,Math.round(v*255)));});};
    var id=bake({s:s,m:C.master(),p:map},{shirt:rgb(inst.gmlshirt),trim:rgb(inst.gmlhelmet),pants:rgb(inst.gmlpants)});
    if(id>=0)root.sprite_set_offset(id,root.sprite_get_xoffset(base),root.sprite_get_yoffset(base));
    return id;
  }
  root.RBC27CareerLook={faceSprite:faceSprite,compose:compose,doll:doll,stage:stage,tabs:tabs,defaults:defaults,profile:profile,spriteRegions:spriteRegions,render:render,portrait:portrait,colours:colours};
})(typeof window!=='undefined'?window:null);

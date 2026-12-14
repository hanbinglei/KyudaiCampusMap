// 坐标均为 z14 全球墨卡托像素。高度、道路、站点与地形绘制共用这一个投影。
const ItoTerrain=(()=>{
  const {x,y,w,h}=ItoDEM, bytes=Uint8Array.from(atob(ItoDEM.data),v=>v.charCodeAt(0));
  const grid=new Int16Array(bytes.buffer), metres=40075016.686*Math.cos(33.6*Math.PI/180)/2**22;
  const datum=40;
  // 按当前缩放级别记录地表实际覆盖的全局像素范围，供手势检查四角。
  const coverage=new WeakMap();
  function covers(map,view){
    const area=coverage.get(map),origin=map.getPixelOrigin();
    return !area || (area.contains(view.min.add(origin)) && area.contains(view.max.add(origin)));
  }
  function elevation(u,v){
    u=Math.max(0,Math.min(w-1.00001,u-x));v=Math.max(0,Math.min(h-1.00001,v-y));
    const i=Math.floor(u),j=Math.floor(v),p=j*w+i,dx=u-i,dy=v-j;
    return ((grid[p]*(1-dx)+grid[p+1]*dx)*(1-dy)+(grid[p+w]*(1-dx)+grid[p+w+1]*dx)*dy)*.1;
  }
  const texture=new Image(),mips=[];
  texture.src=document.currentScript.dataset.land || 'terrain.webp';
  // 将全校的地表颜色和高程各上传一次，视角改变时只更新投影参数。
  function groundLayer(map,atlas,fallback){
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,failIfMajorPerformanceCaveat:true});
    if(!gl || Math.max(texture.width,texture.height)>gl.getParameter(gl.MAX_TEXTURE_SIZE))return false;
    const program=gl.createProgram();
    function shader(type,src){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      gl.attachShader(program,s);gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,`#version 300 es
      uniform highp isampler2D heights;
      uniform vec2 origin,clipScale;
      uniform vec4 axes;
      uniform ivec2 start;
      uniform float lift;
      out vec2 uv;
      void main(){
        ivec2 p=start+ivec2(gl_VertexID/2,gl_InstanceID+(gl_VertexID&1));
        float z=float(texelFetch(heights,p,0).r)*0.1-${datum.toFixed(1)};
        vec2 q=vec2(p);
        vec2 screen=origin+vec2(dot(q,axes.xy),dot(q,axes.zw)-lift*z);
        gl_Position=vec4(screen*clipScale+vec2(-1,1),-dot(q,axes.zw)*0.0005,1);
        uv=q/vec2(textureSize(heights,0));
      }`);
    shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec2 uv;
      uniform sampler2D land;
      out vec4 color;
      void main(){color=vec4(texture(land,uv).rgb,1.0);}`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return false;
    gl.useProgram(program);
    const uniform=name=>gl.getUniformLocation(program,name);
    function bind(name,index,filter){
      gl.activeTexture(gl.TEXTURE0+index);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
      gl.uniform1i(uniform(name),index);
    }
    bind('land',0,gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    bind('heights',1,gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R16I,w,h,0,gl.RED_INTEGER,gl.SHORT,grid);
    if(gl.getError()!==gl.NO_ERROR)return false;
    gl.enable(gl.DEPTH_TEST);
    canvas.className='ito-ground leaflet-layer';
    canvas.style.pointerEvents='none';
    map.getPane('tilePane').appendChild(canvas);
    let previous='',cachedOrigin;
    function draw(){
      const cam=atlas.camera;
      canvas.hidden=!!cam.study;
      if(cam.study)return;
      const size=map.getSize(),pad=size.multiplyBy(.2).ceil();
      const origin=map.getPixelOrigin(),scale=2**(map.getZoom()-14);
      const corner=origin.add(map.containerPointToLayerPoint([0,0]));
      const key=[cam.active,cam.angle,cam.pitch,size.x,size.y,scale].join('/');
      // 小范围移动沿用画面，拖出缓冲区时才补绘，避免长拖途中出现空白。
      if(previous===key){
        const delta=corner.subtract(cachedOrigin);
        if(delta.x>=0 && delta.y>=0 && delta.x<=2*pad.x && delta.y<=2*pad.y){
          const pos=cachedOrigin.subtract(origin);
          if(!pos.equals(L.DomUtil.getPosition(canvas)))L.DomUtil.setPosition(canvas,pos);
          return;
        }
      }
      const offset=corner.subtract(pad);
      cachedOrigin=offset;previous=key;
      L.DomUtil.setPosition(canvas,offset.subtract(origin));
      const width=size.x+2*pad.x,height=size.y+2*pad.y;
      if(canvas.width!==width)canvas.width=width;
      if(canvas.height!==height)canvas.height=height;
      const angle=cam.active ? cam.angle*Math.PI/180 : 0,pitch=cam.active ? cam.pitch : 1;
      const c=Math.cos(angle),s=Math.sin(angle);
      const o=cam.active ? atlas.project14(L.point(x,y),datum) : L.point(x,y);
      const left=o.x*scale-offset.x,top=o.y*scale-offset.y;
      const lift=Math.sqrt(1-pitch*pitch)/metres;
      coverage.set(map,L.bounds(offset,offset.add([width,height])));
      gl.viewport(0,0,width,height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(uniform('origin'),left/scale,top/scale);
      gl.uniform2f(uniform('clipScale'),2*scale/width,-2*scale/height);
      gl.uniform4f(uniform('axes'),c,-s,s*pitch,c*pitch);
      gl.uniform1f(uniform('lift'),lift);
      // 反推视口覆盖的网格范围，预留全校高差，近景只提交可见部分。
      const rect=new L.Bounds();
      for(const u of [-left/scale,(width-left)/scale]){
        for(const v of [(-top/scale-45*lift)/pitch,((height-top)/scale+230*lift)/pitch])
          rect.extend([u*c+v*s,v*c-u*s]);
      }
      const i=Math.max(0,Math.floor(rect.min.x)),j=Math.max(0,Math.floor(rect.min.y));
      const endX=Math.min(w-1,Math.ceil(rect.max.x)),endY=Math.min(h-1,Math.ceil(rect.max.y));
      gl.uniform2i(uniform('start'),i,j);
      if(endX>i && endY>j)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(endX-i+1),endY-j);
    }
    const events='move moveend viewreset resize';
    canvas.addEventListener('webglcontextlost',()=>{
      map.off(events,draw);canvas.remove();fallback();
    },{once:true});
    draw();map.on(events,draw);
    return true;
  }
  function addTo(map,atlas){
    // 无 WebGL2 或显卡上下文丢失时，最多缓存 128 张 128×128 的地形图块。
    const cache=new Map();
    const Tiles=L.GridLayer.extend({
      _getTiledPixelBounds(center){
        // 无 WebGL 时也向四周预绘，避免平移等到松手才出现绿地。
        const area=L.GridLayer.prototype._getTiledPixelBounds.call(this,center).pad(.2);
        coverage.set(map,area);
        return area;
      },
      createTile(coord){
        const {active,angle,pitch,study}=atlas.camera;
        const key=[active?angle:'flat',active?pitch:1,coord.z,coord.x,coord.y].join('/');
        if(study || !mips.length)return this.renderTile(coord);
        let tile=cache.get(key);
        if(tile){
          cache.delete(key);
          if(tile.isConnected){
            const copy=document.createElement('canvas');
            copy.width=tile.width;copy.height=tile.height;
            copy.getContext('2d').drawImage(tile,0,0);tile=copy;
          }
        }else tile=this.renderTile(coord);
        cache.set(key,tile);
        if(cache.size>128)cache.delete(cache.keys().next().value);
        return tile;
      },
      renderTile(coord){
        const canvas=document.createElement('canvas');
        const size=128;canvas.width=canvas.height=size;
        if(atlas.camera.study || !mips.length)return canvas;
        const zoom=coord.z,scale=2**(14-zoom),left=coord.x*256*scale,top=coord.y*256*scale;
        if(!atlas.camera.active){
          const span=256*scale*4;
          canvas.getContext('2d').drawImage(texture,(left-x)*4,(top-y)*4,span,span,0,0,size,size);
          return canvas;
        }
        const step=2*scale, stride=8;
        const mip=mips[Math.max(0,Math.min(mips.length-1,Math.floor(Math.log2(step*4))))];
        const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size),dest=new Uint32Array(img.data.buffer);
        function line(row){
          const points=[];
          for(let col=0;col<=size;col+=stride)points.push(atlas.groundXY(left+(col+.5)*step,top+(row+.5)*step));
          return points;
        }
        let north=line(0);
        for(let row=0;row<size;row+=stride){
          const south=line(row+stride);
          for(let col=0;col<size;col+=stride){
            const k=col/stride,a=north[k],b=north[k+1],c=south[k],d=south[k+1];
            for(let j=0;j<stride;j++){
              const t=j/stride;
              let u=a.x+(c.x-a.x)*t,v=a.y+(c.y-a.y)*t;
              const du=(b.x+(d.x-b.x)*t-u)/stride,dv=(b.y+(d.y-b.y)*t-v)/stride;
              let pos=(row+j)*size+col;
              for(let i=0;i<stride;i++,pos++,u+=du,v+=dv){
                const tx=Math.floor((u-x)*mip.scale),ty=Math.floor((v-y)*mip.scale);
                if(tx<0 || ty<0 || tx>=mip.w || ty>=mip.h)continue;
                dest[pos]=mip.rgba[ty*mip.w+tx];
              }
            }
          }
          north=south;
        }
        ctx.putImageData(img,0,0);
        return canvas;
      }
    });
    const tiles=new Tiles({pane:'tilePane',keepBuffer:1,noWrap:true,updateWhenIdle:false,updateInterval:60,minZoom:0,maxZoom:21});
    function fallback(){
      let source=texture;
      for(let i=0;i<6;i++){
        const canvas=document.createElement('canvas');
        canvas.width=Math.ceil(texture.width/2**i);canvas.height=Math.ceil(texture.height/2**i);
        const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,canvas.width,canvas.height);
        // 读取时统一不透明度，重投影时直接复制整像素。
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        for(let j=3;j<pixels.length;j+=4)pixels[j]=255;
        mips.push({w:canvas.width,h:canvas.height,scale:4/2**i,rgba:new Uint32Array(pixels.buffer)});source=canvas;
      }
      tiles.addTo(map);
    }
    function ready(){
      map.getContainer().classList.add('terrain-ready');
      try{
        if(groundLayer(map,atlas,fallback))return;
      }catch(error){
        console.warn('地形纹理初始化失败，改用缓存图块',error);
      }
      fallback();
    }
    if(texture.complete && texture.naturalWidth)ready();else texture.addEventListener('load',ready,{once:true});
  }
  return {elevation,metres,datum,addTo,covers};
})();

import * as T from '../three.module.js';

// Continuous families in both directions. Every scale stays positive. The
// segment/arch has a strictly increasing x-coordinate even at mid-bend.
export function makeModel(parent,id,color){
  const group=new T.Group();parent.add(group);
  if(!id)return {group,update(){},dispose(){parent.remove(group);}};
  const material=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.33,metalness:.22,roughness:.27});
  const mesh=geometry=>{const m=new T.Mesh(geometry,material);group.add(m);return m;};
  const second=['egg','ovalTorus','ellipse','arc'].includes(id);
  let shape,ends,prev;
  if(id==='sphere'||id==='egg')shape=mesh(new T.SphereGeometry(.29,32,22));
  else if(id==='torus'||id==='ovalTorus')shape=mesh(new T.TorusGeometry(.246,.109,14,44));
  else if(id==='circle'||id==='ellipse')shape=mesh(new T.TorusGeometry(.304,.023,9,48));
  else{
    // Keep the same buffers while flexing the segment into a circular-looking arc.
    const geo=new T.PlaneGeometry(1,1,32,8);
    shape=mesh(geo);
    material.side=T.DoubleSide;
    const tip=new T.SphereGeometry(.047,12,8);
    ends=[mesh(tip),mesh(tip)];
  }
  function update(t){
    if(prev===t)return;
    prev=t;
    const f=second?1-t:t;
    if(ends){
      const attr=shape.geometry.attributes.position;
      for(let i=0;i<=32;i++){
        const x=i/16-1,y=f*(.175-.31*x*x),angle=Math.atan2(-.62*f*x,.363);
        for(let j=0;j<=8;j++){
          const theta=j*Math.PI/4,d=.021*Math.cos(theta);
          attr.setXYZ(i+33*j,.363*x-Math.sin(angle)*d,y+Math.cos(angle)*d,.021*Math.sin(theta));
        }
        if(!i||i===32)ends[i/32].position.set(.363*x,y,0);
      }
      attr.needsUpdate=true;
      shape.geometry.computeVertexNormals();
      shape.geometry.computeBoundingSphere();
    }else if(id==='sphere'||id==='egg')shape.scale.set(1-.21*f,1+.26*f,1-.21*f);
    else shape.scale.set(1+.24*f,1-.27*f,1);
  }
  update(0);
  return {group,update,dispose(){
    parent.remove(group);material.dispose();
    shape.geometry.dispose();ends?.[0].geometry.dispose();
  }};
}


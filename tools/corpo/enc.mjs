import {MeshoptEncoder as E} from 'meshoptimizer/encoder';import {MeshoptSimplifier} from 'meshoptimizer/simplifier';import fs from 'fs';import zlib from 'zlib';
await E.ready;const [,,out]=process.argv;fs.mkdirSync(out,{recursive:true});
for(const c of ['pele','cara','ossos','musculos','orgaos']){const j=JSON.parse(fs.readFileSync(`/tmp/w/b/raw/${c}.json`)),V=new Uint8Array(fs.readFileSync(`/tmp/w/b/raw/${c}.v`)),b=fs.readFileSync(`/tmp/w/b/raw/${c}.i`),I=new Uint32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
const [remap,u]=E.reorderMesh(I,true,true);const W=new Uint8Array(u*12);for(let k=0;k<remap.length;k++)if(remap[k]!==0xffffffff)W.set(V.subarray(k*12,k*12+12),remap[k]*12);
const ev=E.encodeVertexBuffer(W,u,12),ei=E.encodeIndexBuffer(new Uint8Array(I.buffer),I.length,4);j.n=u;j.v=ev.length;j.x=ei.length;const h=Buffer.from(JSON.stringify(j));const pad=(4-(h.length%4))%4,H=Buffer.concat([h,Buffer.alloc(pad,32)]),n=Buffer.alloc(4);n.writeUInt32LE(H.length);
const f=zlib.gzipSync(Buffer.concat([n,H,ev,ei]),{level:9});fs.writeFileSync(`${out}/${c}.bin`,f);console.log(c,u,I.length/3,(f.length/1e6).toFixed(2)+' MB')}

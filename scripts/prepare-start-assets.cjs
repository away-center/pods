// Approved original photographs: copy to same-origin static output at build time.
const fs=require('node:fs/promises');
const path=require('node:path');
const sources=[
  {
    "file": "bangalore-desks.avif",
    "url": "https://cdn.prod.website-files.com/680e8cf49bf5c7568993a036/690c9abb0eb641421d106278_Station%202.avif"
  },
  {
    "file": "bangalore-cafe.avif",
    "url": "https://cdn.prod.website-files.com/680e8cf49bf5c7568993a036/690ee607d0ffa782c42b2fad_20.avif"
  }
];
const dest=path.join(__dirname,'..','assets','space');
(async()=>{
 await fs.mkdir(dest,{recursive:true});
 let failures=0;
 for(const item of sources){
  const output=path.join(dest,item.file);
  try {
   const response=await fetch(item.url,{redirect:'follow',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('HTTP '+response.status);
   const buffer=Buffer.from(await response.arrayBuffer());
   if(buffer.length<1024||buffer.length>12000000||buffer.subarray(4,8).toString()!=='ftyp'||!buffer.subarray(8,32).toString().match(/avif|avis|mif1/))throw Error('Unexpected image bytes');
   await fs.writeFile(output,buffer);
   console.log('Workspace asset ready:',item.file,buffer.length);
  } catch(error) {
   try{const old=await fs.stat(output);if(old.size>1024){console.warn('Using existing local asset:',item.file);continue;}}catch{}
   failures++;console.warn('Workspace asset unavailable:',item.file,error.message);
  }
 }
 if(failures&&process.env.REQUIRE_START_PHOTOS==='1')process.exitCode=1;
})().catch(error=>{console.error(error.message);process.exitCode=1;});

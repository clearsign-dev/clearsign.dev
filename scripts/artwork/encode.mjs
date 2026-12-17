// Generate only from local renders. No image or video services are involved.
// node scripts/artwork/encode.mjs posters /path/to/dial-000.png
// node scripts/artwork/encode.mjs film /path/to/24fps
// node scripts/artwork/encode.mjs hd /path/to/60fps
import { execFileSync } from "node:child_process";
import { accessSync, statSync, renameSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [kind,input] = process.argv.slice(2);
const root = "public/images";
const tool = process.env.FFMPEG || "ffmpeg";
const file = suffix => path.join(root,"registration" + suffix);
if (kind === "posters") {
  for(const width of [704,1408,2304,3840]) {
    const info=await sharp(input).resize({width,withoutEnlargement:true})
      .webp({ quality:width<2000?91:88, effort:6, smartSubsample:true })
      .toFile(file((width===1408?"":"-"+width)+".webp"));
    if(info.width!==width || info.height!==width*13/16) throw Error("Bad poster geometry");
    console.log(width,info.size);
  }
} else if(kind==="film" || kind==="hd") {
  const fps=kind==="hd"?60:24;
  const count=fps*6.5;
  for(let i=0; i<count; ++i) {
    const png=path.join(input,"dial-"+String(i).padStart(3,"0")+".png");
    accessSync(png);
    const info=await sharp(png).metadata();
    if(info.width!==(kind==="hd"?2304:1408) || info.height!==info.width*13/16) {
      throw Error("Unexpected render resolution in "+png);
    }
  }
  const encode = (width,crf,tag) => {
    const out = file(tag+".mp4");
    const tmp = out+".building.mp4";
    execFileSync(tool,["-v","error","-xerror","-framerate",String(fps),"-start_number","0","-i",
      path.join(input,"dial-%03d.png"),"-frames:v",String(count),"-an","-map_metadata","-1",
      "-vf","scale="+width+":-2:flags=lanczos:out_color_matrix=bt709,format=yuv420p",
      "-color_primaries","bt709","-colorspace","bt709","-color_trc","bt709",
      "-threads","5","-c:v","libx264","-crf",String(crf),"-preset","slow",
      "-movflags","+faststart","-y",tmp],{stdio:"inherit"});
    const check=execFileSync(tool,["-v","error","-xerror","-i",tmp,"-progress","pipe:1","-f","null","-"],{encoding:"utf8"});
    const frames=Array.from(check.matchAll(/^frame=(\d+)/gm)).at(-1)?.[1];
    if(Number(frames)!==count) throw Error("Incomplete video");
    renameSync(tmp,out);
    console.log(out,frames+" frames",statSync(out).size+" bytes");
  };
  if(kind==="film") {
    encode(704,24,"-704");
    encode(1408,23,"");
  } else {
    encode(2304,24,"-2304");
  }
} else throw Error("Specify posters, film or hd and the local source");

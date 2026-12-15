// 在任意目录用 node prototype/march/pack.cjs 生成仓库根目录的离线文件。
const fs=require("node:fs"),path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,file),"utf8").replace(/\r\n/g,"\n");
const html=read("index.html")
  .replace('<link rel="stylesheet" href="style.css">',()=>"<style>\n"+read("style.css")+"\n</style>")
  .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>{
    const license=src.startsWith("vendor/")?"/*\n"+read("vendor/THREE-LICENSE.txt")+"\n*/\n":"";
    return "<script>\n"+license+read(src).replace(/<\/script/gi,"<\\/script")+"\n</script>";
  });
if(/<script src=|<link rel="stylesheet"/.test(html))throw new Error("还有未内嵌的资源");
const file=path.resolve(__dirname,"../../play.html");
fs.writeFileSync(file,html);
console.log(file,fs.statSync(file).size);

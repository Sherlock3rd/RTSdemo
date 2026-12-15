// 仅通过本机回环地址提供单文件游戏。
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const file=path.resolve(__dirname,"../../play.html");
const port=41736,host="127.0.0.1";
http.createServer((req,res)=>{
  if(req.headers.host!==host+":"+port||!["GET","HEAD"].includes(req.method)||!["/","/play.html"].includes(req.url.split("?")[0])){
    res.writeHead(404);res.end();return;
  }
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(503);res.end();return;}
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Content-Length":data.length,
      "Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"});
    res.end(req.method==="HEAD"?undefined:data);
  });
}).listen(port,host,()=>console.log("http://"+host+":"+port+"/"));
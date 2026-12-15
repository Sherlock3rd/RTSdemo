// 仅生成本地 gh-pages 分支。发布内容来自已提交的单文件游戏。
const {execFileSync}=require("node:child_process");
const path=require("node:path");
const cwd=path.resolve(__dirname,"../..");
function git(args,input){
  return execFileSync("git",args,{cwd,input,encoding:"utf8"}).trim();
}
if(git(["branch","--show-current"])!=="main")throw Error("请从 main 分支打包");
if(git(["status","--porcelain","--","play.html","prototype/march/*.js","prototype/march/*.cjs","prototype/march/index.html","prototype/march/style.css","prototype/march/vendor"]))throw Error("请先重新打包并提交游戏变更");
const hash=git(["rev-parse","HEAD:play.html"]);
const empty=git(["hash-object","-w","--stdin"],"");
const tree=git(["mktree"],"100644 blob "+empty+"\t.nojekyll\n100644 blob "+hash+"\tindex.html\n");
const ref="refs/heads/gh-pages";
const local=git(["for-each-ref","--format=%(objectname)",ref]);
const parent=local||git(["for-each-ref","--format=%(objectname)","refs/remotes/origin/gh-pages"]);
if(parent&&git(["rev-parse",parent+"^{tree}"])===tree){
  console.log("Pages 已包含当前游戏");
}else{
  const rev=git(["commit-tree",tree,...(parent?["-p",parent]:[]),"-m","Publish Frostvale "+git(["rev-parse","--short","HEAD"])]);
  git(["update-ref",ref,rev,local||"0".repeat(rev.length)]);
  console.log("gh-pages",rev);
}

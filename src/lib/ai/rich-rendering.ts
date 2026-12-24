import katex from "katex";
import hljs from "highlight.js/lib/common";
export function mathMarkup(tex:string,displayMode=false):string|null {
 if(!tex.trim()||tex.length>2048)return null;
 try{return katex.renderToString(tex,{displayMode,throwOnError:true,trust:false,maxExpand:100,maxSize:10,strict:"error",output:"htmlAndMathml"});}catch{return null;}
}
export function codeMarkup(code:string,language:string):string|null {
 if(!language||code.length>32000||!hljs.getLanguage(language))return null;
 try{return hljs.highlight(code,{language,ignoreIllegals:true}).value;}catch{return null;}
}

export function displayMathAt(lines:string[],i:number):{tex:string;endIndex:number}|null {
 const line=lines[i]?.trim()??"";
 const start=line.startsWith("$$")?"$$":line.startsWith("\\[")?"\\[":null;
 if(!start)return null;
 const end=start==="$$"?"$$":"\\]";
 const rest=line.slice(start.length);
 if(rest.endsWith(end)&&rest.length>=end.length)return {tex:rest.slice(0,-end.length),endIndex:i};
 const parts=[rest];
 for(let j=i+1;j<lines.length&&j<=i+40;j++){
  if(lines[j].trim().endsWith(end)){parts.push(lines[j].trim().slice(0,-end.length));return {tex:parts.join("\n"),endIndex:j};}
  if(/^\s*(?:`{3,}|~{3,})/.test(lines[j]))break;
  parts.push(lines[j]);
  if(parts.join("\n").length>2048)break;
 }
 return null;
}
export function inlineMath(token:string):string|null {
 if(token.startsWith("\\(")&&token.endsWith("\\)"))return token.slice(2,-2);
 if(token.startsWith("$")&&token.endsWith("$")&&token.length>2&&!token.startsWith("$$")){
  const tex=token.slice(1,-1);
  // Avoid interpreting prices and ordinary prose as equations.
  if(/\\[a-zA-Z]+|[=^_{}]|^[a-zA-Z]$|^\d+(?:\.\d+)?[+\-*/][\da-zA-Z]/.test(tex))return tex;
 }
 return null;
}

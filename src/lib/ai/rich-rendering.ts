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

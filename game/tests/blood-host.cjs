'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=path.resolve(__dirname,'../src');
const binary=fs.readFileSync(path.join(src,'underbough.wasm'));
const host=new vm.Script(fs.readFileSync(path.join(src,'blood.js'),'utf8')+'\nUBlood',{filename:'blood.js'});
function install(context){
  context.atob??=atob;
  context.UNDERBOUGH_WASM=binary.toString('base64');
  return host.runInContext(context);
}
function context(values,options){
  const c=vm.createContext(values,options);
  install(c);
  return c;
}
module.exports={binary,install,context,create:()=>install(vm.createContext({}))};

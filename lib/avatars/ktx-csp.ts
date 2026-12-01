import {createHash} from 'node:crypto';
/** Adapt the installed Embind glue to static closures. Keep the original file and CSP unchanged. */
export function adaptKtx(source:string){
 let code=source.replace(/\r\n/g,'\n');if(createHash('sha256').update(code).digest('hex')!=='b28d412b3a692d986759baba03c007cb8c83d08b8fea11c894509b01b45b79ba')throw Error('Versión KTX no revisada.');
 const replace=(start:string,end:string,body:string)=>{const a=code.indexOf(start),b=code.indexOf(end,a+start.length);if(a<0||b<0)throw Error('Adaptación KTX no compatible.');code=code.slice(0,a)+body+'\n  '+code.slice(b);};
 replace('function createNamedFunction(name, body)', 'function extendError(', `function createNamedFunction(name, body) {
   var wrapper=function(){return body.apply(this,arguments);};
   Object.defineProperty(wrapper,'name',{value:makeLegalFunctionName(name),configurable:true});
   return wrapper;
 }`);
 replace('function craftInvokerFunction(humanName, argTypes, classType, cppInvokerFunc, cppTargetFunc)', 'function __embind_register_class_function(', `function craftInvokerFunction(humanName,argTypes,classType,cppInvokerFunc,cppTargetFunc) {
   if(argTypes.length<2)throwBindingError('argTypes array size mismatch');
   var count=argTypes.length-2,isMethod=argTypes[1]!==null&&classType!==null;
   var needsStack=argTypes.slice(1).some(function(type){return type!==null&&type.destructorFunction===undefined;});
   var wrapped=createNamedFunction(humanName,function(){
     if(arguments.length!==count)throwBindingError('function '+humanName+' called with '+arguments.length+' arguments, expected '+count);
     var stack=needsStack?[]:null,wired=[cppTargetFunc],destructors=[];
     if(isMethod){var self=argTypes[1].toWireType(stack,this);wired.push(self);destructors.push([argTypes[1],self]);}
     for(var i=0;i<count;i++){var type=argTypes[i+2],value=type.toWireType(stack,arguments[i]);wired.push(value);destructors.push([type,value]);}
     var result=cppInvokerFunc.apply(null,wired);
     if(needsStack)runDestructors(stack);else destructors.forEach(function(entry){if(entry[0].destructorFunction!==null)entry[0].destructorFunction(entry[1]);});
     if(argTypes[0].name!=='void')return argTypes[0].fromWireType(result);
   });Object.defineProperty(wrapped,'length',{value:count});return wrapped;
 }`);
 replace('function __emval_get_method_caller(argCount, argTypes)', 'function __emval_get_module_property(', `function __emval_get_method_caller(argCount,argTypes) {
   var types=__emval_lookupTypes(argCount,argTypes),retType=types[0];
   return __emval_addMethodCaller(function(handle,name,destructors,args){
     var values=[];for(var i=1;i<types.length;i++){values.push(types[i].readValueFromPointer(args));args+=types[i].argPackAdvance;}
     var result=handle[name].apply(handle,values);
     for(var i=1;i<types.length;i++)if(types[i].deleteObject)types[i].deleteObject(values[i-1]);
     if(!retType.isVoid)return retType.toWireType(destructors,result);
   });
 }`);
 replace('function craftEmvalAllocator(argCount)', 'var emval_newers =', `function craftEmvalAllocator(argCount) {
   return function(constructor,argTypes,args){
     var values=[];for(var i=0;i<argCount;i++){var type=requireRegisteredType(Module.HEAP32[(argTypes>>>2)+i],'parameter '+i);values.push(type.readValueFromPointer(args));args+=type.argPackAdvance;}
     return Emval.toHandle(Reflect.construct(constructor,values));
   };
 }`);
 if(/new Function\s*\(|new_\(Function|\beval\s*\(/.test(code))throw Error('Queda generación dinámica en KTX.');return code;
}

import { AbstractService, AbstractRouter, ConfigProvider, OperationRegistry, ServiceDispatcher, RouterDispatcher, CommunicationManager, OperationClient, OperationContract, MessageFactory, DependencyToken, DependencyRegistry, FactoryDependencyProvider, parseJson } from '@adamantum/core';
import { InMemoryTransport, createInMemoryRuntime } from '@adamantum/in-memory';
export const json = {parse:parseJson};
export const bContract = new OperationContract('service://b','b.echo',1,json,json);
export const aContract = new OperationContract('service://a','a.echo',1,json,json);
const token = new DependencyToken('echo.client.v1', v=>v instanceof OperationClient && v.contract===bContract,
 (client,access)=>new OperationClient(bContract, input=>{access.assertAllowed('b.echo');return client.request(input);}));
function manifest(){return {version:'communication-v1',components:[{identity:'ingress',dependencies:['a']},{identity:'a',dependencies:['b','b-client']},{identity:'b',dependencies:[]}],operations:[
 {destination:'service://a',operation:'a.echo',binding:'a',allowedCallers:['ingress'],dependencies:{echo:{contract:token.id,provider:'factory',binding:'b-client',allowedOperations:['b.echo'],capabilities:{}}}},
 {destination:'service://b',operation:'b.echo',binding:'b',allowedCallers:['a'],dependencies:{}},
 ].map(p=>({...p,version:1,access:'public',signing:'none',delivery:'direct',persistence:'none',response:'inline',transport:'memory'}))};}
const env={parse:()=>({})};
export async function createFlow(makeTransport=async(binding,endpoint)=>({transport:new InMemoryTransport(new Map([[binding,endpoint]])),close:async()=>{}})){
 const runtime=createInMemoryRuntime(),closed=[];
 const bConfig=new ConfigProvider(manifest());
 class B extends AbstractService {constructor(){super(bConfig,'b',{},env);this.defineOperation({operation:'b.echo',version:1,input:json,output:json,dependencies:{},handler:async(input,ctx)=>{if(input?.delay)await new Promise(r=>setTimeout(r,input.delay));return {data:input,traceId:ctx.traceId,caller:ctx.callerIdentity,hop:ctx.hopCount};}});}}
 const b=new ServiceDispatcher({service:new B(),registry:new OperationRegistry(bConfig),runtime});
 const toB=await makeTransport('b',b.endpoint('a'));closed.push(toB.close);
 const aConfig=new ConfigProvider(manifest()),aRegistry=new OperationRegistry(aConfig);
 const manager=new CommunicationManager('a',aRegistry,new Map([['memory',toB.transport]]),runtime);
 class A extends AbstractService {constructor(){super(aConfig,'a',{},env);this.defineOperation({operation:'a.echo',version:1,input:json,output:json,dependencies:{echo:token},handler:async(input,ctx,deps)=>({result:await deps.echo.request(input),traceId:ctx.traceId})});}}
 const a=new ServiceDispatcher({service:new A(),registry:aRegistry,dependencies:new DependencyRegistry(new Map([['b-client',new FactoryDependencyProvider(token,ctx=>({value:manager.client(bContract,ctx)}))]])),runtime});
 const toA=await makeTransport('a',a.endpoint('ingress'));closed.push(toA.close);
 const root=new ConfigProvider(manifest());class Router extends AbstractRouter {}
 const router=new RouterDispatcher({router:new Router(root,'ingress',{},env),registry:new OperationRegistry(root),transports:new Map([['memory',toA.transport]]),runtime});
 const endpoint=router.clientEndpoint({source:'client://session/local'}),factory=new MessageFactory('client://session/untrusted',runtime);
 return {endpoint,request:data=>factory.request(aContract,data).toWire(),runtime,b,close:async()=>{for(const close of closed.reverse())await close();}};
}

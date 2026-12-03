import assert from 'node:assert/strict';import test from 'node:test';
import { MessageFactory, OperationContract, JsonMessageCodec, Request, Response, ErrorMessage, FrameworkError, ConfigurationError, parseJson, DEFAULT_LIMITS, createResponse, validateRequest } from '@adamantum/core';
import {createFlow,json} from './communication-fixture.mjs';import {now} from './helpers.mjs';
test('factory owns metadata; model/DTO/codec roundtrip preserves strict v1',()=>{
 let count=0;const runtime={now:()=>now,nextId:()=>`model-${++count}`};const factory=new MessageFactory('service://a',runtime);const contract=new OperationContract('service://b','b.echo',1,json,json);
 const model=factory.request(contract,{hello:'world'});assert.ok(model instanceof Request);assert.ok(Object.isFrozen(model));assert.throws(()=>parseJson(model),FrameworkError);
 const codec=new JsonMessageCodec(runtime);assert.deepEqual(codec.decode(codec.encode(model)).toWire(),model.toWire());assert.notEqual(model.toWire().header.messageId,model.toWire().transit.traceId);
 const response=createResponse(model.toWire(),null,runtime);assert.ok(codec.decode(JSON.stringify(response)) instanceof Response);
 const error=createResponse(model.toWire(),null,runtime,{code:'INTERNAL_ERROR',message:'Operation failed'});assert.ok(codec.decode(JSON.stringify(error)) instanceof ErrorMessage);
 assert.throws(()=>codec.decode(JSON.stringify({...model.toWire(),security:{}})),FrameworkError);
 assert.ok(new ConfigurationError('diagnostic') instanceof FrameworkError);
});
test('nested calls preserve trace/deadline and consume global hop budget',()=>{
 let i=0;const factory=new MessageFactory('service://a',{now:()=>now,nextId:()=>`nested-${++i}`});const contract=new OperationContract('service://b','b.echo',1,json,json);
 const ctx={traceId:'parent-trace',expiresAt:now+1000,hopCount:DEFAULT_LIMITS.maxHops-2};const dto=factory.request(contract,{},ctx).toWire();assert.equal(dto.header.expiresAt,ctx.expiresAt);assert.equal(dto.transit.traceId,ctx.traceId);assert.equal(dto.transit.hopCount,ctx.hopCount+1);assert.throws(()=>factory.request(contract,{}, {...ctx,hopCount:DEFAULT_LIMITS.maxHops-1}),{code:'HOP_LIMIT_EXCEEDED'});assert.throws(()=>validateRequest({...dto,header:{...dto.header,expiresAt:now}},DEFAULT_LIMITS,now),FrameworkError);
});
test('client → router → A → B → A → client through scoped contract',async()=>{
 const app=await createFlow();try {const results=await Promise.all([1,2,3].map(n=>app.endpoint.dispatch(app.request({n}))));for(const r of results){assert.equal(r.header.type,'RESPONSE');assert.equal(r.payload.data.result.caller,'a');assert.equal(r.payload.data.result.hop,2);assert.equal(r.payload.data.traceId,r.payload.data.result.traceId);}assert.equal(new Set(results.map(r=>r.payload.data.traceId)).size,3);}finally{await app.close();}
});

test('cyclic allowed connections remain separate from construction DAG and exhaust a global call budget',async()=>{
 const {AbstractService,ConfigProvider,OperationRegistry,ServiceDispatcher,CommunicationManager,OperationClient,DependencyToken,DependencyRegistry,FactoryDependencyProvider,OperationContract,MessageFactory,DEFAULT_LIMITS,parseJson}=await import('@adamantum/core');
 const {InMemoryTransport,createInMemoryRuntime}=await import('@adamantum/in-memory');
 const runtime=createInMemoryRuntime(),schema={parse:parseJson},env={parse:()=>({})},calls=[];
 const token=new DependencyToken('cycle.client.v1',v=>v instanceof OperationClient,(client,access)=>new OperationClient(client.contract,data=>{access.assertAllowed('step');return client.request(data);}));
 const manifest={version:'cycle-v1',limits:{...DEFAULT_LIMITS,maxHops:6},components:[{identity:'ingress',dependencies:[]},...['a','b'].map((id,i)=>({identity:id,dependencies:[`client-${id}`],outbound:[i?'a':'b']}))],operations:['a','b'].map(id=>({destination:`service://${id}`,operation:'step',version:1,access:'public',signing:'none',delivery:'direct',persistence:'none',response:'inline',transport:'memory',binding:id,allowedCallers:id==='a'?['ingress','b']:['a'],dependencies:{next:{contract:token.id,provider:'factory',binding:`client-${id}`,allowedOperations:['step'],capabilities:{}}}}))};
 const endpoints=new Map();
 for(const id of ['a','b']){
  const target=id==='a'?'b':'a',config=new ConfigProvider(manifest),registry=new OperationRegistry(config);
  const transport=new InMemoryTransport(new Map([[target,{dispatch:message=>endpoints.get(target).dispatch(message)}]]));
  const manager=new CommunicationManager(id,registry,new Map([['memory',transport]]),runtime),contract=new OperationContract(`service://${target}`,'step',1,schema,schema);
  class Service extends AbstractService{constructor(){super(config,id,{},env);this.defineOperation({operation:'step',version:1,input:schema,output:schema,dependencies:{next:token},handler:(input,ctx,deps)=>{calls.push(ctx);return deps.next.request(input);}});}}
  const dispatcher=new ServiceDispatcher({service:new Service(),registry,dependencies:new DependencyRegistry(new Map([[`client-${id}`,new FactoryDependencyProvider(token,ctx=>({value:manager.client(contract,ctx)}))]])),runtime});
  endpoints.set(id,dispatcher.endpoint(target));if(id==='a')endpoints.set('entry',dispatcher.endpoint('ingress'));
 }
 const factory=new MessageFactory('service://ingress',runtime,manifest.limits);
 const response=await endpoints.get('entry').dispatch(factory.request(new OperationContract('service://a','step',1,schema,schema),{}).toWire());
 assert.equal(response.header.type,'ERROR');assert.equal(calls.length,6);assert.deepEqual(calls.map(c=>c.hopCount),[0,1,2,3,4,5]);assert.equal(new Set(calls.map(c=>c.traceId)).size,1);
});

test('response/error factory owns correlation, receiver identity and safe error messages',async()=>{
 const {MessageFactory,OperationContract,JsonMessageCodec,ErrorCode}=await import('@adamantum/core');
 let n=0;const runtime={now:()=>now,nextId:()=>`reply-${++n}`},json={parse:parseJson};
 const sender=new MessageFactory('service://a',runtime),receiver=new MessageFactory('service://b',runtime);
 const request=sender.request(new OperationContract('service://b','echo',1,json,json),{});
 const response=receiver.response(request,{ok:true});assert.equal(response.toWire().header.correlationId,request.toWire().header.messageId);
 const error=receiver.error(request,ErrorCode.POLICY_DENIED);assert.deepEqual(error.toWire().payload.data,{code:'POLICY_DENIED',message:'Operation is denied by policy'});
 assert.throws(()=>sender.response(request,null),{code:'POLICY_DENIED'});
 const codec=new JsonMessageCodec(runtime);assert.deepEqual(codec.decode(codec.encode(response)).toWire(),response.toWire());
 assert.throws(()=>codec.encode({toWire:()=>({unexpected:true})}),{code:'VALIDATION_ERROR'});
});

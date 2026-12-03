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

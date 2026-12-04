import { clearTimeout } from 'node:timers';
const { fetch } = globalThis;
import assert from 'node:assert/strict';import test from 'node:test';
import {HttpRpcServer,HttpRpcTransport} from '@adamantum/node-rpc';
import {MessageFactory,OperationContract,createResponse,DEFAULT_LIMITS,parseJson} from '@adamantum/core';
import {createInMemoryRuntime} from '@adamantum/in-memory';import {createFlow,json} from './communication-fixture.mjs';
const runtime=createInMemoryRuntime();const factory=new MessageFactory('service://a',runtime);const contract=new OperationContract('service://b','b.echo',1,json,json);
test('real loopback HTTP listeners run the same A/B handlers as InMemory',async()=>{
 const urls=[];const app=await createFlow(async(binding,endpoint)=>{const server=new HttpRpcServer(endpoint);const url=await server.start();urls.push(url);return {transport:new HttpRpcTransport(new Map([[binding,url]])),close:()=>server.close()};});
 try{assert.equal(new Set(urls).size,2);const results=await Promise.all([1,2,3].map(n=>app.endpoint.dispatch(app.request({n}))));for(const r of results){assert.equal(r.header.type,'RESPONSE');assert.equal(r.payload.data.result.caller,'a');assert.equal(r.payload.data.result.hop,2);assert.equal(r.payload.data.traceId,r.payload.data.result.traceId);}}finally{await app.close();}
});
test('HTTP body/path/method/media/UTF8 limits reject before receiver invocation',async()=>{
 let calls=0;const server=new HttpRpcServer({dispatch:async req=>{calls++;return createResponse(req,null,runtime);}}, {...DEFAULT_LIMITS,maxMessageBytes:1024});const url=await server.start();
 try{
  assert.equal((await fetch(url)).status,405);assert.equal((await fetch(url+'/other')).status,404);
  assert.equal((await fetch(url,{method:'POST',body:'{}'})).status,415);
  for(const body of ['{broken',new Uint8Array([255,254])]) assert.equal((await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body})).status,400);
  assert.equal((await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:'x'.repeat(2048)})).status,413);assert.equal(calls,0);
 }finally{await server.close();}
});
test('HTTP deadline and pending limit clean up without retry; unrelated responses rejected',async()=>{
 let calls=0;const server=new HttpRpcServer({dispatch:async req=>{calls++;await new Promise(r=>setTimeout(r,60));return createResponse(req,null,runtime);}});const url=await server.start();
 try{const transport=new HttpRpcTransport(new Map([['b',url]]),DEFAULT_LIMITS,15,1);const pending=transport.request('b',factory.request(contract,{}).toWire());await assert.rejects(transport.request('b',factory.request(contract,{}).toWire()),{code:'UNSUPPORTED_CAPABILITY'});await assert.rejects(pending,{code:'DEADLINE_EXCEEDED'});assert.equal(transport.pendingCount,0);assert.ok(calls<=1);}finally{await server.close();}
 const other=new HttpRpcServer({dispatch:async req=>{const r=JSON.parse(JSON.stringify(createResponse(req,null,runtime)));r.routing.source='service://other';return r;}});const address=await other.start();
 try{await assert.rejects(new HttpRpcTransport(new Map([['b',address]])).request('b',factory.request(contract,{}).toWire()),{code:'TRANSPORT_ERROR'});}finally{await other.close();}
});
test('HTTP remote endpoints and malformed bindings cannot be selected by callers',()=>{
 for(const url of ['https://example.com','http://localhost:80','http://127.0.0.1:80/?credential=secret','http://user:pass@127.0.0.1/'])assert.throws(()=>new HttpRpcTransport(new Map([['b',url]])),{code:'CONFIGURATION_ERROR'});
 assert.throws(()=>parseJson(new HttpRpcTransport(new Map())),{code:'VALIDATION_ERROR'});
});

test('HTTP configuration is a validated immutable snapshot of caller-owned limits',()=>{
 const limits={...DEFAULT_LIMITS};const transport=new HttpRpcTransport(new Map(),limits);limits.maxMessageBytes=1;
 assert.equal(transport.limits.maxMessageBytes,DEFAULT_LIMITS.maxMessageBytes);assert.ok(Object.isFrozen(transport.config));assert.ok(Object.isFrozen(transport.limits));
 assert.throws(()=>new HttpRpcTransport(new Map(),{...DEFAULT_LIMITS,maxHops:0}),{code:'CONFIGURATION_ERROR'});
});

test('HTTP rejected streaming responses release the body and connection before returning', async t => {
 const {createServer} = await import('node:http');
 const {once} = await import('node:events');
 for (const [status,media] of [[503,'application/json'],[200,'text/plain']]) {
  let disconnected;
  const closed = new Promise(resolve => { disconnected = resolve; });
  const server = createServer((req,res) => {
   req.resume();res.on('close',disconnected);
   res.writeHead(status,{'content-type':media});res.write('untrusted stream');
  });
  t.after(() => { server.closeAllConnections();server.close(); });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const transport = new HttpRpcTransport(new Map([['b',`http://127.0.0.1:${server.address().port}/adamantum/dispatch`]]));
  await assert.rejects(transport.request('b',factory.request(contract,{}).toWire()),{code:'TRANSPORT_ERROR'});
  let timer;
  try { assert.equal(await Promise.race([closed.then(()=>true),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),500);})]),true); }
  finally { clearTimeout(timer); }
  assert.equal(transport.pendingCount,0);
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 }
});

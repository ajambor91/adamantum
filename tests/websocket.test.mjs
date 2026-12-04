import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import WebSocket from 'ws';
import { WebSocketPeer, WebSocketRpcServer } from '@adamantum/node-websocket';
import { DEFAULT_LIMITS, MessageFactory, OperationContract, createResponse, TransportError } from '@adamantum/core';
import { createInMemoryRuntime } from '@adamantum/in-memory';
import { createFlow, json } from './communication-fixture.mjs';
const runtime = createInMemoryRuntime();
const factory = (source,target) => {
 const f = new MessageFactory(`service://${source}`,runtime);
 const contract = new OperationContract(`service://${target}`,'peer.echo',1,json,json);
 return data => f.request(contract,data).toWire();
};
const request = factory('client','server');
const receiver = async req => createResponse(req,req.payload.data,runtime);
const deny = {dispatch:async()=>{throw new TransportError('No incoming operations configured');}};
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));

test('real WS channel supports concurrent requests in both directions and out-of-order replies', async()=>{
 let accept;const accepted = new Promise(resolve=>{accept=resolve;});const finished=[];
 const endpoint=label=>({dispatch:async req=>{await wait(req.payload.data.delay);finished.push(`${label}-${req.payload.data.n}`);return createResponse(req,{...req.payload.data,label},runtime);}});
 const server=new WebSocketRpcServer('client',endpoint('server'),{},peer=>accept(peer));const url=await server.start();
 const client=await WebSocketPeer.connect(url,'server',endpoint('client'));const peer=await accepted;
 try {
  const reverse=factory('server','client');
  const calls=[];
  for(let n=0;n<6;n++){
   calls.push(client.request('server',request({n,delay:5*(5-n)})));
   calls.push(peer.request('client',reverse({n,delay:4*(5-n)})));
  }
  const results=await Promise.all(calls);
  for(let n=0;n<6;n++){assert.equal(results[2*n].payload.data.label,'server');assert.equal(results[2*n+1].payload.data.label,'client');assert.equal(results[2*n].payload.data.n,n);}
  assert.notEqual(finished[0],'server-0');assert.equal(client.pendingCount,0);assert.equal(peer.pendingCount,0);
 } finally {client.close();await server.close();}
});

test('same scoped A/B business handlers and correlation work over real WS listeners',async()=>{
 const app=await createFlow(async(binding,endpoint)=>{
  const server=new WebSocketRpcServer('upstream',endpoint);const url=await server.start();
  const peer=await WebSocketPeer.connect(url,binding,deny);
  return {transport:peer,close:async()=>{peer.close();await server.close();}};
 });
 try {
  const responses=await Promise.all([1,2,3].map(n=>app.endpoint.dispatch(app.request({n}))));
  for(const response of responses){assert.equal(response.header.type,'RESPONSE');assert.equal(response.payload.data.result.caller,'a');assert.equal(response.payload.data.result.hop,2);assert.equal(response.payload.data.traceId,response.payload.data.result.traceId);}
 }finally{await app.close();}
});

test('pending bound, timeout and late response cleanup do not retry an effect',async()=>{
 let calls=0;const server=new WebSocketRpcServer('client',{dispatch:async req=>{calls++;if(req.payload.data.slow)await wait(60);return receiver(req);}});
 const url=await server.start();const peer=await WebSocketPeer.connect(url,'server',deny,{maxPending:1,timeoutMs:20});
 try {
  const first=peer.request('server',request({slow:true}));
  await assert.rejects(peer.request('server',request({})),{code:'UNSUPPORTED_CAPABILITY'});
  await assert.rejects(first,{code:'DEADLINE_EXCEEDED'});assert.equal(peer.pendingCount,0);
  await wait(70);assert.equal(calls,1);assert.equal(peer.pendingCount,0);
  assert.deepEqual((await peer.request('server',request({new:true}))).payload.data,{new:true});
 }finally{peer.close();await server.close();}
});

test('disconnect rejects pending work; explicit bounded reconnect has no replay or stale-channel reply',async()=>{
 let calls=0,arrive;const started=new Promise(resolve=>{arrive=resolve;});
 const server=new WebSocketRpcServer('client',{dispatch:async req=>{calls++;if(req.payload.data.slow){arrive();await wait(50);}return receiver(req);}});
 const url=await server.start();const peer=await WebSocketPeer.connect(url,'server',deny,{connectAttempts:2,backoffMs:1,timeoutMs:200});let replacement;
 try {
  const failed=peer.request('server',request({slow:true})).catch(error=>error);await started;
  replacement=await peer.reconnect();assert.equal((await failed).code,'TRANSPORT_ERROR');assert.equal(peer.pendingCount,0);
  assert.deepEqual((await replacement.request('server',request({fresh:true}))).payload.data,{fresh:true});
  await wait(65);assert.equal(calls,2);assert.equal(replacement.pendingCount,0);
  replacement.close();await server.close();await assert.rejects(replacement.reconnect(),{code:'TRANSPORT_ERROR'});
 }finally{peer.close();replacement?.close();await server.close();}
});

test('unrelated response metadata rejects the channel without disclosing response data',async()=>{
 const server=new WebSocketRpcServer('client',{dispatch:async req=>{
  const response=JSON.parse(JSON.stringify(createResponse(req,{secret:'hidden-detail'},runtime)));response.routing.source='service://forged';return response;
 }});const url=await server.start();const peer=await WebSocketPeer.connect(url,'server',deny);
 try{await assert.rejects(peer.request('server',request({})),error=>error.code==='TRANSPORT_ERROR'&&!error.message.includes('hidden-detail'));assert.equal(peer.pendingCount,0);}
 finally{peer.close();await server.close();}
});

test('oversized, malformed, binary and browser-origin frames fail before dispatch',async()=>{
 for(const body of ['x'.repeat(2048),'{broken',Buffer.from('{}')]){
  let calls=0;const server=new WebSocketRpcServer('client',{dispatch:async req=>{calls++;return receiver(req);}},{limits:{...DEFAULT_LIMITS,maxMessageBytes:1024}});
  const url=await server.start();const socket=new WebSocket(url);socket.on('error',()=>{});
  try{await once(socket,'open');const closed=once(socket,'close');socket.send(body);await closed;assert.equal(calls,0);}finally{socket.terminate();await server.close();}
 }
 const server=new WebSocketRpcServer('client',{dispatch:receiver});const url=await server.start();
 const browser=new WebSocket(url,{origin:'https://example.com'});browser.on('error',()=>{});
 try{await assert.rejects(once(browser,'open'));}finally{browser.terminate();await server.close();}
});

test('heartbeat detects a silent peer and backpressure refuses allocation',async()=>{
 const server=new WebSocketRpcServer('client',{dispatch:receiver},{heartbeatMs:10});const url=await server.start();
 const silent=new WebSocket(url,{autoPong:false});silent.on('error',()=>{});
 try{await once(silent,'open');await once(silent,'close');}finally{silent.terminate();await server.close();}
 const other=new WebSocketRpcServer('client',{dispatch:receiver});const address=await other.start();const peer=await WebSocketPeer.connect(address,'server',deny,{maxBufferedBytes:1});
 try{await assert.rejects(peer.request('server',request({})),{code:'UNSUPPORTED_CAPABILITY'});assert.equal(peer.pendingCount,0);await assert.rejects(peer.request('unknown',request({})),{code:'TRANSPORT_ERROR'});}finally{peer.close();await other.close();}
});

test('non-loopback WS and invalid resource configuration fail closed',async()=>{
 for(const url of ['ws://example.com','wss://127.0.0.1/','ws://user:pass@127.0.0.1/','ws://127.0.0.1/?token=x'])await assert.rejects(WebSocketPeer.connect(url,'server',deny),{code:'CONFIGURATION_ERROR'});
 assert.throws(()=>new WebSocketRpcServer('client',deny,{maxPending:0}),{code:'CONFIGURATION_ERROR'});
});

test('closed channels cannot bypass the server-wide in-flight budget', async()=>{
 let calls=0,release,arrive;
 const barrier=new Promise(resolve=>{release=resolve;});
 const server=new WebSocketRpcServer('client',{dispatch:async req=>{calls++;arrive?.();if(req.payload.data.hold)await barrier;return receiver(req);}},{maxInFlight:1});
 const url=await server.start();const peers=[];
 try {
  for(let n=0;n<8;n++){
   const started=new Promise(resolve=>{arrive=resolve;});
   const peer=await WebSocketPeer.connect(url,'server',deny);peers.push(peer);
   const failed=peer.request('server',request({hold:true})).catch(error=>error);await started;peer.close();await failed;
  }
  const over=await WebSocketPeer.connect(url,'server',deny);peers.push(over);
  await assert.rejects(over.request('server',request({hold:true})),{code:'TRANSPORT_ERROR'});assert.equal(calls,8);
  release();await wait(10);
  const fresh=await WebSocketPeer.connect(url,'server',deny);peers.push(fresh);
  assert.deepEqual((await fresh.request('server',request({ok:true}))).payload.data,{ok:true});assert.equal(calls,9);
 } finally {release();for(const peer of peers)peer.close();await server.close();}
});

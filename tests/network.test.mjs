import assert from 'node:assert/strict';
import test from 'node:test';
import {NetworkDefinition,NetworkRegistry,NetworkTopology,NetworkConfigProvider,StaticComponentDiscovery,AbstractComponentDiscovery,NetworkLimits,NetworkProfile,NetworkTransport,ComponentRole,DeploymentPlatform} from '@adamantum/core';
function fixture() {
 const component=(id,resources=[])=>({id,address:`service://${id}`,role:'service',trustDomain:'local',dependencies:[],resources,operations:[{operation:'echo',version:1}]});
 return {
  logical:{id:'demo',version:'network-v1',trustDomains:[{id:'local'}],components:[component('a',['a-private']),component('b',['b-private']),component('unrelated',['hidden'])],connections:[{id:'a-b',source:'a',target:'b',operation:'echo',version:1,profile:'local-public-v1'}]},
  physical:{deployments:[{id:'one-process',platform:'process'}],instances:[{id:'a-1',component:'a',deployment:'one-process'},{id:'b-1',component:'b',deployment:'one-process'},{id:'b-2',component:'b',deployment:'one-process'}],bindings:[{id:'a-b-local',transport:'memory',profile:'local-public-v1',endpointRef:'b1-receiver',capabilities:{request:true,send:true,durable:false}}],routes:[{sourceInstance:'a-1',connection:'a-b',targetInstance:'b-1',binding:'a-b-local'}]}
 };
}
const invalid=mutate=>{const f=fixture();mutate(f);assert.throws(()=>new NetworkDefinition(f.logical,f.physical),{code:'CONFIGURATION_ERROR'});};
test('network registry and static discovery preserve multiple instances without central infrastructure',async()=>{
 const f=fixture(),model=new NetworkDefinition(f.logical,f.physical),registry=new NetworkRegistry(model),discovery=new StaticComponentDiscovery(registry);
 assert.ok(discovery instanceof AbstractComponentDiscovery);
 assert.deepEqual((await discovery.discover('b')).map(i=>i.id),['b-1','b-2']);
 assert.ok(Object.isFrozen(await discovery.discover('b')));
 assert.throws(()=>registry.uniqueInstance('b'),{code:'CONFIGURATION_ERROR'});
 assert.equal(registry.uniqueInstance('a').id,'a-1');
 assert.deepEqual(await discovery.discover('unrelated'),[]);
 assert.throws(()=>registry.uniqueInstance('unrelated'),{code:'CONFIGURATION_ERROR'});
 await assert.rejects(discovery.discover('missing'),{code:'CONFIGURATION_ERROR'});
 assert.throws(()=>registry.instance('missing'),{code:'CONFIGURATION_ERROR'});
});
test('validated network and local projections are immutable snapshots independent of caller mutations',()=>{
 const f=fixture(),provider=new NetworkConfigProvider(f.logical,f.physical),model=new NetworkDefinition(f.logical,f.physical);
 f.logical.components[0].resources.push('late');f.physical.routes[0].targetInstance='b-2';
 const local=provider.project('a-1');assert.deepEqual(local.component.resources,['a-private']);assert.equal(local.outbound[0].target.id,'b-1');
 assert.ok(Object.isFrozen(provider));assert.ok(Object.isFrozen(model));assert.ok(Object.isFrozen(local));
 assert.throws(()=>local.component.resources.push('wrong'),TypeError);
 assert.throws(()=>{local.outbound[0].binding.capabilities.request=false;},TypeError);
 assert.throws(()=>{model.manifest.components=[];},TypeError);
 assert.throws(()=>provider.project('unknown'),{code:'CONFIGURATION_ERROR'});
});
test('local projection exposes only own resources, directly relevant peers and explicit instance routes',()=>{
 const f=fixture(),provider=new NetworkConfigProvider(f.logical,f.physical),a=provider.project('a-1'),b=provider.project('b-1');
 assert.deepEqual(a.inbound,[]);assert.equal(a.outbound.length,1);assert.deepEqual(a.peers.map(p=>p.id),['b']);
 assert.ok(!JSON.stringify(a).includes('b-private'));assert.ok(!JSON.stringify(a).includes('unrelated'));assert.ok(!JSON.stringify(a).includes('hidden'));
 assert.ok(!('resources' in a.peers[0]));assert.ok(!('operations' in a.peers[0]));
 assert.equal(b.inbound[0].source,'a');assert.deepEqual(b.outbound,[]);assert.deepEqual(b.component.resources,['b-private']);
 assert.deepEqual(a.component.operations,[{operation:'echo',version:1}]);
});
test('zero-inbound and zero-operation client requires no fake operations or additional resources',()=>{
 const f=fixture();f.logical.components[0].operations=[];f.logical.components[0].role='client';f.logical.components[0].resources=[];
 const local=new NetworkConfigProvider(f.logical,f.physical).project('a-1');
 assert.equal(local.component.role,'client');assert.deepEqual(local.inbound,[]);assert.deepEqual(local.component.operations,[]);assert.deepEqual(local.component.resources,[]);
});
test('construction cycles fail while cyclic allowed communication stays separate from the construction DAG',()=>{
 const f=fixture();f.logical.components[0].dependencies=['b'];
 f.logical.connections.push({id:'b-a',source:'b',target:'a',operation:'echo',version:1,profile:'local-public-v1'});
 for(const sourceInstance of ['b-1','b-2'])f.physical.routes.push({sourceInstance,connection:'b-a',targetInstance:'a-1',binding:'a-b-local'});
 const topology=new NetworkTopology(new NetworkDefinition(f.logical,f.physical));
 assert.deepEqual(topology.constructionOrder(),['b','a','unrelated']);assert.equal(topology.outgoing('b')[0].target,'a');
 f.logical.components[1].dependencies=['a'];assert.throws(()=>new NetworkDefinition(f.logical,f.physical),{code:'CONFIGURATION_ERROR'});
 assert.throws(()=>topology.outgoing('missing'),{code:'CONFIGURATION_ERROR'});
});
test('duplicates, unknown references and incompatible operation/version identities fail closed',()=>{
 for(const mutate of [
  f=>f.logical.components.push(f.logical.components[0]),f=>{f.logical.components[1].address='service://a';},
  f=>f.logical.trustDomains.push({id:'local'}),f=>{f.logical.components[0].trustDomain='missing';},
  f=>{f.logical.components[0].dependencies=['missing'];},f=>f.logical.connections.push(f.logical.connections[0]),
  f=>f.logical.connections.push({...f.logical.connections[0],id:'duplicate-contract'}),
  f=>{f.logical.connections[0].source='missing';},f=>{f.logical.connections[0].version=2;},
  f=>f.logical.components[1].operations.push({operation:'echo',version:1}),
  f=>f.physical.instances.push(f.physical.instances[0]),f=>{f.physical.instances[0].deployment='missing';},
  f=>{f.physical.instances[0].component='missing';},f=>f.physical.bindings.push(f.physical.bindings[0]),
  f=>f.physical.deployments.push(f.physical.deployments[0]),f=>f.physical.routes.push(f.physical.routes[0]),
  f=>{f.physical.routes[0].sourceInstance='b-2';},f=>{f.physical.routes[0].targetInstance='a-1';},
  f=>{f.physical.routes[0].binding='missing';},f=>{f.physical.routes[0].connection='missing';},
  f=>{f.physical.routes=[];},
 ])invalid(mutate);
});
test('unsupported profiles/capabilities/platforms and secret/endpoint fields are rejected',()=>{
 for(const mutate of [
  f=>{f.logical.connections[0].profile='secured';},f=>{f.physical.bindings[0].profile='secured';},
  f=>{f.physical.bindings[0].transport='queue';},f=>{f.physical.deployments[0].platform='cloudflare';},
  f=>{f.physical.bindings[0].capabilities.request=false;},f=>{f.physical.bindings[0].capabilities.durable=true;},
  f=>{f.physical.bindings[0].endpointRef='http://outside/';},f=>{f.logical.privateKey='never-store';},
  f=>{f.logical.components[0].env={SECRET:'hidden'};},f=>{f.physical.bindings[0].url='http://outside/';},
  f=>{f.logical.connections[0].permissions=['admin'];},f=>{f.logical.components[0].resources=['same','same'];},
 ])invalid(mutate);
});
test('snapshot parsing rejects text, getters, unsafe objects, unknown fields and bounded collection overflow',()=>{
 const f=fixture();let calls=0;
 Object.defineProperty(f.logical,'secret',{enumerable:true,get(){calls++;return 'hidden';}});
 assert.throws(()=>new NetworkDefinition(f.logical,f.physical),{code:'CONFIGURATION_ERROR'});assert.equal(calls,0);
 const clean=fixture();assert.throws(()=>new NetworkDefinition(JSON.stringify(clean.logical),clean.physical),{code:'CONFIGURATION_ERROR'});
 invalid(f=>{f.logical.components=Array.from({length:NetworkLimits.MaxComponents+1},(_,i)=>({...f.logical.components[0],id:`c${i}`,address:`service://c${i}`}));});
 invalid(f=>{f.physical.instances=Array(NetworkLimits.MaxInstances+1).fill(f.physical.instances[0]);});
 invalid(f=>{f.logical.components[0].resources=Array.from({length:NetworkLimits.MaxItems+1},(_,i)=>`r${i}`);});
 invalid(f=>{f.logical.components[0].resources=['x'.repeat(NetworkLimits.MaxBytes)];});
});
test('transport placement can change without altering logical contracts or local dependency declarations',()=>{
 const f=fixture(),reference=new NetworkConfigProvider(f.logical,f.physical).project('a-1');
 for(const transport of [NetworkTransport.Http,NetworkTransport.WebSocket]){
  const physical=structuredClone(f.physical);physical.bindings[0].transport=transport;physical.bindings[0].endpointRef=`${transport}-approved`;
  const local=new NetworkConfigProvider(f.logical,physical).project('a-1');
  assert.deepEqual(local.component,reference.component);assert.deepEqual(local.outbound[0].connection,reference.outbound[0].connection);
  assert.equal(local.outbound[0].binding.transport,transport);
 }
 assert.equal(NetworkProfile.LocalPublicV1,'local-public-v1');assert.equal(ComponentRole.Service,'service');assert.equal(DeploymentPlatform.Process,'process');
});

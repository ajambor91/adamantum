import assert from 'node:assert/strict';
import test from 'node:test';
import { AbstractService, ConfigProvider, OperationRegistry, ServiceDispatcher, DependencyRegistry, DependencyToken, LocalDependencyProvider, FactoryDependencyProvider, databaseToken, parseJson } from '@adamantum/core';
import { FakeDatabaseAdapter, databaseOperation } from '@adamantum/in-memory';
import { manifest, request, now } from './helpers.mjs';
const schema = { parse: parseJson }, env = { parse: () => ({}) };
const definition = (binding, contract = 'database.v1', allowedOperations = ['write'], provider = 'local', capabilities = {}) => ({binding, contract, allowedOperations, provider, capabilities});
function setup({spec = {}, bindings = {}, providers = new Map(), handler = () => null, caller = 'ingress', inputSchema = schema, mutate = () => {}} = {}) {
  const input = manifest();input.operations = [input.operations[0]];input.operations[0].dependencies = bindings;
  input.components[1].dependencies = Object.values(bindings).map(d => d.binding);mutate(input);
  const config = new ConfigProvider(input);
  class Service extends AbstractService { constructor() {super(config, 'records', {}, env);this.defineOperation({operation:'records.read',version:1,input:inputSchema,output:schema,dependencies:spec,handler});}}
  let sequence = 0;
  return new ServiceDispatcher({service:new Service(),registry:new OperationRegistry(config),dependencies:new DependencyRegistry(providers),runtime:{now:()=>now,nextId:()=>`dep-${++sequence}`}}).endpoint(caller);
}
function db(effects) {return new FakeDatabaseAdapter(new Map([['write', databaseOperation({input:schema,output:schema,handler:v=>{effects.push(v);return v;}})]]));}
const greetingToken = new DependencyToken('greeting.v1', value=>!!value && typeof value.greet==='function', (value,access)=>Object.freeze({greet(name){access.assertAllowed('greet');return value.greet(name);}}));
test('zero dependencies requires no registry and RequestContext contains metadata only', async()=>{
 const endpoint=setup({handler:(_input,ctx,deps)=>({keys:Object.keys(deps),hasDb:'database' in ctx,frozen:Object.isFrozen(ctx)})});
 assert.deepEqual((await endpoint.dispatch(request())).payload.data,{keys:[],hasDb:false,frozen:true});
});
test('two databases of one contract and a non-database client receive independent scoped access', async()=>{
 const a=[],b=[];const greeting={greet:name=>`hello ${name}`};
 const endpoint=setup({spec:{orders:databaseToken,audit:databaseToken,customer:greetingToken},bindings:{orders:definition('a'),audit:definition('b'),customer:definition('c','greeting.v1',['greet'])},providers:new Map([['a',new LocalDependencyProvider(databaseToken,db(a))],['b',new LocalDependencyProvider(databaseToken,db(b))],['c',new LocalDependencyProvider(greetingToken,greeting)]]),handler:async(input,ctx,deps)=>{assert.ok(Object.isFrozen(deps));await deps.orders.execute('write','order');await deps.audit.execute('write',ctx.messageId);return deps.customer.greet(input.id);}});
 assert.equal((await endpoint.dispatch(request())).payload.data,'hello one');assert.deepEqual(a,['order']);assert.deepEqual(b,['message-one']);
});
test('forbidden commands are denied before adapter effect and scope cannot escape invocation', async()=>{
 const effects=[];let escaped;
 const endpoint=setup({spec:{db:databaseToken},bindings:{db:definition('a')},providers:new Map([['a',new LocalDependencyProvider(databaseToken,db(effects))]]),handler:async(_input,_ctx,deps)=>{escaped=deps.db;await assert.rejects(deps.db.execute('delete',null),{code:'POLICY_DENIED'});return null;}});
 await endpoint.dispatch(request());assert.deepEqual(effects,[]);await assert.rejects(escaped.execute('write',null),{code:'POLICY_DENIED'});
});
test('alias, contract, provider, capabilities and binding mismatches fail at startup', ()=>{
 const provider=new LocalDependencyProvider(databaseToken,db([]));
 for(const options of [
  {spec:{db:databaseToken},bindings:{}},
  {spec:{},bindings:{db:definition('a')}},
  {spec:{db:databaseToken},bindings:{db:definition('unknown')}},
  {spec:{db:databaseToken},bindings:{db:definition('a','wrong.v1')}},
  {spec:{db:databaseToken},bindings:{db:definition('a','database.v1',['write'],'factory')}},
  {spec:{db:databaseToken},bindings:{db:definition('a','database.v1',['write'],'local',{durable:true})}},
 ]) assert.throws(()=>setup({...options,providers:new Map([['a',provider]])}));
});
test('factory is not invoked for forbidden caller or invalid input; cleanup also follows failure', async()=>{
 let acquired=0,disposed=0;
 const factory=new FactoryDependencyProvider(greetingToken,context=>{acquired++;assert.ok(Object.isFrozen(context));return {value:{greet:()=>context.messageId},dispose(){disposed++;}};});
 const options={spec:{client:greetingToken},bindings:{client:definition('c','greeting.v1',['greet'],'factory')},providers:new Map([['c',factory]])};
 const denied=setup({...options,caller:'untrusted'});assert.equal((await denied.dispatch(request())).payload.data.code,'POLICY_DENIED');assert.equal(acquired,0);
 const invalid=setup({...options,inputSchema:{parse(){throw new Error('invalid input');}}});assert.equal((await invalid.dispatch(request())).payload.data.code,'VALIDATION_ERROR');assert.equal(acquired,0);
 const failed=setup({...options,handler:()=>{throw new Error('confidential');}});const result=await failed.dispatch(request());assert.equal(result.payload.data.code,'INTERNAL_ERROR');assert.equal(acquired,1);assert.equal(disposed,1);assert.ok(!JSON.stringify(result).includes('confidential'));
});
test('concurrent factories have isolated metadata and cleanup runs for every request', async()=>{
 const seen=[],closed=[];
 const factory=new FactoryDependencyProvider(greetingToken,ctx=>{seen.push(ctx);return {value:{greet:()=>ctx.messageId},dispose:()=>{closed.push(ctx.messageId);}};});
 const endpoint=setup({spec:{client:greetingToken},bindings:{client:definition('c','greeting.v1',['greet'],'factory')},providers:new Map([['c',factory]]),handler:async(_input,_ctx,deps)=>{await Promise.resolve();return deps.client.greet('x');}});
 const second=request();second.header.messageId='second';second.transit.traceId='trace-second';
 const results=await Promise.all([endpoint.dispatch(request()),endpoint.dispatch(second)]);assert.deepEqual(results.map(r=>r.payload.data),['message-one','second']);assert.equal(new Set(seen).size,2);assert.deepEqual(closed.sort(),['message-one','second']);assert.equal(seen[1].traceId,'trace-second');
});

test('partial acquisition and invalid lease contracts release prior resources', async()=>{
 let released=0;
 const good=new FactoryDependencyProvider(greetingToken,()=>({value:{greet:()=>''},dispose:()=>{released++;}}));
 const bad=new FactoryDependencyProvider(greetingToken,()=>({value:{wrong:true},dispose:()=>{released++;}}));
 const endpoint=setup({spec:{one:greetingToken,two:greetingToken},bindings:{one:definition('a','greeting.v1',['greet'],'factory'),two:definition('b','greeting.v1',['greet'],'factory')},providers:new Map([['a',good],['b',bad]]),handler:()=>{assert.fail('invalid contract reached handler');}});
 assert.equal((await endpoint.dispatch(request())).header.type,'ERROR');assert.equal(released,2);
});

test('an explicit null capability declaration is rejected rather than silently defaulted',()=>{
 assert.throws(()=>setup({spec:{db:databaseToken},bindings:{db:{...definition('a'),capabilities:null}},providers:new Map([['a',new LocalDependencyProvider(databaseToken,db([]))]])}),{code:'CONFIGURATION_ERROR'});
});

test('scope close is awaited by concurrent callers and releases every lease once in reverse order', async()=>{
 const {DependencyScope} = await import('../core/dist/dependencies/DependencyScope.js');
 const scope = new DependencyScope(),released=[];
 let release;
 const barrier = new Promise(resolve=>{release=resolve;});
 scope.add(()=>{released.push('first');});
 scope.add(async()=>{released.push('second');await barrier;throw new Error('private cleanup detail');});
 const one=scope.close(),two=scope.close();
 assert.equal(scope.active,false);assert.equal(one,two);assert.deepEqual(released,['second']);
 const checks=Promise.all([assert.rejects(one,/Dependency cleanup failed/),assert.rejects(two,/Dependency cleanup failed/)]);
 release();await checks;assert.deepEqual(released,['second','first']);
 await assert.rejects(scope.close(),/Dependency cleanup failed/);assert.deepEqual(released,['second','first']);
});
